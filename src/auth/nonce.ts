import crypto from 'crypto';
import { AUTH_CONFIG } from './config';

// Generate alphanumeric nonce (SIWE-compatible)
function generateNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * In-memory nonce store
 * In production, use Redis or database
 */
interface NonceEntry {
  nonce: string;
  walletAddress: string;
  createdAt: number;
  used: boolean;
}

class NonceStore {
  private nonces: Map<string, NonceEntry> = new Map();

  /**
   * Generate a new nonce for a wallet address
   */
  generate(walletAddress: string): string {
    // Clean up expired nonces periodically
    this.cleanup();

    const nonce = generateNonce();
    const normalizedAddress = walletAddress.toLowerCase();

    this.nonces.set(nonce, {
      nonce,
      walletAddress: normalizedAddress,
      createdAt: Date.now(),
      used: false,
    });

    return nonce;
  }

  /**
   * Verify and consume a nonce
   */
  verify(nonce: string, walletAddress: string): boolean {
    const entry = this.nonces.get(nonce);
    
    if (!entry) {
      return false;
    }

    const normalizedAddress = walletAddress.toLowerCase();

    // Check if nonce matches wallet
    if (entry.walletAddress !== normalizedAddress) {
      return false;
    }

    // Check if already used
    if (entry.used) {
      return false;
    }

    // Check if expired
    if (Date.now() - entry.createdAt > AUTH_CONFIG.NONCE_EXPIRES_MS) {
      this.nonces.delete(nonce);
      return false;
    }

    // Mark as used
    entry.used = true;

    return true;
  }

  /**
   * Invalidate a nonce
   */
  invalidate(nonce: string): void {
    this.nonces.delete(nonce);
  }

  /**
   * Clean up expired nonces
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [nonce, entry] of this.nonces.entries()) {
      if (now - entry.createdAt > AUTH_CONFIG.NONCE_EXPIRES_MS || entry.used) {
        this.nonces.delete(nonce);
      }
    }
  }

  /**
   * Get nonce count (for debugging)
   */
  getCount(): number {
    return this.nonces.size;
  }
}

// Singleton instance
export const nonceStore = new NonceStore();
