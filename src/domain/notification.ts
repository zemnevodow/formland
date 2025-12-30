/**
 * Notification entity
 */
export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: Date;
  expiresAt: Date | null;
  targetPlayers: 'all' | string[]; // 'all' or specific player IDs
}

export enum NotificationType {
  INFO = 'INFO',
  WARNING = 'WARNING',
  SUCCESS = 'SUCCESS',
  EVENT = 'EVENT',
}

/**
 * Player notification state
 */
export interface PlayerNotificationState {
  playerId: string;
  readNotificationIds: string[];
}

/**
 * Create a notification
 */
export function createNotification(
  id: string,
  title: string,
  message: string,
  type: NotificationType = NotificationType.INFO,
  expiresInHours: number | null = 24,
  targetPlayers: 'all' | string[] = 'all'
): Notification {
  return {
    id,
    title,
    message,
    type,
    createdAt: new Date(),
    expiresAt: expiresInHours ? new Date(Date.now() + expiresInHours * 60 * 60 * 1000) : null,
    targetPlayers,
  };
}

/**
 * Check if notification is expired
 */
export function isNotificationExpired(notification: Notification): boolean {
  if (!notification.expiresAt) return false;
  return new Date() > notification.expiresAt;
}

/**
 * Check if notification is for player
 */
export function isNotificationForPlayer(notification: Notification, playerId: string): boolean {
  if (notification.targetPlayers === 'all') return true;
  return notification.targetPlayers.includes(playerId);
}
