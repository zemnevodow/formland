import { PrismaClient, LegendaryNFT as PrismaNFT } from '@prisma/client';
import { LegendaryNFT } from '../domain/nft';
import { ClassType } from '../fsm/types';

/**
 * Convert Prisma NFT to Domain NFT
 */
function toDomain(prismaNFT: PrismaNFT): LegendaryNFT {
  return {
    id: prismaNFT.id,
    playerId: prismaNFT.playerId,
    walletAddress: prismaNFT.walletAddress,
    class: prismaNFT.class as ClassType,
    locationId: prismaNFT.locationId,
    itemName: prismaNFT.itemName,
    txHash: prismaNFT.txHash,
    mintedAt: prismaNFT.mintedAt,
    burned: prismaNFT.burned,
    burnedAt: prismaNFT.burnedAt,
  };
}

export class NFTRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create new NFT
   */
  async create(nft: LegendaryNFT): Promise<LegendaryNFT> {
    const prismaNFT = await this.prisma.legendaryNFT.create({
      data: {
        id: nft.id,
        playerId: nft.playerId,
        walletAddress: nft.walletAddress,
        class: nft.class,
        locationId: nft.locationId,
        itemName: nft.itemName,
        txHash: nft.txHash,
        mintedAt: nft.mintedAt,
        burned: nft.burned,
        burnedAt: nft.burnedAt,
      },
    });

    return toDomain(prismaNFT);
  }

  /**
   * Find NFT by ID
   */
  async findById(id: string): Promise<LegendaryNFT | null> {
    const prismaNFT = await this.prisma.legendaryNFT.findUnique({
      where: { id },
    });

    return prismaNFT ? toDomain(prismaNFT) : null;
  }

  /**
   * Find all NFTs for a player
   */
  async findByPlayerId(playerId: string): Promise<LegendaryNFT[]> {
    const nfts = await this.prisma.legendaryNFT.findMany({
      where: { playerId },
      orderBy: { mintedAt: 'asc' },
    });

    return nfts.map(toDomain);
  }

  /**
   * Find all active (not burned) NFTs for a player
   */
  async findActiveByPlayerId(playerId: string): Promise<LegendaryNFT[]> {
    const nfts = await this.prisma.legendaryNFT.findMany({
      where: { playerId, burned: false },
      orderBy: { mintedAt: 'asc' },
    });

    return nfts.map(toDomain);
  }

  /**
   * Count NFTs by player and class
   */
  async countByPlayerAndClass(playerId: string, playerClass: ClassType): Promise<number> {
    return this.prisma.legendaryNFT.count({
      where: {
        playerId,
        class: playerClass,
        burned: false,
      },
    });
  }

  /**
   * Count total NFTs minted
   */
  async countTotal(): Promise<number> {
    return this.prisma.legendaryNFT.count();
  }

  /**
   * Count players with at least one NFT
   */
  async countPlayersWithNFTs(): Promise<number> {
    const result = await this.prisma.legendaryNFT.groupBy({
      by: ['playerId'],
      _count: true,
    });
    return result.length;
  }

  /**
   * Burn NFT
   */
  async burn(id: string): Promise<LegendaryNFT> {
    const prismaNFT = await this.prisma.legendaryNFT.update({
      where: { id },
      data: {
        burned: true,
        burnedAt: new Date(),
      },
    });

    return toDomain(prismaNFT);
  }

  /**
   * Delete all NFTs (for tests)
   */
  async deleteAll(): Promise<void> {
    await this.prisma.legendaryNFT.deleteMany();
  }
}
