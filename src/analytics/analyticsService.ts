import { analyticsRepository, SnapshotData } from './analyticsRepository';
import { Parser } from 'json2csv';

export interface OverviewStats {
  totalPlayers: number;
  newToday: number;
  newThisWeek: number;
  newThisMonth: number;
  dau: number;
  wau: number;
  mau: number;
  playersWithWL: number;
  playersByLocation: Record<string, number>;
  playersByClass: Record<string, number>;
  retention: {
    d1: number | null;
    d7: number | null;
    d30: number | null;
  };
  invites: {
    total: number;
    activated: number;
  };
  growthRate: {
    daily: number;
    weekly: number;
  };
}

export interface HistoryData {
  snapshots: any[];
  dailyNewPlayers: { date: string; count: number }[];
  dailyDAU: { date: string; count: number }[];
}

export interface RetentionStats {
  d1: { date: string; retention: number | null }[];
  d7: { date: string; retention: number | null }[];
  d30: { date: string; retention: number | null }[];
  averages: {
    d1: number | null;
    d7: number | null;
    d30: number | null;
  };
}

export class AnalyticsService {
  /**
   * Log player activity
   */
  async logActivity(playerId: string, action: string, metadata?: Record<string, any>) {
    try {
      await analyticsRepository.logActivity(playerId, action, metadata);
    } catch (error) {
      console.error('[Analytics] Failed to log activity:', error);
      // Don't throw - activity logging should not break main flow
    }
  }

  /**
   * Get current overview stats
   */
  async getOverview(): Promise<OverviewStats> {
    const now = new Date();
    const dayAgo = new Date(now);
    dayAgo.setDate(dayAgo.getDate() - 1);
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthAgo = new Date(now);
    monthAgo.setDate(monthAgo.getDate() - 30);

    const [
      totalPlayers,
      newToday,
      newThisWeek,
      newThisMonth,
      dau,
      wau,
      mau,
      playersWithWL,
      playersByLocation,
      playersByClass,
      invites,
      retentionD1,
      retentionD7,
      retentionD30,
      yesterdayPlayers,
      lastWeekPlayers,
    ] = await Promise.all([
      analyticsRepository.getTotalPlayers(),
      analyticsRepository.getNewPlayers(dayAgo),
      analyticsRepository.getNewPlayers(weekAgo),
      analyticsRepository.getNewPlayers(monthAgo),
      analyticsRepository.getDAU(),
      analyticsRepository.getWAU(),
      analyticsRepository.getMAU(),
      analyticsRepository.getPlayersWithWL(),
      analyticsRepository.getPlayersByLocation(),
      analyticsRepository.getPlayersByClass(),
      analyticsRepository.getInviteStats(),
      analyticsRepository.calculateRetention(1, 1),
      analyticsRepository.calculateRetention(7, 7),
      analyticsRepository.calculateRetention(30, 30),
      analyticsRepository.getNewPlayers(new Date(dayAgo.getTime() - 24 * 60 * 60 * 1000)),
      analyticsRepository.getNewPlayers(new Date(weekAgo.getTime() - 7 * 24 * 60 * 60 * 1000)),
    ]);

    // Calculate growth rates
    const dailyGrowth = yesterdayPlayers > 0 
      ? ((newToday - yesterdayPlayers) / yesterdayPlayers) * 100 
      : newToday > 0 ? 100 : 0;
    
    const weeklyGrowth = lastWeekPlayers > 0 
      ? ((newThisWeek - lastWeekPlayers) / lastWeekPlayers) * 100 
      : newThisWeek > 0 ? 100 : 0;

    return {
      totalPlayers,
      newToday,
      newThisWeek,
      newThisMonth,
      dau,
      wau,
      mau,
      playersWithWL,
      playersByLocation,
      playersByClass,
      retention: {
        d1: retentionD1,
        d7: retentionD7,
        d30: retentionD30,
      },
      invites,
      growthRate: {
        daily: Math.round(dailyGrowth * 10) / 10,
        weekly: Math.round(weeklyGrowth * 10) / 10,
      },
    };
  }

  /**
   * Get history data for charts
   */
  async getHistory(days: number = 30): Promise<HistoryData> {
    const [snapshots, dailyNewPlayers, dailyDAU] = await Promise.all([
      analyticsRepository.getSnapshots(days),
      analyticsRepository.getDailyNewPlayers(days),
      analyticsRepository.getDailyDAU(days),
    ]);

    return {
      snapshots,
      dailyNewPlayers,
      dailyDAU,
    };
  }

  /**
   * Get detailed retention stats
   */
  async getRetentionStats(): Promise<RetentionStats> {
    // Calculate retention for the last 14 cohorts
    const d1Data: { date: string; retention: number | null }[] = [];
    const d7Data: { date: string; retention: number | null }[] = [];
    const d30Data: { date: string; retention: number | null }[] = [];

    for (let i = 2; i <= 15; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const [d1, d7, d30] = await Promise.all([
        analyticsRepository.calculateRetention(i, 1),
        i >= 8 ? analyticsRepository.calculateRetention(i, 7) : Promise.resolve(null),
        i >= 31 ? analyticsRepository.calculateRetention(i, 30) : Promise.resolve(null),
      ]);

      d1Data.push({ date: dateStr, retention: d1 });
      if (i >= 8) d7Data.push({ date: dateStr, retention: d7 });
      if (i >= 31) d30Data.push({ date: dateStr, retention: d30 });
    }

    // Calculate averages
    const validD1 = d1Data.filter((d) => d.retention !== null);
    const validD7 = d7Data.filter((d) => d.retention !== null);
    const validD30 = d30Data.filter((d) => d.retention !== null);

    const avgD1 = validD1.length > 0 
      ? validD1.reduce((sum, d) => sum + d.retention!, 0) / validD1.length 
      : null;
    const avgD7 = validD7.length > 0 
      ? validD7.reduce((sum, d) => sum + d.retention!, 0) / validD7.length 
      : null;
    const avgD30 = validD30.length > 0 
      ? validD30.reduce((sum, d) => sum + d.retention!, 0) / validD30.length 
      : null;

    return {
      d1: d1Data.reverse(),
      d7: d7Data.reverse(),
      d30: d30Data.reverse(),
      averages: {
        d1: avgD1 ? Math.round(avgD1 * 10) / 10 : null,
        d7: avgD7 ? Math.round(avgD7 * 10) / 10 : null,
        d30: avgD30 ? Math.round(avgD30 * 10) / 10 : null,
      },
    };
  }

