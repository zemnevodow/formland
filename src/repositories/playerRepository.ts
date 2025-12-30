import { PrismaClient, Player as PrismaPlayer, Prisma } from '@prisma/client';
import { Player } from '../domain/player';
import { PlayerState, MacroState, LocationPhase, ClassType } from '../fsm/types';

/**
 * Extended Player interface with invite info
 */
export interface PlayerWithInvite extends Player {
  inviteCode: string | null;
  invitedById: string | null;
}

/**
 * Convert Prisma Player to Domain Player
 */
function toDomain(prismaPlayer: PrismaPlayer): Player {
  const state: PlayerState = {
    macroState: prismaPlayer.macroState as MacroState,
    currentLocation: prismaPlayer.currentLocation,
    locationPhase: prismaPlayer.locationPhase as LocationPhase,
    playerClass: prismaPlayer.playerClass as ClassType | undefined,
    taskHousesCompleted: prismaPlayer.taskHousesCompleted,
    legendaryMinted: prismaPlayer.legendaryMinted,
    wlGranted: prismaPlayer.wlGranted,
  };

  return {
    id: prismaPlayer.id,
    walletAddress: prismaPlayer.walletAddress,
    state,
    createdAt: prismaPlayer.createdAt,
    updatedAt: prismaPlayer.updatedAt,
  };
}

/**
 * Convert Prisma Player to Domain Player with invite info
 */
function toDomainWithInvite(prismaPlayer: PrismaPlayer): PlayerWithInvite {
  const base = toDomain(prismaPlayer);
  return {
    ...base,
    inviteCode: prismaPlayer.inviteCode,
    invitedById: prismaPlayer.invitedById,
  };
}

