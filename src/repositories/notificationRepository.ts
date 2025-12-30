import { PrismaClient, Notification as PrismaNotification, NotificationType } from '@prisma/client';
import { Notification, NotificationType as DomainNotificationType } from '../domain/notification';

/**
 * Convert Prisma Notification to Domain
 */
function toDomain(prisma: PrismaNotification): Notification {
  let targetPlayers: 'all' | string[];
  
  if (prisma.targetPlayers === 'all') {
    targetPlayers = 'all';
  } else {
    try {
      targetPlayers = JSON.parse(prisma.targetPlayers);
    } catch {
      targetPlayers = 'all';
    }
  }

  return {
    id: prisma.id,
    title: prisma.title,
    message: prisma.message,
    type: prisma.type as DomainNotificationType,
    createdAt: prisma.createdAt,
    expiresAt: prisma.expiresAt,
    targetPlayers,
  };
}

export class NotificationRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create notification
   */
  async create(notification: Notification): Promise<Notification> {
    const targetPlayers = notification.targetPlayers === 'all' 
      ? 'all' 
      : JSON.stringify(notification.targetPlayers);

    const result = await this.prisma.notification.create({
      data: {
        id: notification.id,
        title: notification.title,
        message: notification.message,
        type: notification.type as NotificationType,
        createdAt: notification.createdAt,
        expiresAt: notification.expiresAt,
        targetPlayers,
      },
    });

    return toDomain(result);
  }

  /**
   * Find notification by ID
   */
  async findById(id: string): Promise<Notification | null> {
    const result = await this.prisma.notification.findUnique({
      where: { id },
    });

    return result ? toDomain(result) : null;
  }

  /**
   * Find all active notifications (not expired)
   */
  async findAllActive(): Promise<Notification[]> {
    const now = new Date();
    
    const results = await this.prisma.notification.findMany({
      where: {
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    return results.map(toDomain);
  }

  /**
   * Find notifications for a specific player
   */
  async findForPlayer(playerId: string): Promise<Notification[]> {
    const now = new Date();
    
    const results = await this.prisma.notification.findMany({
      where: {
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    // Filter by target players
    return results
      .map(toDomain)
      .filter((n) => {
        if (n.targetPlayers === 'all') return true;
        return n.targetPlayers.includes(playerId);
      });
  }

  /**
   * Delete notification
   */
  async delete(id: string): Promise<void> {
    await this.prisma.notification.delete({
      where: { id },
    });
  }

  /**
   * Mark notification as read by player
   */
  async markRead(playerId: string, notificationId: string): Promise<void> {
    await this.prisma.playerReadNotification.upsert({
      where: {
        playerId_notificationId: { playerId, notificationId },
      },
      update: {
        readAt: new Date(),
      },
      create: {
        playerId,
        notificationId,
      },
    });
  }

  /**
   * Get read notification IDs for player
   */
  async getReadIds(playerId: string): Promise<string[]> {
    const results = await this.prisma.playerReadNotification.findMany({
      where: { playerId },
      select: { notificationId: true },
    });

    return results.map((r) => r.notificationId);
  }

  /**
   * Check if notification is read by player
   */
  async isRead(playerId: string, notificationId: string): Promise<boolean> {
    const result = await this.prisma.playerReadNotification.findUnique({
      where: {
        playerId_notificationId: { playerId, notificationId },
      },
    });

    return !!result;
  }

  /**
   * Delete all (for tests)
   */
  async deleteAll(): Promise<void> {
    await this.prisma.playerReadNotification.deleteMany();
    await this.prisma.notification.deleteMany();
  }
}
