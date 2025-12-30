import { ClassType } from '../fsm/types';

export enum EventType {
  // Init
  SELECT_CLASS = 'SELECT_CLASS',

  // Location
  ENTER_LOCATION = 'ENTER_LOCATION',
  TELEPORT_REQUEST = 'TELEPORT_REQUEST',
  TELEPORT_EXECUTE = 'TELEPORT_EXECUTE',

  // Legendary
  START_LEGENDARY_GATHER = 'START_LEGENDARY_GATHER',
  REQUEST_LEGENDARY_MINT = 'REQUEST_LEGENDARY_MINT',
  CONFIRM_LEGENDARY_MINT = 'CONFIRM_LEGENDARY_MINT',

  // Resources
  GATHER_RESOURCE = 'GATHER_RESOURCE',

  // Task Houses
  SUBMIT_RESOURCE_TO_TASK_HOUSE = 'SUBMIT_RESOURCE_TO_TASK_HOUSE',
  ACTIVATE_TASK = 'ACTIVATE_TASK',
  SUBMIT_TASK_PROOF = 'SUBMIT_TASK_PROOF',
  CONFIRM_TASK = 'CONFIRM_TASK',

  // WL
  CHECK_WL = 'CHECK_WL',
}

export interface BaseEvent {
  type: EventType;
  playerId: string;
  timestamp: number;
  eventId: string; // for idempotency
}

export interface SelectClassEvent extends BaseEvent {
  type: EventType.SELECT_CLASS;
  payload: {
    class: ClassType;
  };
}

export interface EnterLocationEvent extends BaseEvent {
  type: EventType.ENTER_LOCATION;
  payload: {
    locationId: number;
  };
}

export interface TeleportRequestEvent extends BaseEvent {
  type: EventType.TELEPORT_REQUEST;
}

export interface TeleportExecuteEvent extends BaseEvent {
  type: EventType.TELEPORT_EXECUTE;
}

export interface StartLegendaryGatherEvent extends BaseEvent {
  type: EventType.START_LEGENDARY_GATHER;
}

export interface RequestLegendaryMintEvent extends BaseEvent {
  type: EventType.REQUEST_LEGENDARY_MINT;
}

export interface ConfirmLegendaryMintEvent extends BaseEvent {
  type: EventType.CONFIRM_LEGENDARY_MINT;
  payload: {
    txHash: string;
  };
}

export interface GatherResourceEvent extends BaseEvent {
  type: EventType.GATHER_RESOURCE;
  payload: {
    resourceType: string;
    amount: number;
  };
}

export interface SubmitResourceToTaskHouseEvent extends BaseEvent {
  type: EventType.SUBMIT_RESOURCE_TO_TASK_HOUSE;
  payload: {
    taskHouseId: string;
    resources: { type: string; amount: number }[];
  };
}

export interface ActivateTaskEvent extends BaseEvent {
  type: EventType.ACTIVATE_TASK;
  payload: {
    taskHouseId: string;
  };
}

export interface SubmitTaskProofEvent extends BaseEvent {
  type: EventType.SUBMIT_TASK_PROOF;
  payload: {
    taskId: string;
    proof: string;
  };
}

export interface ConfirmTaskEvent extends BaseEvent {
  type: EventType.CONFIRM_TASK;
  payload: {
    taskHouseId: string;
  };
}

export interface CheckWLEvent extends BaseEvent {
  type: EventType.CHECK_WL;
}

export type GameEvent =
  | SelectClassEvent
  | EnterLocationEvent
  | TeleportRequestEvent
  | TeleportExecuteEvent
  | StartLegendaryGatherEvent
  | RequestLegendaryMintEvent
  | ConfirmLegendaryMintEvent
  | GatherResourceEvent
  | SubmitResourceToTaskHouseEvent
  | ActivateTaskEvent
  | SubmitTaskProofEvent
  | ConfirmTaskEvent
  | CheckWLEvent;
