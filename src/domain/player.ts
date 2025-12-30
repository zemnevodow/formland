import { MacroState, LocationPhase, ClassType, PlayerState } from '../fsm/types';

/**
 * Player entity
 * Represents a player in the FORMLAND system
 */
export interface Player {
  id: string;
  walletAddress: string;
  state: PlayerState;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create initial player state (before class selection)
 */
export function createInitialPlayerState(): PlayerState {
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

/**
 * Create a new player
 */
export function createPlayer(id: string, walletAddress: string): Player {
  return {
    id,
    walletAddress,
    state: createInitialPlayerState(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Player progress summary (for UI / API)
 */
export interface PlayerProgress {
  playerId: string;
  class: ClassType | undefined;
  currentLocation: number;
  phase: LocationPhase;
  taskHousesCompleted: number;
  legendaryMintedThisLocation: boolean;
  totalLegendaryNFTs: number;
  wlGranted: boolean;
}

/**
 * Get player progress summary
 */
export function getPlayerProgress(player: Player, legendaryNFTCount: number): PlayerProgress {
  return {
    playerId: player.id,
    class: player.state.playerClass,
    currentLocation: player.state.currentLocation,
    phase: player.state.locationPhase,
    taskHousesCompleted: player.state.taskHousesCompleted,
    legendaryMintedThisLocation: player.state.legendaryMinted,
    totalLegendaryNFTs: legendaryNFTCount,
    wlGranted: player.state.wlGranted,
  };
}
