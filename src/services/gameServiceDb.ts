import { PlayerFSM } from '../fsm/fsm';
import { MacroState, LocationPhase, ClassType, PlayerState } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';
import { EventDispatcher } from '../events/dispatcher';
import {
  EventType,
  SelectClassEvent,
  EnterLocationEvent,
  StartLegendaryGatherEvent,
  ConfirmLegendaryMintEvent,
  GatherResourceEvent,
  SubmitResourceToTaskHouseEvent,
  ConfirmTaskEvent,
  TeleportRequestEvent,
  TeleportExecuteEvent,
} from '../events/types';
import { Player, PlayerProgress, getPlayerProgress } from '../domain/player';
import { getLocation, getResourceType, getLegendaryItem } from '../domain/location';
import {
  TaskHouse,
  Task,
  PlayerTaskHouseState,
  createTaskHousesForLocation,
} from '../domain/taskHouse';
import {
  LegendaryNFT,
  createLegendaryNFT,
  checkWLEligibility,
  getNFTCountByClass,
} from '../domain/nft';
import {
  Notification,
  NotificationType,
  createNotification,
} from '../domain/notification';
import { Repositories, getRepositories } from '../repositories';
import { analyticsService } from '../analytics/analyticsService';

/**
 * GameService with Database Persistence
 *
 * Uses repositories for all data access.
 * FSM instances are created per-request from stored state.
 */
export class GameServiceDb {
  private repos: Repositories;
  
  // In-memory cache for FSM instances (per session/request)
  private fsmCache: Map<string, { fsm: PlayerFSM; dispatcher: EventDispatcher }> = new Map();
  
  // Event counter for unique IDs
  private eventCounter: number = 0;
  private notificationCounter: number = 0;

  constructor(repos?: Repositories) {
    this.repos = repos || getRepositories();
  }

  /**
   * Initialize task houses in DB if not exist
   */
  async initialize(): Promise<void> {
    for (let locationId = 0; locationId <= 5; locationId++) {
      const existing = await this.repos.taskHouse.findByLocation(locationId);
      
      if (existing.length === 0) {
        const taskHouses = createTaskHousesForLocation(locationId, 'resource', 10 * (locationId + 1));
        for (const th of taskHouses) {
          await this.repos.taskHouse.upsertTaskHouse(th);
        }
      }
    }
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(): string {
    return `evt_${Date.now()}_${++this.eventCounter}`;
  }

  /**
   * Create base event fields
   */
  private createBaseEventFields(playerId: string) {
    return {
      playerId,
      timestamp: Date.now(),
      eventId: this.generateEventId(),
    };
  }

  /**
   * Get or create FSM for player
   */
  private getFSM(player: Player): { fsm: PlayerFSM; dispatcher: EventDispatcher } {
    const cached = this.fsmCache.get(player.id);
    if (cached) {
      return cached;
    }

    const fsm = new PlayerFSM(player.state);
    const dispatcher = new EventDispatcher(fsm);
    
    this.fsmCache.set(player.id, { fsm, dispatcher });
    return { fsm, dispatcher };
  }

  /**
   * Clear FSM cache (call at end of request if needed)
   */
  clearFSMCache(): void {
    this.fsmCache.clear();
  }

  // ============================================================
  // PLAYER MANAGEMENT
  // ============================================================

  /**
   * Register new player
   */
  async registerPlayer(walletAddress: string, inviteCode?: string): Promise<{
    player: Player;
    inviteCode: string | null;
    invitedBy: string | null;
  }> {
    // Check if wallet already registered
    const existing = await this.repos.player.findByWallet(walletAddress);
    if (existing) {
      throw new InvalidActionError('Wallet already registered');
    }

    // Validate invite code if provided
    let inviterId: string | undefined;
    if (inviteCode) {
      const inviter = await this.repos.player.findByInviteCode(inviteCode);
      if (!inviter) {
        throw new InvalidActionError('Invalid invite code');
      }
      inviterId = inviter.id;
    }

    const playerId = `player_${walletAddress.slice(0, 8)}_${Date.now()}`;
    const playerWithInvite = await this.repos.player.create(playerId, walletAddress, inviterId);

    return {
      player: playerWithInvite,
      inviteCode: playerWithInvite.inviteCode,
      invitedBy: playerWithInvite.invitedById,
    };
  }

  /**
   * Get player by ID
   */
  async getPlayer(playerId: string): Promise<Player | null> {
    return this.repos.player.findById(playerId);
  }

  /**
   * Get player progress
   */
  async getProgress(playerId: string): Promise<PlayerProgress | null> {
    const player = await this.repos.player.findById(playerId);
    if (!player) return null;

    const nfts = await this.repos.nft.findActiveByPlayerId(playerId);
    const nftCount = player.state.playerClass
      ? getNFTCountByClass(nfts, player.state.playerClass)
      : 0;

    return getPlayerProgress(player, nftCount);
  }

  // ============================================================
  // CLASS SELECTION
  // ============================================================

  /**
   * Select class for player
   */
  async selectClass(playerId: string, playerClass: ClassType): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);

