import { PrismaClient } from '@prisma/client';
import * as prismaModule from './prisma';
import { PlayerRepository } from './playerRepository';
import { NFTRepository } from './nftRepository';
import { ResourceRepository } from './resourceRepository';
import { TaskHouseRepository } from './taskHouseRepository';
import { NotificationRepository } from './notificationRepository';

export { PlayerRepository } from './playerRepository';
export { NFTRepository } from './nftRepository';
export { ResourceRepository } from './resourceRepository';
export { TaskHouseRepository } from './taskHouseRepository';
export { NotificationRepository } from './notificationRepository';

// Re-export prisma utilities
export const getPrismaClient = prismaModule.getPrismaClient;
export const disconnectPrisma = prismaModule.disconnectPrisma;

// Export prisma client singleton for direct queries (admin, analytics)
export const prisma = prismaModule.getPrismaClient();

/**
 * Repositories container
 * Provides access to all repositories with a shared Prisma client
 */
export class Repositories {
  public readonly player: PlayerRepository;
  public readonly nft: NFTRepository;
  public readonly resource: ResourceRepository;
  public readonly taskHouse: TaskHouseRepository;
  public readonly notification: NotificationRepository;
  
  private _prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this._prisma = prismaClient || prismaModule.getPrismaClient();
    this.player = new PlayerRepository(this._prisma);
    this.nft = new NFTRepository(this._prisma);
    this.resource = new ResourceRepository(this._prisma);
    this.taskHouse = new TaskHouseRepository(this._prisma);
    this.notification = new NotificationRepository(this._prisma);
  }

  /**
   * Get raw Prisma client for transactions
   */
  getPrisma(): PrismaClient {
    return this._prisma;
  }

  /**
   * Execute operations in a transaction
   */
  async transaction<T>(fn: (repos: Repositories) => Promise<T>): Promise<T> {
    return this._prisma.$transaction(async (tx) => {
      const txRepos = new Repositories(tx as unknown as PrismaClient);
      return fn(txRepos);
    });
  }

  /**
   * Clean up all data (for tests)
   */
  async cleanAll(): Promise<void> {
    // Order matters due to foreign keys
    await this.notification.deleteAll();
    await this.taskHouse.deleteAll();
    await this.resource.deleteAll();
    await this.nft.deleteAll();
    await this.player.deleteAll();
  }

  /**
   * Disconnect from database
   */
  async disconnect(): Promise<void> {
    await prismaModule.disconnectPrisma();
  }
}

// Singleton instance
let repositories: Repositories | null = null;

export function getRepositories(): Repositories {
  if (!repositories) {
    repositories = new Repositories();
  }
  return repositories;
}
