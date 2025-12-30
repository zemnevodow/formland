import { getAuthToken } from './authAdapter';

const API_URL = import.meta.env.VITE_API_URL || '';

export interface Player {
  id: string;
  walletAddress: string;
  class: string | null;
  currentLocation: number;
  state: string;
  phase: string;
  wlGranted: boolean;
  activated: boolean;
  inviteCode: string;
  createdAt: string;
}

export interface Progress {
  playerId: string;
  class: string | null;
  currentLocation: number;
  state: string;
  phase: string;
  taskHousesCompleted: number;
  totalLegendaryNFTs: number;
  wlGranted: boolean;
}

export interface TaskHouse {
  taskHouse: {
    id: string;
    locationIndex: number;
    name: string;
    taskType: string;
    resourceCost: number;
  };
  playerState: {
    resourcesSubmitted: boolean;
    proofSubmitted: boolean;
    taskConfirmed: boolean;
    proof: string | null;
  };
}

export interface Resource {
  resourceType: string;
  amount: number;
}

export interface InviteStats {
  inviteCode: string;
  totalInvited: number;
  activated: number;
  reachedL1: number;
  gotWL: number;
}

export interface Notification {
  notification: {
    id: string;
    title: string;
    message: string;
    type: string;
  };
  read: boolean;
}

async function api<T>(method: string, path: string, body?: any): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const opts: RequestInit = {
    method,
    headers,
  };
  
  if (body) {
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(`${API_URL}/api${path}`, opts);
  const data = await res.json();
  
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  
  return data;
}

// Player APIs
export const getPlayer = (playerId: string) => 
  api<{ player: Player }>('GET', `/players/${playerId}`);

export const getProgress = (playerId: string) => 
  api<{ progress: Progress }>('GET', `/players/${playerId}/progress`);

export const selectClass = (playerId: string, playerClass: string) => 
  api<{ success: boolean; progress: Progress }>('POST', `/players/${playerId}/class`, { class: playerClass });

// Resource APIs
export const getResources = (playerId: string) => 
  api<{ resources: Resource[] }>('GET', `/players/${playerId}/resources`);

export const gatherResources = (playerId: string, amount: number = 25) => 
  api<{ success: boolean; resourceType: string; newAmount: number }>('POST', `/players/${playerId}/gather`, { amount });

// Legendary APIs
export const startLegendary = (playerId: string) => 
  api<{ success: boolean; itemName: string }>('POST', `/players/${playerId}/legendary/start`);

export const mintLegendary = (playerId: string, txHash: string) => 
  api<{ success: boolean; nft: any }>('POST', `/players/${playerId}/legendary/mint`, { txHash });

// Task House APIs
export const getTaskHouses = (playerId: string) => 
  api<{ taskHouses: TaskHouse[] }>('GET', `/players/${playerId}/taskhouses`);

export const submitToTaskHouse = (playerId: string, taskHouseId: string) => 
  api<{ success: boolean }>('POST', `/players/${playerId}/taskhouses/${taskHouseId}/submit`);

export const submitProof = (playerId: string, taskHouseId: string, proof: string) => 
  api<{ success: boolean }>('POST', `/players/${playerId}/taskhouses/${taskHouseId}/proof`, { proof });

export const confirmTask = (playerId: string, taskHouseId: string) => 
  api<{ success: boolean }>('POST', `/players/${playerId}/taskhouses/${taskHouseId}/confirm`);

// Teleport APIs
export const requestTeleport = (playerId: string) => 
  api<{ success: boolean }>('POST', `/players/${playerId}/teleport/request`);

export const executeTeleport = (playerId: string) => 
  api<{ success: boolean; progress: Progress }>('POST', `/players/${playerId}/teleport/execute`);

// WL APIs
export const checkWL = (playerId: string) => 
  api<{ wlGranted: boolean; legendaryCount: number }>('GET', `/players/${playerId}/wl`);

// Invite APIs
export const getInviteStats = (playerId: string) => 
  api<InviteStats>('GET', `/players/${playerId}/invite`);

export const getInvitedPlayers = (playerId: string) => 
  api<{ invited: Player[]; count: number }>('GET', `/players/${playerId}/invited`);

// Notification APIs
export const getNotifications = (playerId: string) => 
  api<{ notifications: Notification[]; count: number }>('GET', `/players/${playerId}/notifications`);

export const markNotificationRead = (playerId: string, notificationId: string) => 
  api<{ success: boolean }>('POST', `/players/${playerId}/notifications/${notificationId}/read`);
