import { ClassType } from '../fsm/types';

/**
 * Legendary NFT
 * Soulbound, non-transferable proof of progression
 */
export interface LegendaryNFT {
  id: string;
  playerId: string;
  walletAddress: string;
  class: ClassType;
  locationId: number;
  itemName: string;
  txHash: string;
  mintedAt: Date;
  burned: boolean;
  burnedAt: Date | null;
}

/**
 * Create Legendary NFT record
 */
export function createLegendaryNFT(
  id: string,
  playerId: string,
  walletAddress: string,
  playerClass: ClassType,
  locationId: number,
  itemName: string,
  txHash: string
): LegendaryNFT {
  return {
    id,
    playerId,
    walletAddress,
    class: playerClass,
    locationId,
    itemName,
    txHash,
    mintedAt: new Date(),
    burned: false,
    burnedAt: null,
  };
}

/**
 * Check WL eligibility
 * Requires 5 legendary NFTs of the same class
 */
export function checkWLEligibility(nfts: LegendaryNFT[]): {
  eligible: boolean;
  class: ClassType | null;
  count: number;
} {
  // Filter out burned NFTs
  const activeNFTs = nfts.filter((nft) => !nft.burned);

  if (activeNFTs.length < 5) {
    return { eligible: false, class: null, count: activeNFTs.length };
  }

  // Count by class
  const classCounts: Record<ClassType, number> = {
    FISHER: 0,
    BREWER: 0,
    MINER: 0,
  };

  for (const nft of activeNFTs) {
    classCounts[nft.class]++;
  }

  // Check if any class has 5
  for (const [classType, count] of Object.entries(classCounts)) {
    if (count >= 5) {
      return {
        eligible: true,
        class: classType as ClassType,
        count,
      };
    }
  }

  // Find highest count
  const maxClass = Object.entries(classCounts).reduce((a, b) => (a[1] > b[1] ? a : b));

  return {
    eligible: false,
    class: maxClass[0] as ClassType,
    count: maxClass[1],
  };
}

/**
 * Get NFT count by class
 */
export function getNFTCountByClass(nfts: LegendaryNFT[], playerClass: ClassType): number {
  return nfts.filter((nft) => nft.class === playerClass && !nft.burned).length;
}
