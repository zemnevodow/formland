import { GameService } from '../services/gameService';
import { MacroState, LocationPhase } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';

describe('GameService', () => {
  let service: GameService;

  beforeEach(() => {
    service = new GameService();
  });

  describe('Player Registration', () => {
    it('should register a new player', () => {
      const player = service.registerPlayer('0x1234567890abcdef');

      expect(player.walletAddress).toBe('0x1234567890abcdef');
      expect(player.state.macroState).toBe(MacroState.INIT);
    });

    it('should reject duplicate wallet registration', () => {
      service.registerPlayer('0x1234567890abcdef');

      expect(() => service.registerPlayer('0x1234567890abcdef')).toThrow(InvalidActionError);
    });
  });

  describe('Class Selection', () => {
    it('should select class for player', () => {
      const player = service.registerPlayer('0x1234567890abcdef');
      service.selectClass(player.id, 'FISHER');

      const progress = service.getProgress(player.id);
      expect(progress?.class).toBe('FISHER');
      expect(progress?.currentLocation).toBe(0);
    });
  });

  describe('Resource Gathering', () => {
    it('should gather resources in RESOURCE_GRIND phase', () => {
      const player = service.registerPlayer('0x1234567890abcdef');
      service.selectClass(player.id, 'FISHER');

      const result = service.gatherResource(player.id, 10);

      expect(result.resourceType).toBe('common_fish');
      expect(result.newAmount).toBe(10);
    });

    it('should accumulate resources', () => {
      const player = service.registerPlayer('0x1234567890abcdef');
      service.selectClass(player.id, 'FISHER');

      service.gatherResource(player.id, 10);
      const result = service.gatherResource(player.id, 5);

      expect(result.newAmount).toBe(15);
    });
  });

  describe('Full Journey L0 -> WL', () => {
    it('should complete full journey from L0 to WL', () => {
      const player = service.registerPlayer('0x1234567890abcdef');
      service.selectClass(player.id, 'FISHER');

      // === L0 ===
      // Gather enough resources for all 4 Task Houses
      service.gatherResource(player.id, 100);

      // Get Task Houses
      const taskHouses = service.getTaskHouses(player.id);
      expect(taskHouses.length).toBe(4);

      // Complete all 4 Task Houses on L0
      for (const { taskHouse } of taskHouses) {
        service.submitResourcesToTaskHouse(player.id, taskHouse.id);
        service.submitTaskProof(player.id, taskHouse.id, 'proof_' + taskHouse.id);
        service.confirmTask(player.id, taskHouse.id);
      }

      // Teleport to L1
      service.requestTeleport(player.id);
      service.executeTeleport(player.id);

      let progress = service.getProgress(player.id);
      expect(progress?.currentLocation).toBe(1);
      expect(progress?.phase).toBe(LocationPhase.LEGENDARY_PENDING);

      // === L1-L5 ===
      for (let loc = 1; loc <= 5; loc++) {
        // Mint legendary
        service.confirmLegendaryMint(player.id, `tx_hash_L${loc}`);

        progress = service.getProgress(player.id);
        expect(progress?.phase).toBe(LocationPhase.RESOURCE_GRIND);

        // Gather enough resources for this location (requirements scale with location)
        service.gatherResource(player.id, 500);

        // Complete Task Houses
        const locTaskHouses = service.getTaskHouses(player.id);
        for (const { taskHouse } of locTaskHouses) {
          service.submitResourcesToTaskHouse(player.id, taskHouse.id);
          service.submitTaskProof(player.id, taskHouse.id, `proof_${taskHouse.id}_L${loc}`);
          service.confirmTask(player.id, taskHouse.id);
        }

        // Teleport
        service.requestTeleport(player.id);
        service.executeTeleport(player.id);
      }

      // Check WL
      const finalProgress = service.getProgress(player.id);
      expect(finalProgress?.wlGranted).toBe(true);

      // Verify NFTs
      const nfts = service.adminGetPlayerNFTs(player.id);
      expect(nfts.length).toBe(5);
      expect(nfts.every((nft) => nft.class === 'FISHER')).toBe(true);
    });
  });

  describe('WL Eligibility', () => {
    it('should check WL eligibility correctly', () => {
      const player = service.registerPlayer('0x1234567890abcdef');
      service.selectClass(player.id, 'MINER');

      // Before journey
      let wlStatus = service.checkWL(player.id);
      expect(wlStatus.eligible).toBe(false);
      expect(wlStatus.count).toBe(0);
    });
  });
});
