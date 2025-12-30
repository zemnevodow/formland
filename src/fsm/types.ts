export enum MacroState {
  INIT = 'INIT',
  ACTIVE_LOCATION = 'ACTIVE_LOCATION',
  LOCATION_COMPLETED = 'LOCATION_COMPLETED',
  WL_GRANTED = 'WL_GRANTED',
}

export enum LocationPhase {
  ENTER = 'ENTER',
  LEGENDARY_PENDING = 'LEGENDARY_PENDING',
  RESOURCE_GRIND = 'RESOURCE_GRIND',
  TASK_HOUSES_IN_PROGRESS = 'TASK_HOUSES_IN_PROGRESS',
  LOCATION_READY_TO_EXIT = 'LOCATION_READY_TO_EXIT',
}

export type ClassType = 'FISHER' | 'BREWER' | 'MINER';

export interface PlayerState {
  macroState: MacroState;
  currentLocation: number; // 0..5
  locationPhase: LocationPhase;
  playerClass?: ClassType;
  taskHousesCompleted: number;
  legendaryMinted: boolean;
  wlGranted: boolean;
}