    const event: SelectClassEvent = {
      type: EventType.SELECT_CLASS,
      ...this.createBaseEventFields(playerId),
      payload: { class: playerClass },
    };

    dispatcher.dispatch(event);

    // Save updated state
    await this.repos.player.updateState(playerId, dispatcher.getState());

    // Initialize Task House states for starting location (L0)
    await this.initializePlayerTaskHouseStates(playerId, 0);

    // Log activity
    analyticsService.logActivity(playerId, 'class_select', { class: playerClass });
  }

  // ============================================================
  // LOCATION
  // ============================================================

  /**
   * Enter current location
   */
  async enterLocation(playerId: string): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);
    const locationId = player.state.currentLocation;

    const event: EnterLocationEvent = {
      type: EventType.ENTER_LOCATION,
      ...this.createBaseEventFields(playerId),
      payload: { locationId },
    };

    dispatcher.dispatch(event);

    // Save updated state
    await this.repos.player.updateState(playerId, dispatcher.getState());

    // Initialize Task House states for this location
    await this.initializePlayerTaskHouseStates(playerId, locationId);

    // Log activity
    analyticsService.logActivity(playerId, 'location_enter', { locationId });
  }

  /**
   * Initialize player's Task House states for a location
   */
  private async initializePlayerTaskHouseStates(playerId: string, locationId: number): Promise<void> {
    const taskHouses = await this.repos.taskHouse.findByLocation(locationId);

    for (const th of taskHouses) {
      await this.repos.taskHouse.getOrCreateState(playerId, th.id);
    }
  }

  // ============================================================
  // LEGENDARY
  // ============================================================

  /**
   * Start legendary gather (minigame entry point)
   */
  async startLegendaryGather(playerId: string): Promise<{ itemName: string }> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);
    const state = player.state;

    // Guard: must be in LEGENDARY_PENDING
    if (state.locationPhase !== LocationPhase.LEGENDARY_PENDING) {
      throw new InvalidActionError('Legendary gather not available');
    }

    // Get legendary item name
    const itemName = getLegendaryItem(state.currentLocation, state.playerClass!);
    if (!itemName) {
      throw new InvalidActionError('No legendary item for this location');
    }

    const event: StartLegendaryGatherEvent = {
      type: EventType.START_LEGENDARY_GATHER,
      ...this.createBaseEventFields(playerId),
    };

    dispatcher.dispatch(event);

    return { itemName };
  }

  /**
   * Confirm legendary mint (after on-chain tx)
   */
  async confirmLegendaryMint(playerId: string, txHash: string): Promise<LegendaryNFT> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);
    const state = player.state;

    // Get item name
    const itemName = getLegendaryItem(state.currentLocation, state.playerClass!);
    if (!itemName) {
      throw new InvalidActionError('No legendary item for this location');
    }

    // Create NFT record
    const nftId = `nft_${playerId}_L${state.currentLocation}_${Date.now()}`;
    const nft = createLegendaryNFT(
      nftId,
      playerId,
      player.walletAddress,
      state.playerClass!,
      state.currentLocation,
      itemName,
      txHash
    );

    // Store NFT
    await this.repos.nft.create(nft);

    // Dispatch event
    const event: ConfirmLegendaryMintEvent = {
      type: EventType.CONFIRM_LEGENDARY_MINT,
      ...this.createBaseEventFields(playerId),
      payload: { txHash },
    };

    dispatcher.dispatch(event);

    // Save updated state
    await this.repos.player.updateState(playerId, dispatcher.getState());

    // Log activity
    analyticsService.logActivity(playerId, 'nft_mint', { 
      locationId: state.currentLocation, 
      itemName,
      txHash 
    });

    return nft;
  }

  // ============================================================
  // RESOURCES
  // ============================================================

  /**
   * Gather resources
   */
  async gatherResource(playerId: string, amount: number): Promise<{ resourceType: string; newAmount: number }> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);
    const state = player.state;

    // Guard: must be in correct phase
    if (
      state.locationPhase !== LocationPhase.RESOURCE_GRIND &&
      state.locationPhase !== LocationPhase.TASK_HOUSES_IN_PROGRESS
    ) {
      throw new InvalidActionError('Cannot gather resources in this phase');
    }

    // Get resource type
    const resourceType = getResourceType(state.currentLocation, state.playerClass!);
    if (!resourceType) {
      throw new InvalidActionError('No resource type for this location');
    }

    // Add to inventory
    const newAmount = await this.repos.resource.add(playerId, resourceType, amount);

    // Dispatch event
    const event: GatherResourceEvent = {
      type: EventType.GATHER_RESOURCE,
      ...this.createBaseEventFields(playerId),
      payload: { resourceType, amount },
    };

    dispatcher.dispatch(event);

    // Log activity
    analyticsService.logActivity(playerId, 'resource_collect', { resourceType, amount });

    return { resourceType, newAmount };
  }

  /**
   * Get player resources
   */
  async getPlayerResources(playerId: string): Promise<{ resourceType: string; amount: number }[]> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    return this.repos.resource.findByPlayerId(playerId);
  }

  // ============================================================
  // TASK HOUSES
  // ============================================================

  /**
   * Get Task Houses for player's current location
   */
  async getTaskHouses(playerId: string): Promise<{ taskHouse: TaskHouse; playerState: PlayerTaskHouseState }[]> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const locationId = player.state.currentLocation;
    const taskHouses = await this.repos.taskHouse.findByLocation(locationId);
    const states = await this.repos.taskHouse.findStatesByPlayerAndLocation(playerId, locationId);

    return taskHouses.map((th) => {
      const playerState = states.find((s) => s.taskHouseId === th.id) || {
        playerId,
        taskHouseId: th.id,
        resourcesSubmitted: false,
        taskActivated: false,
        proofSubmitted: false,
        proofHash: null,
        taskConfirmed: false,
        completedAt: null,
      };
      return { taskHouse: th, playerState };
    });
  }

  /**
   * Submit resources to Task House
   */
  async submitResourcesToTaskHouse(playerId: string, taskHouseId: string): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);
    const state = player.state;

    // Find Task House
    const taskHouse = await this.repos.taskHouse.findById(taskHouseId);
    if (!taskHouse) throw new InvalidActionError('Task House not found');

    // Get player's resource type
    const playerResourceType = getResourceType(state.currentLocation, state.playerClass!);
    if (!playerResourceType) {
      throw new InvalidActionError('Invalid resource type');
    }

    // Calculate dynamic requirements based on player class
    const baseAmount = 10 * (state.currentLocation + 1);
    const multiplier = 1 + taskHouse.index * 0.5;
    const requiredAmount = Math.ceil(baseAmount * multiplier);

    // Check player has resources
    const hasEnough = await this.repos.resource.hasEnough(playerId, playerResourceType, requiredAmount);
    if (!hasEnough) {
      throw new InvalidActionError(`Insufficient resources: ${playerResourceType}`);
    }

    // Remove resources
    await this.repos.resource.remove(playerId, playerResourceType, requiredAmount);

    // Update player Task House state
    await this.repos.taskHouse.markResourcesSubmitted(playerId, taskHouseId);

    // Dispatch event
    const event: SubmitResourceToTaskHouseEvent = {
      type: EventType.SUBMIT_RESOURCE_TO_TASK_HOUSE,
      ...this.createBaseEventFields(playerId),
      payload: {
        taskHouseId,
        resources: [{ type: playerResourceType, amount: requiredAmount }],
      },
    };

    dispatcher.dispatch(event);

    // Save updated state
    await this.repos.player.updateState(playerId, dispatcher.getState());

    // Log activity
    analyticsService.logActivity(playerId, 'task_house_submit', { taskHouseId });
  }

  /**
   * Submit task proof
   */
  async submitTaskProof(playerId: string, taskHouseId: string, proof: string): Promise<{ proofHash: string }> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    // Find player Task House state
    const thState = await this.repos.taskHouse.getOrCreateState(playerId, taskHouseId);

    if (!thState.taskActivated) {
      throw new InvalidActionError('Task not activated');
    }

    if (thState.taskConfirmed) {
      throw new InvalidActionError('Task already confirmed');
    }

    // Generate proof hash
    const proofHash = `proof_${Buffer.from(proof).toString('base64').slice(0, 16)}_${Date.now()}`;

    await this.repos.taskHouse.markProofSubmitted(playerId, taskHouseId, proofHash);

    return { proofHash };
  }

  /**
   * Confirm task (called by validator/admin)
   */
  async confirmTask(playerId: string, taskHouseId: string): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);

    // Find player Task House state
    const thState = await this.repos.taskHouse.getOrCreateState(playerId, taskHouseId);

    if (!thState.proofSubmitted) {
      throw new InvalidActionError('No proof submitted');
    }

    if (thState.taskConfirmed) {
      throw new InvalidActionError('Task already confirmed');
    }

    // Mark confirmed
    await this.repos.taskHouse.markTaskConfirmed(playerId, taskHouseId);

    // Dispatch event
    const event: ConfirmTaskEvent = {
      type: EventType.CONFIRM_TASK,
      ...this.createBaseEventFields(playerId),
      payload: { taskHouseId },
    };

    dispatcher.dispatch(event);

    // Save updated state
    await this.repos.player.updateState(playerId, dispatcher.getState());

    // Log activity
    analyticsService.logActivity(playerId, 'task_complete', { taskHouseId });
  }

  // ============================================================
  // TELEPORT
  // ============================================================

  /**
   * Request teleport to next location
   */
  async requestTeleport(playerId: string): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);

    const event: TeleportRequestEvent = {
      type: EventType.TELEPORT_REQUEST,
      ...this.createBaseEventFields(playerId),
    };

    dispatcher.dispatch(event);

    await this.repos.player.updateState(playerId, dispatcher.getState());
  }

  /**
   * Execute teleport
   */
  async executeTeleport(playerId: string): Promise<void> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const { dispatcher } = this.getFSM(player);

    const event: TeleportExecuteEvent = {
      type: EventType.TELEPORT_EXECUTE,
      ...this.createBaseEventFields(playerId),
    };

    dispatcher.dispatch(event);

    const newState = dispatcher.getState();
    await this.repos.player.updateState(playerId, newState);

    // Clear old task house states and initialize for new location
    await this.repos.taskHouse.clearStatesForPlayer(playerId);
    await this.initializePlayerTaskHouseStates(playerId, newState.currentLocation);

    // Log activity
    analyticsService.logActivity(playerId, 'location_exit', { 
      fromLocation: player.state.currentLocation,
      toLocation: newState.currentLocation 
    });

    // Check WL
    await this.checkWL(playerId);
  }

  // ============================================================
  // WHITELIST
  // ============================================================

  /**
   * Check and grant WL if eligible
   */
  async checkWL(playerId: string): Promise<{ eligible: boolean; class: ClassType | null; count: number }> {
    const player = await this.repos.player.findById(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const nfts = await this.repos.nft.findActiveByPlayerId(playerId);
    const result = checkWLEligibility(nfts);

    if (result.eligible && !player.state.wlGranted) {
      const newState = { ...player.state };
      newState.wlGranted = true;
      newState.macroState = MacroState.WL_GRANTED;
      await this.repos.player.updateState(playerId, newState);

      // Log WL granted activity
      analyticsService.logActivity(playerId, 'wl_granted', { class: result.class, nftCount: result.count });
    }

    return result;
  }

  // ============================================================
  // ADMIN
  // ============================================================

  /**
   * Admin: Add task to system
   */
  async adminAddTask(task: { id: string; name: string; description: string; taskType: string; targetUrl: string }): Promise<void> {
    await this.repos.taskHouse.createTask(task);
  }

  /**
   * Admin: Assign task to Task House
   */
  async adminAssignTaskToTaskHouse(locationId: number, taskHouseIndex: number, taskId: string): Promise<void> {
    const taskHouses = await this.repos.taskHouse.findByLocation(locationId);
    const taskHouse = taskHouses[taskHouseIndex];
    if (!taskHouse) throw new InvalidActionError('Task House not found');

    const task = await this.repos.taskHouse.findTaskById(taskId);
    if (!task) throw new InvalidActionError('Task not found');

    await this.repos.taskHouse.assignTaskToTaskHouse(taskHouse.id, taskId);
  }

  /**
   * Admin: Get all players
   */
  async adminGetAllPlayers(): Promise<Player[]> {
    return this.repos.player.findAll();
  }

  /**
   * Admin: Get player NFTs
   */
  async adminGetPlayerNFTs(playerId: string): Promise<LegendaryNFT[]> {
    return this.repos.nft.findByPlayerId(playerId);
  }

  // ============================================================
  // NOTIFICATIONS
  // ============================================================

  /**
   * Admin: Send notification
   */
  async adminSendNotification(
    title: string,
    message: string,
    type: NotificationType = NotificationType.INFO,
    expiresInHours: number | null = 24,
    targetPlayers: 'all' | string[] = 'all'
  ): Promise<Notification> {
    const id = `notif_${Date.now()}_${++this.notificationCounter}`;
    const notification = createNotification(id, title, message, type, expiresInHours, targetPlayers);
    await this.repos.notification.create(notification);
    return notification;
  }

  /**
   * Admin: Get all notifications
   */
  async adminGetAllNotifications(): Promise<Notification[]> {
    return this.repos.notification.findAllActive();
  }

  /**
   * Admin: Delete notification
   */
  async adminDeleteNotification(notificationId: string): Promise<void> {
    await this.repos.notification.delete(notificationId);
  }

  /**
   * Player: Get notifications for player
   */
  async getPlayerNotifications(playerId: string): Promise<{ notification: Notification; read: boolean }[]> {
    const notifications = await this.repos.notification.findForPlayer(playerId);
    const readIds = await this.repos.notification.getReadIds(playerId);
    const readSet = new Set(readIds);

    return notifications.map((notification) => ({
      notification,
      read: readSet.has(notification.id),
    }));
  }

  /**
   * Player: Mark notification as read
   */
  async markNotificationRead(playerId: string, notificationId: string): Promise<void> {
    await this.repos.notification.markRead(playerId, notificationId);
  }

  // ============================================================
  // METRICS
  // ============================================================

  /**
   * Admin: Get comprehensive metrics
   */
  async adminGetMetrics(): Promise<GameMetrics> {
    const totalPlayers = (await this.repos.player.findAll()).length;

    if (totalPlayers === 0) {
      return {
        totalPlayers: 0,
        activePlayers: 0,
        playersWithClass: 0,
        playersReachedL1: 0,
        playersReachedL3: 0,
        playersReachedL5: 0,
        playersWithFirstLegendary: 0,
        playersWithWL: 0,
        totalNFTsMinted: 0,
        percentReachedFirstLegendary: 0,
        percentCompletedL1: 0,
        percentCompletedL3: 0,
        percentCompletedL5: 0,
        wlFunnelCompletion: 0,
        taskCompletionRate: 0,
        avgTaskHousesCompleted: 0,
        classBrakedown: { FISHER: 0, BREWER: 0, MINER: 0 },
        locationDistribution: { L0: 0, L1: 0, L2: 0, L3: 0, L4: 0, L5: 0, WL: 0 },
        inviteMetrics: { playersWithInviter: 0, totalInvitesSent: 0, inviteActivationRate: 0 },
      };
    }

    // Fetch metrics from DB
    const playersWithClass = await this.repos.player.countWithClass();
    const playersWithWL = await this.repos.player.countWithWL();
    const playersReachedL1 = await this.repos.player.countReachedLocation(1);
    const playersReachedL3 = await this.repos.player.countReachedLocation(3);
    const playersReachedL5 = await this.repos.player.countReachedLocation(5);
    const playersWithFirstLegendary = await this.repos.nft.countPlayersWithNFTs();
    const totalNFTsMinted = await this.repos.nft.countTotal();
    const totalTaskHousesCompleted = await this.repos.player.sumTaskHousesCompleted();
    const classBrakedown = await this.repos.player.getClassDistribution();
    const locationDistribution = await this.repos.player.getLocationDistribution();

    // Active = has selected class
    const activePlayers = playersWithClass;

    // Calculate percentages
    const percentReachedFirstLegendary = playersWithClass > 0
      ? Math.round((playersWithFirstLegendary / playersWithClass) * 100)
      : 0;

    const percentCompletedL1 = playersWithClass > 0
      ? Math.round((playersReachedL1 / playersWithClass) * 100)
      : 0;

    const percentCompletedL3 = playersWithClass > 0
      ? Math.round((playersReachedL3 / playersWithClass) * 100)
      : 0;

    const percentCompletedL5 = playersWithClass > 0
      ? Math.round((playersReachedL5 / playersWithClass) * 100)
      : 0;

    const wlFunnelCompletion = playersWithClass > 0
      ? Math.round((playersWithWL / playersWithClass) * 100)
      : 0;

    const avgTaskHousesCompleted = activePlayers > 0
      ? Math.round((totalTaskHousesCompleted / activePlayers) * 10) / 10
      : 0;

    const taskCompletionRate = activePlayers > 0
      ? Math.round((totalTaskHousesCompleted / (activePlayers * 4)) * 100)
      : 0;

    // Get invite metrics
    const inviteMetrics = await this.repos.player.getInviteMetrics();

    return {
      totalPlayers,
      activePlayers,
      playersWithClass,
      playersReachedL1,
      playersReachedL3,
      playersReachedL5,
      playersWithFirstLegendary,
      playersWithWL,
      totalNFTsMinted,
      percentReachedFirstLegendary,
      percentCompletedL1,
      percentCompletedL3,
      percentCompletedL5,
      wlFunnelCompletion,
      taskCompletionRate,
      avgTaskHousesCompleted,
      classBrakedown,
      locationDistribution: locationDistribution as any,
      // Invite metrics
      inviteMetrics,
    };
  }

  // ============================================================
  // INVITE SYSTEM
  // ============================================================

  /**
   * Get player's invite code
   */
  async getPlayerInviteCode(playerId: string): Promise<string | null> {
    return this.repos.player.getInviteCode(playerId);
  }

  /**
   * Get players invited by this player
   */
  async getInvitedPlayers(playerId: string): Promise<{
    id: string;
    walletAddress: string;
    activated: boolean;
    currentLocation: number;
    wlGranted: boolean;
    createdAt: Date;
  }[]> {
    const invited = await this.repos.player.getInvitedPlayers(playerId);
    return invited.map(p => ({
      id: p.id,
      walletAddress: p.walletAddress,
      activated: p.state.playerClass !== undefined,
      currentLocation: p.state.currentLocation,
      wlGranted: p.state.wlGranted,
      createdAt: p.createdAt,
    }));
  }

  /**
   * Get invite stats for a player
   */
  async getInviteStats(playerId: string): Promise<{
    inviteCode: string | null;
    totalInvited: number;
    activated: number;
    reachedL1: number;
    gotWL: number;
    activationRate: number;
  }> {
    const inviteCode = await this.repos.player.getInviteCode(playerId);
    const stats = await this.repos.player.getInviteStats(playerId);
    
    return {
      inviteCode,
      ...stats,
      activationRate: stats.totalInvited > 0
        ? Math.round((stats.activated / stats.totalInvited) * 100)
        : 0,
    };
  }

  /**
   * Admin: Get top inviters
   */
  async adminGetTopInviters(limit: number = 10): Promise<{
    playerId: string;
    walletAddress: string;
    inviteCount: number;
    activatedCount: number;
    activationRate: number;
  }[]> {
    const topInviters = await this.repos.player.getTopInviters(limit);
    return topInviters.map(i => ({
      ...i,
      activationRate: i.inviteCount > 0
        ? Math.round((i.activatedCount / i.inviteCount) * 100)
        : 0,
    }));
  }

  /**
   * Validate invite code exists
   */
  async validateInviteCode(inviteCode: string): Promise<boolean> {
    const player = await this.repos.player.findByInviteCode(inviteCode);
    return player !== null;
  }
}

/**
 * Metrics interface
 */
export interface GameMetrics {
  totalPlayers: number;
  activePlayers: number;
  playersWithClass: number;
  playersReachedL1: number;
  playersReachedL3: number;
  playersReachedL5: number;
  playersWithFirstLegendary: number;
  playersWithWL: number;
  totalNFTsMinted: number;
  percentReachedFirstLegendary: number;
  percentCompletedL1: number;
  percentCompletedL3: number;
  percentCompletedL5: number;
  wlFunnelCompletion: number;
  taskCompletionRate: number;
  avgTaskHousesCompleted: number;
  classBrakedown: { FISHER: number; BREWER: number; MINER: number };
  locationDistribution: { L0: number; L1: number; L2: number; L3: number; L4: number; L5: number; WL: number };
  inviteMetrics: {
    playersWithInviter: number;
    totalInvitesSent: number;
    inviteActivationRate: number;
  };
}
