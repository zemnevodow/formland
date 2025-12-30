import { useState, useCallback } from 'react';
import { useAccount } from 'wagmi';

const API_URL = import.meta.env.VITE_API_URL || '';

export interface PlayerFilters {
  search?: string;
  location?: number;
  class?: string;
  macroState?: string;
  isBanned?: boolean;
  hasWL?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface Player {
  id: string;
  walletAddress: string;
  macroState: string;
  currentLocation: number;
  locationPhase: string;
  playerClass: string | null;
  taskHousesCompleted: number;
  legendaryMinted: boolean;
  wlGranted: boolean;
  inviteCode: string | null;
  invitedById: string | null;
  isBanned: boolean;
  bannedAt: string | null;
  bannedReason: string | null;
  lastActiveAt: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invitedPlayers: number;
    nfts: number;
  };
}

export interface PlayersResponse {
  players: Player[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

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

export interface InviteCode {
  code: string;
  ownerId: string;
  ownerAddress: string;
  totalInvited: number;
  activated: number;
  reachedL1: number;
  gotWL: number;
  createdAt: string;
}

async function apiCall<T>(endpoint: string, walletAddress: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Wallet-Address': walletAddress,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export function useAdminApi() {
  const { address } = useAccount();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const walletAddress = address || '';

  const getOverview = useCallback(async (): Promise<OverviewStats> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<OverviewStats>('/api/admin/stats/overview', walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const getHistory = useCallback(async (days: number = 30): Promise<HistoryData> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<HistoryData>(`/api/admin/stats/history?days=${days}`, walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const getPlayers = useCallback(async (filters: PlayerFilters = {}): Promise<PlayersResponse> => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== '') {
          params.append(key, String(value));
        }
      });
      return await apiCall<PlayersResponse>(`/api/admin/players?${params.toString()}`, walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const getPlayer = useCallback(async (id: string): Promise<Player> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<Player>(`/api/admin/players/${id}`, walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const updatePlayer = useCallback(async (id: string, data: any): Promise<Player> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<Player>(`/api/admin/players/${id}`, walletAddress, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const grantWhitelist = useCallback(async (id: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await apiCall(`/api/admin/players/${id}/whitelist`, walletAddress, { method: 'POST' });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const revokeWhitelist = useCallback(async (id: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await apiCall(`/api/admin/players/${id}/whitelist`, walletAddress, { method: 'DELETE' });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const banPlayer = useCallback(async (id: string, reason?: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await apiCall(`/api/admin/players/${id}/ban`, walletAddress, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const unbanPlayer = useCallback(async (id: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await apiCall(`/api/admin/players/${id}/ban`, walletAddress, { method: 'DELETE' });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const getInvites = useCallback(async (): Promise<InviteCode[]> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<InviteCode[]>('/api/admin/invites', walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const createPromoCode = useCallback(async (code: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      await apiCall('/api/admin/invites', walletAddress, {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const getTopReferrers = useCallback(async (limit: number = 10): Promise<any[]> => {
    try {
      setLoading(true);
      setError(null);
      return await apiCall<any[]>(`/api/admin/stats/referrals?limit=${limit}`, walletAddress);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  const exportCSV = useCallback(async (type: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_URL}/api/admin/stats/export?type=${type}`, {
        headers: { 'X-Wallet-Address': walletAddress },
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_export_${Date.now()}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  return {
    loading,
    error,
    getOverview,
    getHistory,
    getPlayers,
    getPlayer,
    updatePlayer,
    grantWhitelist,
    revokeWhitelist,
    banPlayer,
    unbanPlayer,
    getInvites,
    createPromoCode,
    getTopReferrers,
    exportCSV,
  };
}