export class PlayerRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Generate unique invite code
   */
  private generateInviteCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, O, 0, 1 to avoid confusion
    let code = 'INV';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  /**
   * Create new player
   */
  async create(id: string, walletAddress: string, invitedById?: string): Promise<PlayerWithInvite> {
    const inviteCode = this.generateInviteCode();
    
    const prismaPlayer = await this.prisma.player.create({
      data: {
        id,
        walletAddress,
        inviteCode,
        invitedById: invitedById || null,
        macroState: 'INIT',
        currentLocation: 0,
        locationPhase: 'ENTER',
        taskHousesCompleted: 0,
        legendaryMinted: false,
        wlGranted: false,
      },
    });

    return toDomainWithInvite(prismaPlayer);
  }

  /**
   * Find player by ID
   */
  async findById(id: string): Promise<Player | null> {
    const prismaPlayer = await this.prisma.player.findUnique({
      where: { id },
    });

    return prismaPlayer ? toDomain(prismaPlayer) : null;
  }

  /**
   * Find player by wallet address
   */
  async findByWallet(walletAddress: string): Promise<Player | null> {
    const prismaPlayer = await this.prisma.player.findUnique({
      where: { walletAddress },
    });

    return prismaPlayer ? toDomain(prismaPlayer) : null;
  }

  /**
   * Update player state
   */
  async updateState(id: string, state: PlayerState): Promise<Player> {
    const prismaPlayer = await this.prisma.player.update({
      where: { id },
      data: {
        macroState: state.macroState,
        currentLocation: state.currentLocation,
        locationPhase: state.locationPhase,
        playerClass: state.playerClass || null,
        taskHousesCompleted: state.taskHousesCompleted,
        legendaryMinted: state.legendaryMinted,
        wlGranted: state.wlGranted,
      },
    });

    return toDomain(prismaPlayer);
  }

  /**
   * Get all players
   */
  async findAll(): Promise<Player[]> {
    const players = await this.prisma.player.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return players.map(toDomain);
  }

  /**
   * Count players by various criteria
   */
  async countByMacroState(macroState: MacroState): Promise<number> {
    return this.prisma.player.count({
      where: { macroState },
    });
  }

  async countByLocation(locationId: number): Promise<number> {
    return this.prisma.player.count({
      where: { currentLocation: locationId },
    });
  }

  async countByClass(playerClass: ClassType): Promise<number> {
    return this.prisma.player.count({
      where: { playerClass },
    });
  }

  async countWithClass(): Promise<number> {
    return this.prisma.player.count({
      where: { playerClass: { not: null } },
    });
  }

  async countWithWL(): Promise<number> {
    return this.prisma.player.count({
      where: { wlGranted: true },
    });
  }

  async countReachedLocation(minLocation: number): Promise<number> {
    return this.prisma.player.count({
      where: {
        OR: [
          { currentLocation: { gte: minLocation } },
          { wlGranted: true },
        ],
      },
    });
  }

  /**
   * Get total task houses completed across all players
   */
  async sumTaskHousesCompleted(): Promise<number> {
    const result = await this.prisma.player.aggregate({
      _sum: { taskHousesCompleted: true },
    });
    return result._sum.taskHousesCompleted || 0;
  }

  /**
   * Get location distribution
   */
  async getLocationDistribution(): Promise<Record<string, number>> {
    const result = await this.prisma.player.groupBy({
      by: ['currentLocation', 'wlGranted'],
      _count: true,
    });

    const distribution: Record<string, number> = {
      L0: 0, L1: 0, L2: 0, L3: 0, L4: 0, L5: 0, WL: 0,
    };

    for (const row of result) {
      if (row.wlGranted) {
        distribution['WL'] += row._count;
      } else {
        const key = `L${row.currentLocation}`;
        if (key in distribution) {
          distribution[key] += row._count;
        }
      }
    }

    return distribution;
  }

  /**
   * Get class distribution
   */
  async getClassDistribution(): Promise<Record<ClassType, number>> {
    const result = await this.prisma.player.groupBy({
      by: ['playerClass'],
      _count: true,
      where: { playerClass: { not: null } },
    });

    const distribution: Record<ClassType, number> = {
      FISHER: 0, BREWER: 0, MINER: 0,
    };

    for (const row of result) {
      if (row.playerClass) {
        distribution[row.playerClass] = row._count;
      }
    }

    return distribution;
  }

  /**
   * Delete player (for tests)
   */
  async delete(id: string): Promise<void> {
    await this.prisma.player.delete({
      where: { id },
    });
  }

  /**
   * Delete all players (for tests)
   */
  async deleteAll(): Promise<void> {
    await this.prisma.player.deleteMany();
  }

  // ============================================================
  // INVITE SYSTEM
  // ============================================================

  /**
   * Find player by invite code
   */
  async findByInviteCode(inviteCode: string): Promise<Player | null> {
    const prismaPlayer = await this.prisma.player.findUnique({
      where: { inviteCode },
    });

    return prismaPlayer ? toDomain(prismaPlayer) : null;
  }

  /**
   * Get player with invite info
   */
  async findByIdWithInvite(id: string): Promise<PlayerWithInvite | null> {
    const prismaPlayer = await this.prisma.player.findUnique({
      where: { id },
    });

    return prismaPlayer ? toDomainWithInvite(prismaPlayer) : null;
  }

  /**
   * Get player's invite code
   */
  async getInviteCode(playerId: string): Promise<string | null> {
    const player = await this.prisma.player.findUnique({
      where: { id: playerId },
      select: { inviteCode: true },
    });

    return player?.inviteCode || null;
  }

  /**
   * Get players invited by a specific player
   */
  async getInvitedPlayers(playerId: string): Promise<PlayerWithInvite[]> {
    const players = await this.prisma.player.findMany({
      where: { invitedById: playerId },
      orderBy: { createdAt: 'desc' },
    });

    return players.map(toDomainWithInvite);
  }

  /**
   * Count players invited by a specific player
   */
  async countInvitedPlayers(playerId: string): Promise<number> {
    return this.prisma.player.count({
      where: { invitedById: playerId },
    });
  }

  /**
   * Count activated players (selected class) invited by a specific player
   */
  async countActivatedInvites(playerId: string): Promise<number> {
    return this.prisma.player.count({
      where: {
        invitedById: playerId,
        playerClass: { not: null },
      },
    });
  }

  /**
   * Get invite statistics for a player
   */
  async getInviteStats(playerId: string): Promise<{
    totalInvited: number;
    activated: number;
    reachedL1: number;
    gotWL: number;
  }> {
    const invited = await this.prisma.player.findMany({
      where: { invitedById: playerId },
      select: {
        playerClass: true,
        currentLocation: true,
        wlGranted: true,
      },
    });

    return {
      totalInvited: invited.length,
      activated: invited.filter(p => p.playerClass !== null).length,
      reachedL1: invited.filter(p => p.currentLocation >= 1 || p.wlGranted).length,
      gotWL: invited.filter(p => p.wlGranted).length,
    };
  }

  /**
   * Get global invite metrics
   */
  async getInviteMetrics(): Promise<{
    playersWithInviter: number;
    totalInvitesSent: number;
    inviteActivationRate: number;
  }> {
    const playersWithInviter = await this.prisma.player.count({
      where: { invitedById: { not: null } },
    });

    const activatedWithInviter = await this.prisma.player.count({
      where: {
        invitedById: { not: null },
        playerClass: { not: null },
      },
    });

    // Count how many players have invited at least one person
    const inviters = await this.prisma.player.groupBy({
      by: ['invitedById'],
      where: { invitedById: { not: null } },
      _count: true,
    });

    const totalInvitesSent = playersWithInviter;
    const inviteActivationRate = playersWithInviter > 0
      ? Math.round((activatedWithInviter / playersWithInviter) * 100)
      : 0;

    return {
      playersWithInviter,
      totalInvitesSent,
      inviteActivationRate,
    };
  }

  /**
   * Get top inviters
   */
  async getTopInviters(limit: number = 10): Promise<{
    playerId: string;
    walletAddress: string;
    inviteCount: number;
    activatedCount: number;
  }[]> {
    // Get all players who have invited someone
    const inviterStats = await this.prisma.player.groupBy({
      by: ['invitedById'],
      where: { invitedById: { not: null } },
      _count: { id: true },
    });

    if (inviterStats.length === 0) return [];

    // Get inviter details
    const inviterIds = inviterStats
      .filter(s => s.invitedById !== null)
      .map(s => s.invitedById as string);

    const inviters = await this.prisma.player.findMany({
      where: { id: { in: inviterIds } },
      select: { id: true, walletAddress: true },
    });

    // Get activated counts
    const activatedStats = await this.prisma.player.groupBy({
      by: ['invitedById'],
      where: {
        invitedById: { not: null },
        playerClass: { not: null },
      },
      _count: { id: true },
    });

    const activatedMap = new Map(
      activatedStats
        .filter(s => s.invitedById !== null)
        .map(s => [s.invitedById as string, s._count.id])
    );

    // Combine data
    const result = inviterStats
      .filter(s => s.invitedById !== null)
      .map(s => {
        const inviter = inviters.find(i => i.id === s.invitedById);
        return {
          playerId: s.invitedById as string,
          walletAddress: inviter?.walletAddress || 'unknown',
          inviteCount: s._count.id,
          activatedCount: activatedMap.get(s.invitedById as string) || 0,
        };
      })
      .sort((a, b) => b.inviteCount - a.inviteCount)
      .slice(0, limit);

    return result;
  }
}