  /**
   * Generate and save a snapshot
   */
  async generateSnapshot(): Promise<SnapshotData> {
    console.log('[Analytics] Generating snapshot...');
    
    const now = new Date();
    const dayAgo = new Date(now);
    dayAgo.setDate(dayAgo.getDate() - 1);
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthAgo = new Date(now);
    monthAgo.setDate(monthAgo.getDate() - 30);

    const [
      totalPlayers,
      newPlayersDay,
      newPlayersWeek,
      newPlayersMonth,
      dau,
      wau,
      mau,
      playersWithWL,
      playersByLocation,
      playersByClass,
      invites,
      retentionD1,
      retentionD7,
      retentionD30,
    ] = await Promise.all([
      analyticsRepository.getTotalPlayers(),
      analyticsRepository.getNewPlayers(dayAgo),
      analyticsRepository.getNewPlayers(weekAgo),
      analyticsRepository.getNewPlayers(monthAgo),
      analyticsRepository.getDAU(),
      analyticsRepository.getWAU(),
      analyticsRepository.getMAU(),
      analyticsRepository.getPlayersWithWL(),
      analyticsRepository.getPlayersByLocation(),
      analyticsRepository.getPlayersByClass(),
      analyticsRepository.getInviteStats(),
      analyticsRepository.calculateRetention(1, 1),
      analyticsRepository.calculateRetention(7, 7),
      analyticsRepository.calculateRetention(30, 30),
    ]);

    const snapshotData: SnapshotData = {
      totalPlayers,
      newPlayersDay,
      newPlayersWeek,
      newPlayersMonth,
      dau,
      wau,
      mau,
      playersL0: playersByLocation.L0 || 0,
      playersL1: playersByLocation.L1 || 0,
      playersL2: playersByLocation.L2 || 0,
      playersL3: playersByLocation.L3 || 0,
      playersL4: playersByLocation.L4 || 0,
      playersL5: playersByLocation.L5 || 0,
      playersWL: playersWithWL,
      playersFisher: playersByClass.FISHER || 0,
      playersBrewer: playersByClass.BREWER || 0,
      playersMiner: playersByClass.MINER || 0,
      playersNoClass: playersByClass.NO_CLASS || 0,
      retentionD1,
      retentionD7,
      retentionD30,
      totalInvites: invites.total,
      activatedInvites: invites.activated,
    };

    await analyticsRepository.saveSnapshot(snapshotData);
    console.log('[Analytics] Snapshot saved');

    return snapshotData;
  }

  /**
   * Export data to CSV
   */
  async exportCSV(type: string): Promise<string> {
    switch (type) {
      case 'players': {
        const players = await analyticsRepository.getAllPlayersForExport();
        const data = players.map((p) => ({
          id: p.id,
          walletAddress: p.walletAddress,
          macroState: p.macroState,
          currentLocation: p.currentLocation,
          playerClass: p.playerClass || 'NONE',
          wlGranted: p.wlGranted ? 'Yes' : 'No',
          isBanned: p.isBanned ? 'Yes' : 'No',
          inviteCode: p.inviteCode || '',
          invitedById: p.invitedById || '',
          invitedCount: p._count.invitedPlayers,
          nftCount: p._count.nfts,
          createdAt: p.createdAt.toISOString(),
          lastActiveAt: p.lastActiveAt.toISOString(),
        }));

        const parser = new Parser({
          fields: [
            'id', 'walletAddress', 'macroState', 'currentLocation', 
            'playerClass', 'wlGranted', 'isBanned', 'inviteCode',
            'invitedById', 'invitedCount', 'nftCount', 'createdAt', 'lastActiveAt'
          ],
        });
        return parser.parse(data);
      }

      case 'analytics': {
        const snapshots = await analyticsRepository.getSnapshots(90);
        const data = snapshots.map((s) => ({
          timestamp: s.timestamp.toISOString(),
          totalPlayers: s.totalPlayers,
          newPlayersDay: s.newPlayersDay,
          dau: s.dau,
          wau: s.wau,
          mau: s.mau,
          playersL0: s.playersL0,
          playersL1: s.playersL1,
          playersL2: s.playersL2,
          playersL3: s.playersL3,
          playersL4: s.playersL4,
          playersL5: s.playersL5,
          playersWL: s.playersWL,
          retentionD1: s.retentionD1,
          retentionD7: s.retentionD7,
          retentionD30: s.retentionD30,
        }));

        const parser = new Parser({
          fields: [
            'timestamp', 'totalPlayers', 'newPlayersDay', 'dau', 'wau', 'mau',
            'playersL0', 'playersL1', 'playersL2', 'playersL3', 'playersL4', 'playersL5',
            'playersWL', 'retentionD1', 'retentionD7', 'retentionD30'
          ],
        });
        return parser.parse(data);
      }

      default:
        throw new Error(`Unknown export type: ${type}`);
    }
  }
}

export const analyticsService = new AnalyticsService();
