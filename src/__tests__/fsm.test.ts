import { PlayerFSM } from '../fsm/fsm';
import { MacroState, LocationPhase, PlayerState } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';

function createInitialState(): PlayerState {
  return {
    macroState: MacroState.INIT,
    currentLocation: 0,
    locationPhase: LocationPhase.ENTER,
    playerClass: undefined,
    taskHousesCompleted: 0,
    legendaryMinted: false,
    wlGranted: false,
  };
}

describe('PlayerFSM', () => {
  describe('Class Selection', () => {
    it('should allow class selection in INIT state', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      const state = fsm.getState();
      expect(state.playerClass).toBe('FISHER');
      expect(state.macroState).toBe(MacroState.ACTIVE_LOCATION);
      expect(state.currentLocation).toBe(0);
    });

    it('should reject class selection outside INIT state', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      expect(() => fsm.selectClass('MINER')).toThrow(InvalidActionError);
    });
  });

  describe('L0 Special Rule', () => {
    it('should skip LEGENDARY_PENDING on L0', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      const state = fsm.getState();
      // L0 skips LEGENDARY_PENDING and goes straight to RESOURCE_GRIND
      expect(state.locationPhase).toBe(LocationPhase.RESOURCE_GRIND);
    });
  });

  describe('Task Houses', () => {
    it('should require 4 Task Houses to exit location', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      // Complete 3 Task Houses
      fsm.submitTaskHouse();
      fsm.confirmTaskHouse();
      fsm.confirmTaskHouse();
      fsm.confirmTaskHouse();

      // Should NOT be ready to exit yet
      expect(fsm.getState().locationPhase).toBe(LocationPhase.TASK_HOUSES_IN_PROGRESS);

      // Complete 4th Task House
      fsm.confirmTaskHouse();

      // NOW should be ready to exit
      expect(fsm.getState().locationPhase).toBe(LocationPhase.LOCATION_READY_TO_EXIT);
    });

    it('should reject teleport before completing all Task Houses', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      fsm.submitTaskHouse();
      fsm.confirmTaskHouse();
      fsm.confirmTaskHouse();

      expect(() => fsm.teleport()).toThrow(InvalidActionError);
    });
  });

  describe('Location Progression', () => {
    it('should progress from L0 to L1', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      // Complete L0 (4 Task Houses)
      fsm.submitTaskHouse();
      for (let i = 0; i < 4; i++) {
        fsm.confirmTaskHouse();
      }

      // Teleport
      fsm.teleport();
      expect(fsm.getState().macroState).toBe(MacroState.LOCATION_COMPLETED);

      // Complete location
      fsm.completeLocation();

      const state = fsm.getState();
      expect(state.currentLocation).toBe(1);
      expect(state.macroState).toBe(MacroState.ACTIVE_LOCATION);
      expect(state.locationPhase).toBe(LocationPhase.LEGENDARY_PENDING);
    });

    it('should require legendary mint on L1+', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      // Complete L0
      fsm.submitTaskHouse();
      for (let i = 0; i < 4; i++) {
        fsm.confirmTaskHouse();
      }
      fsm.teleport();
      fsm.completeLocation();

      // Now on L1 - should be in LEGENDARY_PENDING
      expect(fsm.getState().locationPhase).toBe(LocationPhase.LEGENDARY_PENDING);

      // Cannot gather resources before minting legendary
      expect(() => fsm.submitTaskHouse()).toThrow(InvalidActionError);
    });
  });

  describe('Legendary Mint', () => {
    it('should allow legendary mint in LEGENDARY_PENDING phase', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      // Complete L0
      fsm.submitTaskHouse();
      for (let i = 0; i < 4; i++) {
        fsm.confirmTaskHouse();
      }
      fsm.teleport();
      fsm.completeLocation();

      // Mint legendary on L1
      fsm.confirmLegendaryMint();

      const state = fsm.getState();
      expect(state.legendaryMinted).toBe(true);
      expect(state.locationPhase).toBe(LocationPhase.RESOURCE_GRIND);
    });
  });

  describe('WL Grant', () => {
    it('should grant WL after completing L5', () => {
      const fsm = new PlayerFSM(createInitialState());
      fsm.selectClass('FISHER');

      // Complete L0
      fsm.submitTaskHouse();
      for (let i = 0; i < 4; i++) {
        fsm.confirmTaskHouse();
      }
      fsm.teleport();
      fsm.completeLocation();

      // Complete L1-L5
      for (let loc = 1; loc <= 5; loc++) {
        fsm.confirmLegendaryMint();
        fsm.submitTaskHouse();
        for (let i = 0; i < 4; i++) {
          fsm.confirmTaskHouse();
        }
        fsm.teleport();
        fsm.completeLocation();
      }

      const state = fsm.getState();
      expect(state.macroState).toBe(MacroState.WL_GRANTED);
      expect(state.wlGranted).toBe(true);
    });
  });
});
