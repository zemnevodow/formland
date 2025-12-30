import { PlayerFSM } from '../fsm/fsm';
import { MacroState, LocationPhase, ClassType, PlayerState } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';
import { EventDispatcher } from '../events/dispatcher';
import {
  EventType,
  GameEvent,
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
import {
  Player,
  createPlayer,
  createInitialPlayerState,
  PlayerProgress,
  getPlayerProgress,
} from '../domain/player';
import { getLocation, getResourceType, getLegendaryItem } from '../domain/location';
import {
  TaskHouse,
  Task,
  PlayerTaskHouseState,
  createPlayerTaskHouseState,
  createTaskHousesForLocation,
} from '../domain/taskHouse';
import {
  PlayerResources,
  createPlayerResources,
  addResource,
  removeResource,
  hasResources,
} from '../domain/resource';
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
  isNotificationExpired,
  isNotificationForPlayer,
} from '../domain/notification';

/**
 * GameService
 *
 * Application layer that orchestrates:
 * - FSM
 * - Events
 * - Domain entities
 *
 * This is the SINGLE ENTRY POINT for all game logic.
 * API layer should ONLY call GameService methods.
 */
export class GameService {
  // In-memory storage (replace with DB in production)
  private players: Map<string, Player> = new Map();
  private playerFSMs: Map<string, PlayerFSM> = new Map();
  private dispatchers: Map<string, EventDispatcher> = new Map();
  private playerResources: Map<string, PlayerResources> = new Map();
  private playerNFTs: Map<string, LegendaryNFT[]> = new Map();
  private taskHouses: Map<string, TaskHouse[]> = new Map(); // locationId -> TaskHouses
  private playerTaskHouseStates: Map<string, PlayerTaskHouseState[]> = new Map();
  private tasks: Map<string, Task> = new Map();
  private notifications: Map<string, Notification> = new Map();
  private playerReadNotifications: Map<string, Set<string>> = new Map();

  // Event counter for unique IDs
  private eventCounter: number = 0;
  private notificationCounter: number = 0;

  constructor() {
    this.initializeTaskHouses();
  }

