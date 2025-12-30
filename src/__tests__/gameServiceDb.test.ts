import { GameServiceDb } from '../services/gameServiceDb';
import { Repositories, getPrismaClient } from '../repositories';
import { MacroState, LocationPhase, ClassType } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';
import { NotificationType } from '../domain/notification';

describe('GameServiceDb', () => {
  let service: GameServiceDb;
  let repos: Repositories;

  beforeAll(async () => {
    repos = new Repositories(getPrismaClient());
    service = new GameServiceDb(repos);
    await service.initialize();
  });

  beforeEach(async () => {
    // Clean DB before each test
    await repos.cleanAll();
    // Re-initialize task houses after clean
    await service.initialize();
  });

  afterAll(async () => {
    await repos.disconnect();
  });

  describe('Player Registration', () => {
    it('should register a new player', async () => {
      const result = await service.registerPlayer('0xTestWallet123');

      expect(result.player).toBeDefined();
      expect(result.player.walletAddress).toBe('0xTestWallet123');
      expect(result.player.state.macroState).toBe(MacroState.INIT);
      expect(result.player.state.currentLocation).toBe(0);
      expect(result.inviteCode).toBeDefined();
    });

    it('should reject duplicate wallet registration', async () => {
      await service.registerPlayer('0xDuplicateWallet');

      await expect(service.registerPlayer('0xDuplicateWallet')).rejects.toThrow(
        InvalidActionError
      );
    });

    it('should persist player after registration', async () => {
      const result = await service.registerPlayer('0xPersistTest');
      
      const found = await service.getPlayer(result.player.id);
      expect(found).toBeDefined();
      expect(found!.walletAddress).toBe('0xPersistTest');
    });
  });

  describe('Class Selection', () => {
    it('should allow class selection', async () => {
      const result = await service.registerPlayer('0xClassTest');
      await service.selectClass(result.player.id, 'FISHER');

      const progress = await service.getProgress(result.player.id);
      expect(progress?.class).toBe('FISHER');
      expect(progress?.phase).toBe(LocationPhase.RESOURCE_GRIND);
    });

    it('should persist class selection', async () => {
      const result = await service.registerPlayer('0xClassPersist');
      await service.selectClass(result.player.id, 'BREWER');

      // Simulate server restart by creating new service instance
      const newService = new GameServiceDb(repos);
      const progress = await newService.getProgress(result.player.id);
      
      expect(progress?.class).toBe('BREWER');
    });
  });

  describe('Resource Gathering', () => {
    it('should allow gathering resources', async () => {
      const result = await service.registerPlayer('0xGatherTest');
      await service.selectClass(result.player.id, 'MINER');

      const gatherResult = await service.gatherResource(result.player.id, 50);
      
      expect(gatherResult.resourceType).toBeDefined();
      expect(gatherResult.newAmount).toBe(50);
    });

    it('should accumulate resources', async () => {
      const result = await service.registerPlayer('0xAccumTest');
      await service.selectClass(result.player.id, 'FISHER');

      await service.gatherResource(result.player.id, 10);
      const gatherResult = await service.gatherResource(result.player.id, 15);
      
      expect(gatherResult.newAmount).toBe(25);
    });
  });

  describe('Task Houses', () => {
    it('should get task houses for location', async () => {
      const result = await service.registerPlayer('0xTaskHouseTest');
      await service.selectClass(result.player.id, 'FISHER');

      const taskHouses = await service.getTaskHouses(result.player.id);
      
      expect(taskHouses.length).toBe(4);
      expect(taskHouses[0].taskHouse.locationId).toBe(0);
    });

    it('should allow submitting resources to task house', async () => {
      const result = await service.registerPlayer('0xSubmitTest');
      await service.selectClass(result.player.id, 'FISHER');

      await service.gatherResource(result.player.id, 100);

      const taskHouses = await service.getTaskHouses(result.player.id);
      await service.submitResourcesToTaskHouse(result.player.id, taskHouses[0].taskHouse.id);

      const updated = await service.getTaskHouses(result.player.id);
      expect(updated[0].playerState.resourcesSubmitted).toBe(true);
    });
  });

  describe('Full Location Flow', () => {
    it('should complete a full location', async () => {
      const result = await service.registerPlayer('0xFullFlowTest');
      await service.selectClass(result.player.id, 'FISHER');

      await service.gatherResource(result.player.id, 500);

      const taskHouses = await service.getTaskHouses(result.player.id);
      
      for (const { taskHouse } of taskHouses) {
        await service.submitResourcesToTaskHouse(result.player.id, taskHouse.id);
        await service.submitTaskProof(result.player.id, taskHouse.id, 'proof123');
        await service.confirmTask(result.player.id, taskHouse.id);
      }

      const progress = await service.getProgress(result.player.id);
      expect(progress?.taskHousesCompleted).toBe(4);
      expect(progress?.phase).toBe(LocationPhase.LOCATION_READY_TO_EXIT);
    });
  });

  describe('Notifications', () => {
    it('should create and retrieve notifications', async () => {
      const result = await service.registerPlayer('0xNotifTest');
      
      await service.adminSendNotification(
        'Test Title',
        'Test Message',
        NotificationType.INFO,
        24,
        'all'
      );

      const notifications = await service.getPlayerNotifications(result.player.id);
      expect(notifications.length).toBe(1);
      expect(notifications[0].notification.title).toBe('Test Title');
    });

    it('should mark notification as read', async () => {
      const result = await service.registerPlayer('0xReadNotifTest');
      
      const notification = await service.adminSendNotification(
        'Read Test',
        'Message',
        NotificationType.INFO,
        24,
        'all'
      );

      await service.markNotificationRead(result.player.id, notification.id);

      const notifications = await service.getPlayerNotifications(result.player.id);
      expect(notifications[0].read).toBe(true);
    });
  });

  describe('Metrics', () => {
    it('should return correct metrics', async () => {
      const p1 = await service.registerPlayer('0xMetrics1');
      const p2 = await service.registerPlayer('0xMetrics2');
      
      await service.selectClass(p1.player.id, 'FISHER');
      await service.selectClass(p2.player.id, 'MINER');

      const metrics = await service.adminGetMetrics();
      
      expect(metrics.totalPlayers).toBe(2);
      expect(metrics.playersWithClass).toBe(2);
      expect(metrics.classBrakedown.FISHER).toBe(1);
      expect(metrics.classBrakedown.MINER).toBe(1);
    });
  });

  describe('Invite System', () => {
    it('should generate invite code on registration', async () => {
      const result = await service.registerPlayer('0xInviteTest1');
      
      expect(result.inviteCode).toBeDefined();
      expect(result.inviteCode).toMatch(/^INV/);
    });

    it('should allow registration with valid invite code', async () => {
      const inviter = await service.registerPlayer('0xInviter1');
      const invitee = await service.registerPlayer('0xInvitee1', inviter.inviteCode!);
      
      expect(invitee.invitedBy).toBe(inviter.player.id);
    });

    it('should reject invalid invite code', async () => {
      await expect(
        service.registerPlayer('0xBadInvite', 'INVALID_CODE')
      ).rejects.toThrow(InvalidActionError);
    });

    it('should track invited players', async () => {
      const inviter = await service.registerPlayer('0xInviter2');
      await service.registerPlayer('0xInvitee2a', inviter.inviteCode!);
      await service.registerPlayer('0xInvitee2b', inviter.inviteCode!);
      
      const invited = await service.getInvitedPlayers(inviter.player.id);
      expect(invited.length).toBe(2);
    });

    it('should track invite stats', async () => {
      const inviter = await service.registerPlayer('0xInviter3');
      const invitee1 = await service.registerPlayer('0xInvitee3a', inviter.inviteCode!);
      const invitee2 = await service.registerPlayer('0xInvitee3b', inviter.inviteCode!);
      
      // Activate one invitee
      await service.selectClass(invitee1.player.id, 'FISHER');
      
      const stats = await service.getInviteStats(inviter.player.id);
      expect(stats.totalInvited).toBe(2);
      expect(stats.activated).toBe(1);
      expect(stats.activationRate).toBe(50);
    });

    it('should include invite metrics in admin metrics', async () => {
      const inviter = await service.registerPlayer('0xInviter4');
      const invitee = await service.registerPlayer('0xInvitee4', inviter.inviteCode!);
      await service.selectClass(invitee.player.id, 'BREWER');
      
      const metrics = await service.adminGetMetrics();
      expect(metrics.inviteMetrics.playersWithInviter).toBe(1);
      expect(metrics.inviteMetrics.inviteActivationRate).toBe(100);
    });
  });
});
