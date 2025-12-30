import { adminRepository, PlayerFilters } from './adminRepository';
import { LocationPhase, MacroState, ClassType } from '@prisma/client';

export class AdminService {
  /**
   * Verify if a wallet is an admin
   */
  async verifyAdmin(walletAddress: string) {
    const admin = await adminRepository.getAdminByWallet(walletAddress);
    if (!admin || !admin.isActive) {
      return null;
    }
    return {
      id: admin.id,
      walletAddress: admin.walletAddress,
      role: admin.role,
    };
  }

  /**
   * Get players list with filters
   */
  async getPlayers(filters: PlayerFilters) {
    return adminRepository.getPlayers(filters);
  }

  /**
   * Get single player details
   */
  async getPlayerById(playerId: string) {
    const player = await adminRepository.getPlayerById(playerId);
    if (!player) {
      throw new Error('Player not found');
    }
    return player;
  }

  /**
   * Update player basic info
   */
  async updatePlayer(
    playerId: string,
    data: {
      currentLocation?: number;
      locationPhase?: LocationPhase;
      macroState?: MacroState;
      playerClass?: ClassType;
      taskHousesCompleted?: number;
      legendaryMinted?: boolean;
    }
  ) {
    // Validate location
    if (data.currentLocation !== undefined) {
      if (data.currentLocation < 0 || data.currentLocation > 5) {
        throw new Error('Location must be between 0 and 5');
      }
    }

    // Validate task houses completed
    if (data.taskHousesCompleted !== undefined) {
      if (data.taskHousesCompleted < 0 || data.taskHousesCompleted > 4) {
        throw new Error('Task houses completed must be between 0 and 4');
      }
    }

    return adminRepository.updatePlayer(playerId, data);
  }

  /**
   * Update player resources
   */
  async updatePlayerResources(
    playerId: string,
    resources: { resourceType: string; amount: number }[]
  ) {
    // Validate amounts
    for (const r of resources) {
      if (r.amount < 0) {
        throw new Error(`Resource amount cannot be negative: ${r.resourceType}`);
      }
    }

    return adminRepository.updatePlayerResources(playerId, resources);
  }

  /**
   * Grant whitelist to player
   */
  async grantWhitelist(playerId: string) {
    const player = await adminRepository.getPlayerById(playerId);
    if (!player) {
      throw new Error('Player not found');
    }

    if (player.wlGranted) {
      throw new Error('Player already has whitelist');
    }

    return adminRepository.setWhitelist(playerId, true);
  }

  /**
   * Revoke whitelist from player
   */
  async revokeWhitelist(playerId: string) {
    const player = await adminRepository.getPlayerById(playerId);
    if (!player) {
      throw new Error('Player not found');
    }

    if (!player.wlGranted) {
      throw new Error('Player does not have whitelist');
    }

    return adminRepository.setWhitelist(playerId, false);
  }

  /**
   * Ban player
   */
  async banPlayer(playerId: string, reason?: string) {
    const player = await adminRepository.getPlayerById(playerId);
    if (!player) {
      throw new Error('Player not found');
    }

    if (player.isBanned) {
      throw new Error('Player is already banned');
    }

    return adminRepository.setBanned(playerId, true, reason);
  }

  /**
   * Unban player
   */
  async unbanPlayer(playerId: string) {
    const player = await adminRepository.getPlayerById(playerId);
    if (!player) {
      throw new Error('Player not found');
    }

    if (!player.isBanned) {
      throw new Error('Player is not banned');
    }

    return adminRepository.setBanned(playerId, false);
  }

  /**
   * Get all invite codes with stats
   */
  async getInviteCodes() {
    return adminRepository.getAllInviteCodes();
  }

  /**
   * Get invite code stats
   */
  async getInviteCodeStats(code: string) {
    const stats = await adminRepository.getInviteCodeStats(code);
    if (!stats) {
      throw new Error('Invite code not found');
    }
    return stats;
  }

  /**
   * Create promo invite code
   */
  async createPromoCode(code: string) {
    if (!code || code.length < 3) {
      throw new Error('Code must be at least 3 characters');
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(code)) {
      throw new Error('Code can only contain letters, numbers, underscores and hyphens');
    }

    return adminRepository.createPromoCode(code.toUpperCase());
  }

  /**
   * Deactivate invite code
   */
  async deactivateInviteCode(code: string) {
    const success = await adminRepository.deactivateInviteCode(code);
    if (!success) {
      throw new Error('Invite code not found');
    }
    return { success: true };
  }

  /**
   * Get top referrers
   */
  async getTopReferrers(limit: number = 10) {
    return adminRepository.getTopReferrers(limit);
  }
}

export const adminService = new AdminService();