  /**
   * Initialize Task Houses for all locations
   */
  private initializeTaskHouses(): void {
    for (let locationId = 0; locationId <= 5; locationId++) {
      // Default resource type (will be overridden per player class)
      const taskHouses = createTaskHousesForLocation(locationId, 'resource', 10 * (locationId + 1));
      this.taskHouses.set(`L${locationId}`, taskHouses);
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

  // ============================================================
  // PLAYER MANAGEMENT
  // ============================================================

  /**
   * Register new player
   */
  registerPlayer(walletAddress: string): Player {
    const playerId = `player_${walletAddress.slice(0, 8)}_${Date.now()}`;

    // Check if wallet already registered
    for (const player of this.players.values()) {
      if (player.walletAddress === walletAddress) {
        throw new InvalidActionError('Wallet already registered');
      }
    }

    const player = createPlayer(playerId, walletAddress);
    const fsm = new PlayerFSM(player.state);
    const dispatcher = new EventDispatcher(fsm);

    this.players.set(playerId, player);
    this.playerFSMs.set(playerId, fsm);
    this.dispatchers.set(playerId, dispatcher);
    this.playerResources.set(playerId, createPlayerResources(playerId));
    this.playerNFTs.set(playerId, []);
    this.playerTaskHouseStates.set(playerId, []);

    return player;
  }

  /**
   * Get player by ID
   */
  getPlayer(playerId: string): Player | undefined {
    return this.players.get(playerId);
  }

  /**
   * Get player progress
   */
  getProgress(playerId: string): PlayerProgress | undefined {
    const player = this.players.get(playerId);
    if (!player) return undefined;

    const nfts = this.playerNFTs.get(playerId) || [];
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
  selectClass(playerId: string, playerClass: ClassType): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const event: SelectClassEvent = {
      type: EventType.SELECT_CLASS,
      ...this.createBaseEventFields(playerId),
      payload: { class: playerClass },
    };

    dispatcher.dispatch(event);

    // Update player record
    const player = this.players.get(playerId)!;
    player.state = dispatcher.getState();
    player.updatedAt = new Date();

    // Initialize Task House states for starting location (L0)
    this.initializePlayerTaskHouseStates(playerId, 0);
  }

  // ============================================================
  // LOCATION
  // ============================================================

  /**
   * Enter current location
   */
  enterLocation(playerId: string): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;
    const locationId = player.state.currentLocation;

    const event: EnterLocationEvent = {
      type: EventType.ENTER_LOCATION,
      ...this.createBaseEventFields(playerId),
      payload: { locationId },
    };

    dispatcher.dispatch(event);

    // Update player
    player.state = dispatcher.getState();
    player.updatedAt = new Date();

    // Initialize Task House states for this location
    this.initializePlayerTaskHouseStates(playerId, locationId);
  }

  /**
   * Initialize player's Task House states for a location
   */
  private initializePlayerTaskHouseStates(playerId: string, locationId: number): void {
    const taskHouses = this.taskHouses.get(`L${locationId}`) || [];

    // Create fresh states for this location (reset for each location)
    const states: PlayerTaskHouseState[] = [];

    for (const th of taskHouses) {
      states.push(createPlayerTaskHouseState(playerId, th.id));
    }

    this.playerTaskHouseStates.set(playerId, states);
  }

  // ============================================================
  // LEGENDARY
  // ============================================================

  /**
   * Start legendary gather (minigame entry point)
   */
  startLegendaryGather(playerId: string): { itemName: string } {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;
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
  confirmLegendaryMint(playerId: string, txHash: string): LegendaryNFT {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;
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
    const nfts = this.playerNFTs.get(playerId) || [];
    nfts.push(nft);
    this.playerNFTs.set(playerId, nfts);

    // Dispatch event
    const event: ConfirmLegendaryMintEvent = {
      type: EventType.CONFIRM_LEGENDARY_MINT,
      ...this.createBaseEventFields(playerId),
      payload: { txHash },
    };

    dispatcher.dispatch(event);

    // Update player
    player.state = dispatcher.getState();
    player.updatedAt = new Date();

    return nft;
  }

  // ============================================================
  // RESOURCES
  // ============================================================

  /**
   * Gather resources
   */
  gatherResource(playerId: string, amount: number): { resourceType: string; newAmount: number } {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;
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
    const inventory = this.playerResources.get(playerId)!;
    addResource(inventory, resourceType, amount);

    // Dispatch event
    const event: GatherResourceEvent = {
      type: EventType.GATHER_RESOURCE,
      ...this.createBaseEventFields(playerId),
      payload: { resourceType, amount },
    };

    dispatcher.dispatch(event);

    const newAmount = inventory.resources.find((r) => r.resourceType === resourceType)?.amount || 0;

    return { resourceType, newAmount };
  }

  // ============================================================
  // TASK HOUSES
  // ============================================================

  /**
   * Get Task Houses for player's current location
   */
  getTaskHouses(playerId: string): { taskHouse: TaskHouse; playerState: PlayerTaskHouseState }[] {
    const player = this.players.get(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const locationId = player.state.currentLocation;
    const taskHouses = this.taskHouses.get(`L${locationId}`) || [];
    const states = this.playerTaskHouseStates.get(playerId) || [];

    return taskHouses.map((th) => {
      const playerState = states.find((s) => s.taskHouseId === th.id) || createPlayerTaskHouseState(playerId, th.id);
      return { taskHouse: th, playerState };
    });
  }

  /**
   * Submit resources to Task House
   */
  submitResourcesToTaskHouse(playerId: string, taskHouseId: string): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;
    const state = player.state;

    // Find Task House
    const taskHouses = this.taskHouses.get(`L${state.currentLocation}`) || [];
    const taskHouse = taskHouses.find((th) => th.id === taskHouseId);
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
    const inventory = this.playerResources.get(playerId)!;
    if (!hasResources(inventory, playerResourceType, requiredAmount)) {
      throw new InvalidActionError(`Insufficient resources: ${playerResourceType}`);
    }

    // Remove resources
    removeResource(inventory, playerResourceType, requiredAmount);

    // Update player Task House state
    const states = this.playerTaskHouseStates.get(playerId) || [];
    const thState = states.find((s) => s.taskHouseId === taskHouseId);
    if (thState) {
      thState.resourcesSubmitted = true;
      thState.taskActivated = true;
    }

    // Dispatch event
    const event: SubmitResourceToTaskHouseEvent = {
      type: EventType.SUBMIT_RESOURCE_TO_TASK_HOUSE,
      ...this.createBaseEventFields(playerId),
      payload: {
        taskHouseId,
        resources: taskHouse.resourceRequirements.map((r) => ({
          type: r.resourceType,
          amount: r.amount,
        })),
      },
    };

    dispatcher.dispatch(event);

    // Update player
    player.state = dispatcher.getState();
    player.updatedAt = new Date();
  }

  /**
   * Submit task proof
   */
  submitTaskProof(playerId: string, taskHouseId: string, proof: string): { proofHash: string } {
    const player = this.players.get(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    // Find player Task House state
    const states = this.playerTaskHouseStates.get(playerId) || [];
    const thState = states.find((s) => s.taskHouseId === taskHouseId);

    if (!thState || !thState.taskActivated) {
      throw new InvalidActionError('Task not activated');
    }

    if (thState.taskConfirmed) {
      throw new InvalidActionError('Task already confirmed');
    }

    // Generate proof hash (simple hash for MVP)
    const proofHash = `proof_${Buffer.from(proof).toString('base64').slice(0, 16)}_${Date.now()}`;

    thState.proofSubmitted = true;
    thState.proofHash = proofHash;

    return { proofHash };
  }

  /**
   * Confirm task (called by validator/admin)
   */
  confirmTask(playerId: string, taskHouseId: string): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const player = this.players.get(playerId)!;

    // Find player Task House state
    const states = this.playerTaskHouseStates.get(playerId) || [];
    const thState = states.find((s) => s.taskHouseId === taskHouseId);

    if (!thState || !thState.proofSubmitted) {
      throw new InvalidActionError('No proof submitted');
    }

    if (thState.taskConfirmed) {
      throw new InvalidActionError('Task already confirmed');
    }

    // Mark confirmed
    thState.taskConfirmed = true;
    thState.completedAt = new Date();

    // Dispatch event
    const event: ConfirmTaskEvent = {
      type: EventType.CONFIRM_TASK,
      ...this.createBaseEventFields(playerId),
      payload: { taskHouseId },
    };

    dispatcher.dispatch(event);

    // Update player
    player.state = dispatcher.getState();
    player.updatedAt = new Date();
  }

  // ============================================================
  // TELEPORT
  // ============================================================

  /**
   * Request teleport to next location
   */
  requestTeleport(playerId: string): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const event: TeleportRequestEvent = {
      type: EventType.TELEPORT_REQUEST,
      ...this.createBaseEventFields(playerId),
    };

    dispatcher.dispatch(event);

    const player = this.players.get(playerId)!;
    player.state = dispatcher.getState();
    player.updatedAt = new Date();
  }

  /**
   * Execute teleport
   */
  executeTeleport(playerId: string): void {
    const dispatcher = this.dispatchers.get(playerId);
    if (!dispatcher) throw new InvalidActionError('Player not found');

    const event: TeleportExecuteEvent = {
      type: EventType.TELEPORT_EXECUTE,
      ...this.createBaseEventFields(playerId),
    };

    dispatcher.dispatch(event);

    const player = this.players.get(playerId)!;
    player.state = dispatcher.getState();
    player.updatedAt = new Date();

    // Initialize Task House states for new location
    this.initializePlayerTaskHouseStates(playerId, player.state.currentLocation);

    // Check WL
    this.checkWL(playerId);
  }

  // ============================================================
  // WHITELIST
  // ============================================================

  /**
   * Check and grant WL if eligible
   */
  checkWL(playerId: string): { eligible: boolean; class: ClassType | null; count: number } {
    const player = this.players.get(playerId);
    if (!player) throw new InvalidActionError('Player not found');

    const nfts = this.playerNFTs.get(playerId) || [];
    const result = checkWLEligibility(nfts);

    if (result.eligible && !player.state.wlGranted) {
      player.state.wlGranted = true;
      player.state.macroState = MacroState.WL_GRANTED;
      player.updatedAt = new Date();
    }

    return result;
  }

  // ============================================================
  // ADMIN (MVP)
  // ============================================================

  /**
   * Admin: Add task to system
   */
  adminAddTask(task: Task): void {
    this.tasks.set(task.id, task);
  }

  /**
   * Admin: Assign task to Task House
   */
  adminAssignTaskToTaskHouse(locationId: number, taskHouseIndex: number, taskId: string): void {
    const taskHouses = this.taskHouses.get(`L${locationId}`);
    if (!taskHouses) throw new InvalidActionError('Location not found');

    const taskHouse = taskHouses[taskHouseIndex];
    if (!taskHouse) throw new InvalidActionError('Task House not found');

    const task = this.tasks.get(taskId);
    if (!task) throw new InvalidActionError('Task not found');

    taskHouse.taskId = taskId;
  }

  /**
   * Admin: Get all players (for admin panel)
   */
  adminGetAllPlayers(): Player[] {
    return Array.from(this.players.values());
  }

  /**
   * Admin: Get player NFTs
   */
  adminGetPlayerNFTs(playerId: string): LegendaryNFT[] {
    return this.playerNFTs.get(playerId) || [];
  }

  // ============================================================
  // NOTIFICATIONS
  // ============================================================

  /**
   * Admin: Send notification to all players
   */
  adminSendNotification(
    title: string,
    message: string,
    type: NotificationType = NotificationType.INFO,
    expiresInHours: number | null = 24,
    targetPlayers: 'all' | string[] = 'all'
  ): Notification {
    const id = `notif_${Date.now()}_${++this.notificationCounter}`;
    const notification = createNotification(id, title, message, type, expiresInHours, targetPlayers);
    this.notifications.set(id, notification);
    return notification;
  }

  /**
   * Admin: Get all notifications
   */
  adminGetAllNotifications(): Notification[] {
    return Array.from(this.notifications.values())
      .filter((n) => !isNotificationExpired(n))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Admin: Delete notification
   */
  adminDeleteNotification(notificationId: string): void {
    this.notifications.delete(notificationId);
  }

  /**
   * Player: Get notifications for player
   */
  getPlayerNotifications(playerId: string): { notification: Notification; read: boolean }[] {
    const readIds = this.playerReadNotifications.get(playerId) || new Set();

    return Array.from(this.notifications.values())
      .filter((n) => !isNotificationExpired(n) && isNotificationForPlayer(n, playerId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((notification) => ({
        notification,
        read: readIds.has(notification.id),
      }));
  }

  /**
   * Player: Mark notification as read
   */
  markNotificationRead(playerId: string, notificationId: string): void {
    let readIds = this.playerReadNotifications.get(playerId);
    if (!readIds) {
      readIds = new Set();
      this.playerReadNotifications.set(playerId, readIds);
    }
    readIds.add(notificationId);
  }

  // ============================================================
  // METRICS
  // ============================================================

  /**
   * Admin: Get comprehensive metrics
   */
  adminGetMetrics(): GameMetrics {
    const players = Array.from(this.players.values());
    const totalPlayers = players.length;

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
      };
    }

    // Count various metrics
    let activePlayers = 0;
    let playersWithClass = 0;
    let playersReachedL1 = 0;
    let playersReachedL3 = 0;
    let playersReachedL5 = 0;
    let playersWithFirstLegendary = 0;
    let playersWithWL = 0;
    let totalNFTsMinted = 0;
    let totalTaskHousesCompleted = 0;

    const classBrakedown = { FISHER: 0, BREWER: 0, MINER: 0 };
    const locationDistribution = { L0: 0, L1: 0, L2: 0, L3: 0, L4: 0, L5: 0, WL: 0 };

    for (const player of players) {
      const state = player.state;
      const nfts = this.playerNFTs.get(player.id) || [];

      // Active = has selected class
      if (state.macroState !== MacroState.INIT) {
        activePlayers++;
      }

      // Has class
      if (state.playerClass) {
        playersWithClass++;
        classBrakedown[state.playerClass]++;
      }

      // Location reached
      if (state.currentLocation >= 1 || state.macroState === MacroState.WL_GRANTED) {
        playersReachedL1++;
      }
      if (state.currentLocation >= 3 || state.macroState === MacroState.WL_GRANTED) {
        playersReachedL3++;
      }
      if (state.currentLocation >= 5 || state.macroState === MacroState.WL_GRANTED) {
        playersReachedL5++;
      }

      // First legendary
      if (nfts.length >= 1) {
        playersWithFirstLegendary++;
      }

      // WL
      if (state.wlGranted) {
        playersWithWL++;
        locationDistribution['WL']++;
      } else {
        const locKey = `L${state.currentLocation}` as keyof typeof locationDistribution;
        if (locKey in locationDistribution) {
          locationDistribution[locKey]++;
        }
      }

      // NFTs
      totalNFTsMinted += nfts.length;

      // Task houses completed
      totalTaskHousesCompleted += state.taskHousesCompleted;
    }

    // Calculate percentages (avoid division by zero)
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

    // Task completion rate (avg task houses / 4)
    const avgTaskHousesCompleted = activePlayers > 0
      ? Math.round((totalTaskHousesCompleted / activePlayers) * 10) / 10
      : 0;

    const taskCompletionRate = activePlayers > 0
      ? Math.round((totalTaskHousesCompleted / (activePlayers * 4)) * 100)
      : 0;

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
      locationDistribution,
    };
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
}
