import { prisma } from '../repositories';
import { MacroState, LocationPhase, ClassType, Prisma } from '@prisma/client';

// Types
export interface PlayerFilters {
  search?: string;
  location?: number;
  class?: ClassType;
  macroState?: MacroState;
  isBanned?: boolean;
  hasWL?: boolean;
  sortBy?: 'createdAt' | 'lastActiveAt' | 'currentLocation';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PlayerListResult {
  players: PlayerWithStats[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PlayerWithStats {
  id: string;
  walletAddress: string;
  macroState: MacroState;
  currentLocation: number;
  locationPhase: LocationPhase;
  playerClass: ClassType | null;
  taskHousesCompleted: number;
  legendaryMinted: boolean;
  wlGranted: boolean;
  inviteCode: string | null;
  invitedById: string | null;
  isBanned: boolean;
  bannedAt: Date | null;
  bannedReason: string | null;
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    invitedPlayers: number;
    nfts: number;
  };
}

export interface InviteCodeStats {
  code: string;
  ownerId: string;
  ownerAddress: string;
  totalInvited: number;
  activated: number;
  reachedL1: number;
  gotWL: number;
  createdAt: Date;
}

// Admin Repository
export class AdminRepository {
  /**
   * Get paginated list of players with filters
   */
  async getPlayers(filters: PlayerFilters): Promise<PlayerListResult> {
    const {
      search,
      location,
      class: playerClass,
      macroState,
      isBanned,
      hasWL,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = filters;

    // Build where clause
    const where: Prisma.PlayerWhereInput = {};

    if (search) {
      where.OR = [
        { walletAddress: { contains: search.toLowerCase(), mode: 'insensitive' } },
        { id: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (location !== undefined) {
      where.currentLocation = location;
    }

    if (playerClass) {
      where.playerClass = playerClass;
    }

    if (macroState) {
      where.macroState = macroState;
    }

    if (isBanned !== undefined) {
      where.isBanned = isBanned;
    }

    if (hasWL !== undefined) {
      where.wlGranted = hasWL;
    }

    // Get total count
    const total = await prisma.player.count({ where });

    // Get players
    const players = await prisma.player.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: {
          select: {
            invitedPlayers: true,
            nfts: true,
          },
        },
      },
    });

    return {
      players: players as PlayerWithStats[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get player by ID with full details
   */
  async getPlayerById(id: string) {
    return prisma.player.findUnique({
      where: { id },
      include: {
        resources: true,
        nfts: true,
        taskHouseStates: {
          include: {
            taskHouse: true,
          },
        },
        invitedBy: {
          select: {
            id: true,
            walletAddress: true,
            inviteCode: true,
          },
        },
        invitedPlayers: {
          select: {
            id: true,
            walletAddress: true,
            macroState: true,
            currentLocation: true,
            wlGranted: true,
            createdAt: true,
          },
        },
        activities: {
          orderBy: { timestamp: 'desc' },
          take: 50,
        },
        _count: {
          select: {
            invitedPlayers: true,
            nfts: true,
          },
        },
      },
    });
  }

  /**
   * Update player data
   */
  async updatePlayer(
    id: string,
    data: {
      currentLocation?: number;
      locationPhase?: LocationPhase;
      macroState?: MacroState;
      playerClass?: ClassType;
      taskHousesCompleted?: number;
      legendaryMinted?: boolean;
    }
  ) {
    return prisma.player.update({
      where: { id },
      data,
    });
  }

  /**
   * Update player resources
   */
  async updatePlayerResources(
    playerId: string,
    resources: { resourceType: string; amount: number }[]
  ) {
    const operations = resources.map((r) =>
      prisma.playerResource.upsert({
        where: {
          playerId_resourceType: {
            playerId,
            resourceType: r.resourceType,
          },
        },
        update: { amount: r.amount },
        create: {
          playerId,
          resourceType: r.resourceType,
          amount: r.amount,
        },
      })
    );

    return prisma.$transaction(operations);
  }

  /**
   * Grant or revoke whitelist
   */
  async setWhitelist(playerId: string, granted: boolean) {
    return prisma.player.update({
      where: { id: playerId },
      data: {
        wlGranted: granted,
        macroState: granted ? MacroState.WL_GRANTED : MacroState.ACTIVE_LOCATION,
      },
    });
  }

  /**
   * Ban or unban player
   */
  async setBanned(playerId: string, banned: boolean, reason?: string) {
    return prisma.player.update({
      where: { id: playerId },
      data: {
        isBanned: banned,
        bannedAt: banned ? new Date() : null,
        bannedReason: banned ? reason || null : null,
      },
    });
  }

  /**
   * Get all invite codes with stats
   */
  async getAllInviteCodes(): Promise<InviteCodeStats[]> {
    const players = await prisma.player.findMany({
      where: {
        inviteCode: { not: null },
      },
      select: {
        id: true,
        walletAddress: true,
        inviteCode: true,
        createdAt: true,
        invitedPlayers: {
          select: {
            macroState: true,
            currentLocation: true,
            wlGranted: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return players.map((p) => ({
      code: p.inviteCode!,
      ownerId: p.id,
      ownerAddress: p.walletAddress,
      totalInvited: p.invitedPlayers.length,
      activated: p.invitedPlayers.filter(
        (inv) => inv.macroState !== MacroState.INIT
      ).length,
      reachedL1: p.invitedPlayers.filter((inv) => inv.currentLocation >= 1).length,
      gotWL: p.invitedPlayers.filter((inv) => inv.wlGranted).length,
      createdAt: p.createdAt,
    }));
  }

  /**
   * Get invite code stats by code
   */
  async getInviteCodeStats(code: string): Promise<InviteCodeStats | null> {
    const player = await prisma.player.findUnique({
      where: { inviteCode: code },
      select: {
        id: true,
        walletAddress: true,
        inviteCode: true,
        createdAt: true,
        invitedPlayers: {
          select: {
            id: true,
            walletAddress: true,
            macroState: true,
            currentLocation: true,
            wlGranted: true,
            createdAt: true,
          },
        },
      },
    });

    if (!player || !player.inviteCode) return null;

    return {
      code: player.inviteCode,
      ownerId: player.id,
      ownerAddress: player.walletAddress,
      totalInvited: player.invitedPlayers.length,
      activated: player.invitedPlayers.filter(
        (inv) => inv.macroState !== MacroState.INIT
      ).length,
      reachedL1: player.invitedPlayers.filter((inv) => inv.currentLocation >= 1)
        .length,
      gotWL: player.invitedPlayers.filter((inv) => inv.wlGranted).length,
      createdAt: player.createdAt,
    };
  }

  /**
   * Create a promo invite code (not tied to a player)
   * For now, we'll create a dummy player record
   */
  async createPromoCode(code: string): Promise<string> {
    // Check if code already exists
    const existing = await prisma.player.findUnique({
      where: { inviteCode: code },
    });

    if (existing) {
      throw new Error('Invite code already exists');
    }

    // Create a promo player with the code
    const promoPlayer = await prisma.player.create({
      data: {
        id: `promo_${code}_${Date.now()}`,
        walletAddress: `promo_${code.toLowerCase()}`,
        inviteCode: code,
        macroState: MacroState.INIT,
      },
    });

    return promoPlayer.inviteCode!;
  }

  /**
   * Deactivate an invite code (remove it from player)
   */
  async deactivateInviteCode(code: string): Promise<boolean> {
    const player = await prisma.player.findUnique({
      where: { inviteCode: code },
    });

    if (!player) return false;

    await prisma.player.update({
      where: { id: player.id },
      data: { inviteCode: null },
    });

    return true;
  }

  /**
   * Get admin by wallet address
   */
  async getAdminByWallet(walletAddress: string) {
    return prisma.admin.findUnique({
      where: { walletAddress: walletAddress.toLowerCase() },
    });
  }

  /**
   * Get top referrers
   */
  async getTopReferrers(limit: number = 10) {
    const players = await prisma.player.findMany({
      where: {
        inviteCode: { not: null },
        invitedPlayers: { some: {} },
      },
      select: {
        id: true,
        walletAddress: true,
        inviteCode: true,
        _count: {
          select: {
            invitedPlayers: true,
          },
        },
        invitedPlayers: {
          select: {
            wlGranted: true,
            currentLocation: true,
            macroState: true,
          },
        },
      },
      orderBy: {
        invitedPlayers: {
          _count: 'desc',
        },
      },
      take: limit,
    });

    return players.map((p) => ({
      id: p.id,
      walletAddress: p.walletAddress,
      inviteCode: p.inviteCode,
      totalInvited: p._count.invitedPlayers,
      activated: p.invitedPlayers.filter(
        (inv) => inv.macroState !== MacroState.INIT
      ).length,
      gotWL: p.invitedPlayers.filter((inv) => inv.wlGranted).length,
    }));
  }
}

export const adminRepository = new AdminRepository();
