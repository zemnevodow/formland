import { PlayerFSM } from '../fsm/fsm';
import { PlayerState, MacroState } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';
import {
  GameEvent,
  EventType,
  SelectClassEvent,
  ConfirmLegendaryMintEvent,
  ConfirmTaskEvent,
} from './types';

/**
 * EventDispatcher
 *
 * Single entry point for all game events.
 * Maps events to FSM methods.
 * Handles idempotency checks.
 * All state changes MUST go through here.
 */
export class EventDispatcher {
  private processedEvents: Set<string> = new Set();

  constructor(private fsm: PlayerFSM) {}

  /**
   * Dispatch an event to the FSM
   * Returns true if event was processed, false if duplicate
   */
  dispatch(event: GameEvent): boolean {
    // Idempotency check
    if (this.processedEvents.has(event.eventId)) {
      console.log(`[EventDispatcher] Duplicate event ignored: ${event.eventId}`);
      return false;
    }

    // Process event
    this.processEvent(event);

    // Mark as processed
    this.processedEvents.add(event.eventId);

    return true;
  }

  private processEvent(event: GameEvent): void {
    switch (event.type) {
      case EventType.SELECT_CLASS:
        this.handleSelectClass(event as SelectClassEvent);
        break;

      case EventType.ENTER_LOCATION:
        this.handleEnterLocation();
        break;

      case EventType.START_LEGENDARY_GATHER:
        this.handleStartLegendaryGather();
        break;

      case EventType.CONFIRM_LEGENDARY_MINT:
        this.handleConfirmLegendaryMint(event as ConfirmLegendaryMintEvent);
        break;

      case EventType.GATHER_RESOURCE:
        this.handleGatherResource();
        break;

      case EventType.SUBMIT_RESOURCE_TO_TASK_HOUSE:
        this.handleSubmitResourceToTaskHouse();
        break;

      case EventType.ACTIVATE_TASK:
        // Task activation is handled by Task House submission
        // No additional FSM state change needed
        break;

      case EventType.SUBMIT_TASK_PROOF:
        // Proof submission goes to validation queue
        // FSM waits for CONFIRM_TASK
        break;

      case EventType.CONFIRM_TASK:
        this.handleConfirmTask(event as ConfirmTaskEvent);
        break;

      case EventType.TELEPORT_REQUEST:
        this.handleTeleportRequest();
        break;

      case EventType.TELEPORT_EXECUTE:
        this.handleTeleportExecute();
        break;

      case EventType.CHECK_WL:
        this.handleCheckWL();
        break;

      default:
        throw new InvalidActionError(`Unknown event type: ${(event as GameEvent).type}`);
    }
  }

  private handleSelectClass(event: SelectClassEvent): void {
    this.fsm.selectClass(event.payload.class);
  }

  private handleEnterLocation(): void {
    this.fsm.enterLocation();
  }

  private handleStartLegendaryGather(): void {
    // Guard: must be in LEGENDARY_PENDING phase
    const state = this.fsm.getState();
    if (state.locationPhase !== 'LEGENDARY_PENDING') {
      throw new InvalidActionError('Cannot start legendary gather in this phase');
    }
    // Actual minigame logic is outside FSM
    // FSM just validates the phase
  }

  private handleConfirmLegendaryMint(event: ConfirmLegendaryMintEvent): void {
    // TODO: Verify txHash on-chain
    this.fsm.confirmLegendaryMint();
  }

  private handleGatherResource(): void {
    // Guard: must be in RESOURCE_GRIND or TASK_HOUSES_IN_PROGRESS
    const state = this.fsm.getState();
    if (
      state.locationPhase !== 'RESOURCE_GRIND' &&
      state.locationPhase !== 'TASK_HOUSES_IN_PROGRESS'
    ) {
      throw new InvalidActionError('Cannot gather resources in this phase');
    }
    // Actual resource logic is outside FSM
  }

  private handleSubmitResourceToTaskHouse(): void {
    this.fsm.submitTaskHouse();
  }

  private handleConfirmTask(event: ConfirmTaskEvent): void {
    this.fsm.confirmTaskHouse();
  }

  private handleTeleportRequest(): void {
    this.fsm.teleport();
  }

  private handleTeleportExecute(): void {
    this.fsm.completeLocation();
  }

  private handleCheckWL(): void {
    const state = this.fsm.getState();
    if (state.macroState === MacroState.WL_GRANTED) {
      // Already granted
      return;
    }
    // WL check happens after completing L5
    // FSM handles this in completeLocation()
  }

  /**
   * Get current player state (read-only)
   */
  getState(): PlayerState {
    return this.fsm.getState();
  }

  /**
   * Clear processed events (for testing only)
   */
  clearProcessedEvents(): void {
    this.processedEvents.clear();
  }
}
