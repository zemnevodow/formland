import { prisma } from '../repositories';
import { MacroState, ClassType, Prisma } from '@prisma/client';

export interface SnapshotData {
  totalPlayers: number;
  newPlayersDay: number;
  newPlayersWeek: number;
  newPlayersMonth: number;
  dau: number;
  wau: number;
  mau: number;
  playersL0: number;
  playersL1: number;
  playersL2: number;
  playersL3: number;
  playersL4: number;
  playersL5: number;
  playersWL: number;
  playersFisher: number;
  playersBrewer: number;
  playersMiner: number;
  playersNoClass: number;
  retentionD1: number | null;
  retentionD7: number | null;
  retentionD30: number | null;
  totalInvites: number;
  activatedInvites: number;
}

export class AnalyticsRepository {
  /**
   * Log player activity
   */
  async logActivity(playerId: string, action: string, metadata?: Record<string, any>) {
    // Also update lastActiveAt on player
    await prisma.$transaction([
      prisma.playerActivity.create({
        data: {
          playerId,
          action,
          metadata: metadata || Prisma.JsonNull,
        },
      }),
      prisma.player.update({
        where: { id: playerId },
        data: { lastActiveAt: new Date() },
      }),
    ]);
  }

  /**
   * Get player activities
   */
  async getPlayerActivities(playerId: string, limit: number = 50) {
    return prisma.playerActivity.findMany({
      where: { playerId },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }

  /**
   * Get total player count
   */
  async getTotalPlayers(): Promise<number> {
    return prisma.player.count({
      where: {
        walletAddress: { not: { startsWith: 'promo_' } },
      },
    });
  }

  /**
   * Get new players count for a period
   */
  async getNewPlayers(since: Date): Promise<number> {
    return prisma.player.count({
      where: {
        createdAt: { gte: since },
        walletAddress: { not: { startsWith: 'promo_' } },
      },
    });
  }

  /**
   * Get Daily Active Users
   */
  async getDAU(date: Date = new Date()): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const result = await prisma.playerActivity.groupBy({
      by: ['playerId'],
      where: {
        timestamp: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    return result.length;
  }

  /**
   * Get Weekly Active Users
   */
  async getWAU(date: Date = new Date()): Promise<number> {
    const startOfWeek = new Date(date);
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    startOfWeek.setHours(0, 0, 0, 0);

    const result = await prisma.playerActivity.groupBy({
      by: ['playerId'],
      where: {
        timestamp: {
          gte: startOfWeek,
          lte: date,
        },
      },
    });

    return result.length;
  }

  /**
   * Get Monthly Active Users
   */
  async getMAU(date: Date = new Date()): Promise<number> {
    const startOfMonth = new Date(date);
    startOfMonth.setDate(startOfMonth.getDate() - 30);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await prisma.playerActivity.groupBy({
      by: ['playerId'],
      where: {
        timestamp: {
          gte: startOfMonth,
          lte: date,
        },
      },
    });

    return result.length;
  }

  /**
   * Get players by location
   */
  async getPlayersByLocation(): Promise<Record<string, number>> {
    const counts = await prisma.player.groupBy({
      by: ['currentLocation'],
      where: {
        walletAddress: { not: { startsWith: 'promo_' } },
      },
      _count: true,
    });

    const result: Record<string, number> = {
      L0: 0, L1: 0, L2: 0, L3: 0, L4: 0, L5: 0,
    };

    counts.forEach((c) => {
      result[`L${c.currentLocation}`] = c._count;
    });

    return result;
  }

  /**
   * Get players with WL
   */
  async getPlayersWithWL(): Promise<number> {
    return prisma.player.count({
      where: {
        wlGranted: true,
        walletAddress: { not: { startsWith: 'promo_' } },
      },
    });
  }

  /**
   * Get players by class
   */
  async getPlayersByClass(): Promise<Record<string, number>> {
    const counts = await prisma.player.groupBy({
      by: ['playerClass'],
      where: {
        walletAddress: { not: { startsWith: 'promo_' } },
      },
      _count: true,
    });

    const result: Record<string, number> = {
      FISHER: 0, BREWER: 0, MINER: 0, NO_CLASS: 0,
    };

    counts.forEach((c) => {
      if (c.playerClass) {
        result[c.playerClass] = c._count;
      } else {
        result.NO_CLASS = c._count;
      }
    });

    return result;
  }

  /**
   * Calculate retention for a specific day
   * @param daysAgo - how many days ago the cohort registered
   * @param checkDay - which day to check retention for (1, 7, 30)
   */
  async calculateRetention(daysAgo: number, checkDay: number): Promise<number | null> {
    const registrationDate = new Date();
    registrationDate.setDate(registrationDate.getDate() - daysAgo);
    registrationDate.setHours(0, 0, 0, 0);

    const registrationEndDate = new Date(registrationDate);
    registrationEndDate.setHours(23, 59, 59, 999);

    // Get players who registered on that day
    const cohortPlayers = await prisma.player.findMany({
      where: {
        createdAt: {
          gte: registrationDate,
          lte: registrationEndDate,
        },
        walletAddress: { not: { startsWith: 'promo_' } },
      },
      select: { id: true },
    });

    if (cohortPlayers.length === 0) return null;

    // Check date for activity
    const checkDate = new Date(registrationDate);
    checkDate.setDate(checkDate.getDate() + checkDay);
    const checkEndDate = new Date(checkDate);
    checkEndDate.setHours(23, 59, 59, 999);

    // If check date is in the future, return null
    if (checkDate > new Date()) return null;

    const playerIds = cohortPlayers.map((p) => p.id);

    // Count how many of these players were active on checkDay
    const activeCount = await prisma.playerActivity.groupBy({
      by: ['playerId'],
      where: {
        playerId: { in: playerIds },
        timestamp: {
          gte: checkDate,
          lte: checkEndDate,
        },
      },
    });

    return (activeCount.length / cohortPlayers.length) * 100;
  }

  /**
   * Get invite stats
   */
  async getInviteStats(): Promise<{ total: number; activated: number }> {
    const invitedPlayers = await prisma.player.count({
      where: {
        invitedById: { not: null },
        walletAddress: { not: { startsWith: 'promo_' } },
      },
    });

    const activatedPlayers = await prisma.player.count({
      where: {
        invitedById: { not: null },
        macroState: { not: MacroState.INIT },
        walletAddress: { not: { startsWith: 'promo_' } },
      },
    });

    return {
      total: invitedPlayers,
      activated: activatedPlayers,
    };
  }

  /**
   * Save analytics snapshot
   */
  async saveSnapshot(data: SnapshotData) {
    return prisma.analyticsSnapshot.create({
      data,
    });
  }

  /**
   * Get latest snapshot
   */
  async getLatestSnapshot() {
    return prisma.analyticsSnapshot.findFirst({
      orderBy: { timestamp: 'desc' },
    });
  }

  /**
   * Get snapshots for a period
   */
  async getSnapshots(days: number = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    return prisma.analyticsSnapshot.findMany({
      where: {
        timestamp: { gte: since },
      },
      orderBy: { timestamp: 'asc' },
    });
  }

  /**
   * Get all players for export
   */
  async getAllPlayersForExport() {
    return prisma.player.findMany({
      where: {
        walletAddress: { not: { startsWith: 'promo_' } },
      },
      select: {
        id: true,
        walletAddress: true,
        macroState: true,
        currentLocation: true,
        playerClass: true,
        wlGranted: true,
        isBanned: true,
        inviteCode: true,
        invitedById: true,
        createdAt: true,
        lastActiveAt: true,
        _count: {
          select: {
            invitedPlayers: true,
            nfts: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get daily new players for chart
   */
  async getDailyNewPlayers(days: number = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const players = await prisma.player.findMany({
      where: {
        createdAt: { gte: since },
        walletAddress: { not: { startsWith: 'promo_' } },
      },
      select: {
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    // Group by day
    const dailyCounts: Record<string, number> = {};
    players.forEach((p) => {
      const day = p.createdAt.toISOString().split('T')[0];
      dailyCounts[day] = (dailyCounts[day] || 0) + 1;
    });

    // Fill in missing days
    const result: { date: string; count: number }[] = [];
    const current = new Date(since);
    const today = new Date();
    
    while (current <= today) {
      const day = current.toISOString().split('T')[0];
      result.push({
        date: day,
        count: dailyCounts[day] || 0,
      });
      current.setDate(current.getDate() + 1);
    }

    return result;
  }

  /**
   * Get daily active users for chart
   */
  async getDailyDAU(days: number = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const activities = await prisma.playerActivity.findMany({
      where: {
        timestamp: { gte: since },
      },
      select: {
        playerId: true,
        timestamp: true,
      },
    });

    // Group by day and count unique players
    const dailyPlayers: Record<string, Set<string>> = {};
    activities.forEach((a) => {
      const day = a.timestamp.toISOString().split('T')[0];
      if (!dailyPlayers[day]) {
        dailyPlayers[day] = new Set();
      }
      dailyPlayers[day].add(a.playerId);
    });

    // Fill in missing days
    const result: { date: string; count: number }[] = [];
    const current = new Date(since);
    const today = new Date();
    
    while (current <= today) {
      const day = current.toISOString().split('T')[0];
      result.push({
        date: day,
        count: dailyPlayers[day]?.size || 0,
      });
      current.setDate(current.getDate() + 1);
    }

    return result;
  }
}

export const analyticsRepository = new AnalyticsRepository();
