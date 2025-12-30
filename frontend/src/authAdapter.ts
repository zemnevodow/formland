import { createAuthenticationAdapter } from '@rainbow-me/rainbowkit';
import { createSiweMessage } from 'viem/siwe';

const API_URL = import.meta.env.VITE_API_URL || '';

export interface AuthState {
  token: string | null;
  playerId: string | null;
  walletAddress: string | null;
  player: any | null;
}

// Store auth state
let authState: AuthState = {
  token: null,
  playerId: null,
  walletAddress: null,
  player: null,
};

// Load from localStorage on init
const savedToken = localStorage.getItem('formland_token');
const savedPlayerId = localStorage.getItem('formland_playerId');
const savedWallet = localStorage.getItem('formland_wallet');

if (savedToken && savedPlayerId && savedWallet) {
  authState = {
    token: savedToken,
    playerId: savedPlayerId,
    walletAddress: savedWallet,
    player: null,
  };
}

export function getAuthState(): AuthState {
  return { ...authState };
}

export function getAuthToken(): string | null {
  return authState.token;
}

export function setAuthState(state: Partial<AuthState>): void {
  authState = { ...authState, ...state };
}

export function clearAuth(): void {
  authState = {
    token: null,
    playerId: null,
    walletAddress: null,
    player: null,
  };
  localStorage.removeItem('formland_token');
  localStorage.removeItem('formland_playerId');
  localStorage.removeItem('formland_wallet');
}

// Store invite code for registration
let pendingInviteCode: string | null = null;

export function setInviteCode(code: string | null): void {
  pendingInviteCode = code;
}

export function getInviteCode(): string | null {
  return pendingInviteCode;
}

// Store current address for nonce fetching
let currentAddress: string | null = null;

export const authenticationAdapter = createAuthenticationAdapter({
  getNonce: async () => {
    // Get nonce from our backend
    if (!currentAddress) {
      throw new Error('Address not set');
    }
    const response = await fetch(`${API_URL}/api/auth/nonce?address=${currentAddress}`);
    if (!response.ok) {
      throw new Error('Failed to get nonce');
    }
    const data = await response.json();
    return data.nonce;
  },

  createMessage: ({ nonce, address, chainId }: { nonce: string; address: string; chainId: number }) => {
    // Store address for nonce fetching
    currentAddress = address;
    
    // Create SIWE message using viem
    return createSiweMessage({
      domain: window.location.host,
      address: address as `0x${string}`,
      statement: 'Sign in to FORMLAND',
      uri: window.location.origin,
      version: '1',
      chainId,
      nonce,
    });
  },

  verify: async ({ message, signature }: { message: string; signature: string }) => {
    try {
      // Extract address from message
      const addressMatch = message.match(/0x[a-fA-F0-9]{40}/);
      if (!addressMatch) {
        console.error('Could not extract address from message');
        return false;
      }
      const address = addressMatch[0];

      // Verify with our backend
      const response = await fetch(`${API_URL}/api/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          signature,
          address,
          inviteCode: pendingInviteCode || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Verification failed:', error);
        return false;
      }

      const data = await response.json();
      
      // Store auth state
      authState = {
        token: data.token,
        playerId: data.player.id,
        walletAddress: address.toLowerCase(),
        player: data.player,
      };

      // Persist to localStorage
      localStorage.setItem('formland_token', data.token);
      localStorage.setItem('formland_playerId', data.player.id);
      localStorage.setItem('formland_wallet', address.toLowerCase());

      // Clear pending invite code
      pendingInviteCode = null;

      return true;
    } catch (error) {
      console.error('Verification error:', error);
      return false;
    }
  },

  signOut: async () => {
    clearAuth();
  },
});

// Check if we have a valid session
export async function checkSession(): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;

  try {
    const response = await fetch(`${API_URL}/api/auth/session`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    
    if (!response.ok) {
      clearAuth();
      return false;
    }

    const data = await response.json();
    authState.player = data.player;
    return true;
  } catch {
    clearAuth();
    return false;
  }
}
