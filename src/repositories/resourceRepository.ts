import { PrismaClient, PlayerResource as PrismaResource } from '@prisma/client';

export interface ResourceEntry {
  resourceType: string;
  amount: number;
}

export class ResourceRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get all resources for a player
   */
  async findByPlayerId(playerId: string): Promise<ResourceEntry[]> {
    const resources = await this.prisma.playerResource.findMany({
      where: { playerId },
    });

    return resources.map((r) => ({
      resourceType: r.resourceType,
      amount: r.amount,
    }));
  }

  /**
   * Get specific resource amount
   */
  async getAmount(playerId: string, resourceType: string): Promise<number> {
    const resource = await this.prisma.playerResource.findUnique({
      where: {
        playerId_resourceType: { playerId, resourceType },
      },
    });

    return resource?.amount || 0;
  }

  /**
   * Add resources (creates if doesn't exist)
   */
  async add(playerId: string, resourceType: string, amount: number): Promise<number> {
    const resource = await this.prisma.playerResource.upsert({
      where: {
        playerId_resourceType: { playerId, resourceType },
      },
      update: {
        amount: { increment: amount },
      },
      create: {
        playerId,
        resourceType,
        amount,
      },
    });

    return resource.amount;
  }

  /**
   * Remove resources
   */
  async remove(playerId: string, resourceType: string, amount: number): Promise<number> {
    const current = await this.getAmount(playerId, resourceType);
    
    if (current < amount) {
      throw new Error(`Insufficient ${resourceType}: have ${current}, need ${amount}`);
    }

    const resource = await this.prisma.playerResource.update({
      where: {
        playerId_resourceType: { playerId, resourceType },
      },
      data: {
        amount: { decrement: amount },
      },
    });

    return resource.amount;
  }

  /**
   * Check if player has enough resources
   */
  async hasEnough(playerId: string, resourceType: string, amount: number): Promise<boolean> {
    const current = await this.getAmount(playerId, resourceType);
    return current >= amount;
  }

  /**
   * Clear all resources for a player
   */
  async clearForPlayer(playerId: string): Promise<void> {
    await this.prisma.playerResource.deleteMany({
      where: { playerId },
    });
  }

  /**
   * Delete all resources (for tests)
   */
  async deleteAll(): Promise<void> {
    await this.prisma.playerResource.deleteMany();
  }
}
