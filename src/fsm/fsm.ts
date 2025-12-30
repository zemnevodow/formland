import { MacroState, LocationPhase, PlayerState } from './types';
import { InvalidActionError } from './errors';

export class PlayerFSM {
  constructor(private state: PlayerState) {}

  getState(): PlayerState {
    return this.state;
  }

  selectClass(playerClass: PlayerState['playerClass']) {
    if (this.state.macroState !== MacroState.INIT) {
      throw new InvalidActionError('Class can only be selected in INIT state');
    }
    this.state.playerClass = playerClass;
    this.state.macroState = MacroState.ACTIVE_LOCATION;
    this.state.currentLocation = 0;
    this.state.locationPhase = LocationPhase.RESOURCE_GRIND; // L0 rule
  }

  enterLocation() {
    if (this.state.macroState !== MacroState.ACTIVE_LOCATION) {
      throw new InvalidActionError('Cannot enter location from current state');
    }
    this.state.locationPhase = LocationPhase.ENTER;

    if (this.state.currentLocation === 0) {
      this.state.locationPhase = LocationPhase.RESOURCE_GRIND;
    } else {
      this.state.locationPhase = LocationPhase.LEGENDARY_PENDING;
    }
  }

  confirmLegendaryMint() {
    if (this.state.locationPhase !== LocationPhase.LEGENDARY_PENDING) {
      throw new InvalidActionError('Legendary mint not allowed in this phase');
    }
    this.state.legendaryMinted = true;
    this.state.locationPhase = LocationPhase.RESOURCE_GRIND;
  }

  submitTaskHouse() {
    if (
      this.state.locationPhase !== LocationPhase.RESOURCE_GRIND &&
      this.state.locationPhase !== LocationPhase.TASK_HOUSES_IN_PROGRESS
    ) {
      throw new InvalidActionError('Task House submission not allowed');
    }
    this.state.locationPhase = LocationPhase.TASK_HOUSES_IN_PROGRESS;
  }

  confirmTaskHouse() {
    if (this.state.locationPhase !== LocationPhase.TASK_HOUSES_IN_PROGRESS) {
      throw new InvalidActionError('No active Task House');
    }
    this.state.taskHousesCompleted += 1;

    if (this.state.taskHousesCompleted >= 4) {
      this.state.locationPhase = LocationPhase.LOCATION_READY_TO_EXIT;
    }
  }

  teleport() {
    if (this.state.locationPhase !== LocationPhase.LOCATION_READY_TO_EXIT) {
      throw new InvalidActionError('Teleport not allowed');
    }
    this.state.macroState = MacroState.LOCATION_COMPLETED;
  }

  completeLocation() {
    if (this.state.macroState !== MacroState.LOCATION_COMPLETED) {
      throw new InvalidActionError('Location not completed');
    }

    if (this.state.currentLocation >= 5) {
      this.state.macroState = MacroState.WL_GRANTED;
      this.state.wlGranted = true;
      return;
    }

    this.state.currentLocation += 1;
    this.state.macroState = MacroState.ACTIVE_LOCATION;
    this.state.taskHousesCompleted = 0;
    this.state.legendaryMinted = false;
    this.enterLocation();
  }
}
