import { Router, Request, Response, NextFunction } from 'express';
import { GameServiceDb } from '../services/gameServiceDb';
import { ClassType } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';
import {
  requireAuth,
  requireSamePlayer,
  requireAdmin,
  AuthenticatedRequest,
} from '../auth';

export interface RouterOptions {
  /** Enable authentication (default: false for backward compatibility) */
  enableAuth?: boolean;
}

export function createRouterDb(gameService: GameServiceDb, options: RouterOptions = {}): Router {
  const router = Router();
  const { enableAuth = false } = options;
  
  // Conditionally apply auth middleware
  const playerAuth = enableAuth ? [requireAuth, requireSamePlayer] : [];
  const adminAuth = enableAuth ? [requireAuth, requireAdmin] : [];

  // Error handler wrapper for async routes
  const asyncHandler = (fn: (req: Request, res: Response) => Promise<void>) => {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res)).catch(next);
    };
  };

  // Auth handler for authenticated async routes
  const authHandler = (fn: (req: AuthenticatedRequest, res: Response) => Promise<void>) => {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req as AuthenticatedRequest, res)).catch(next);
    };
  };

  // ============================================================
  // HEALTH CHECK
  // ============================================================

  router.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // ============================================================
  // PLAYER
  // ============================================================

  /**
   * POST /api/players/register
   * Register a new player (optionally with invite code)
   */
  router.post(
    '/players/register',
    asyncHandler(async (req: Request, res: Response) => {
      const { walletAddress, inviteCode } = req.body;

      if (!walletAddress) {
        res.status(400).json({ error: 'walletAddress required' });
        return;
      }

      const result = await gameService.registerPlayer(walletAddress, inviteCode);
      res.status(201).json({
        player: result.player,
        inviteCode: result.inviteCode,
        invitedBy: result.invitedBy,
      });
    })
  );

  /**
   * GET /api/invites/validate/:code
   * Validate invite code
   */
  router.get(
    '/invites/validate/:code',
    asyncHandler(async (req: Request, res: Response) => {
      const { code } = req.params;
      const valid = await gameService.validateInviteCode(code);
      res.json({ valid });
    })
  );

  /**
   * GET /api/players/:playerId
   * Get player info
   */
  router.get(
    '/players/:playerId',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const player = await gameService.getPlayer(playerId);

      if (!player) {
        res.status(404).json({ error: 'Player not found' });
        return;
      }

      res.json({ player });
    })
  );

  /**
   * GET /api/players/:playerId/progress
   * Get player progress
   */
  router.get(
    '/players/:playerId/progress',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const progress = await gameService.getProgress(playerId);

      if (!progress) {
        res.status(404).json({ error: 'Player not found' });
        return;
      }

      res.json({ progress });
    })
  );

  // ============================================================
  // INVITES
  // ============================================================

  /**
   * GET /api/players/:playerId/invite
   * Get player's invite code and stats
   */
  router.get(
    '/players/:playerId/invite',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const stats = await gameService.getInviteStats(playerId);
      res.json(stats);
    })
  );

  /**
   * GET /api/players/:playerId/invited
   * Get list of players invited by this player
   */
  router.get(
    '/players/:playerId/invited',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const invited = await gameService.getInvitedPlayers(playerId);
      res.json({ invited, count: invited.length });
    })
  );

  // ============================================================
  // CLASS
  // ============================================================

  /**
   * POST /api/players/:playerId/class
   * Select class
   */
  router.post(
    '/players/:playerId/class',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { class: playerClass } = req.body;

      if (!playerClass || !['FISHER', 'BREWER', 'MINER'].includes(playerClass)) {
        res.status(400).json({ error: 'Invalid class. Must be FISHER, BREWER, or MINER' });
        return;
      }

      await gameService.selectClass(playerId, playerClass as ClassType);
      const progress = await gameService.getProgress(playerId);

      res.json({ success: true, progress });
    })
  );

  // ============================================================
  // RESOURCES
  // ============================================================

  /**
   * GET /api/players/:playerId/resources
   * Get player resources
   */
  router.get(
    '/players/:playerId/resources',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const resources = await gameService.getPlayerResources(playerId);

      res.json({ resources });
    })
  );

  /**
   * POST /api/players/:playerId/gather
   * Gather resources
   */
  router.post(
    '/players/:playerId/gather',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { amount } = req.body;

      const result = await gameService.gatherResource(playerId, amount || 1);

      res.json({ success: true, ...result });
    })
  );

  // ============================================================
  // LEGENDARY
  // ============================================================

  /**
   * POST /api/players/:playerId/legendary/start
   * Start legendary gather
   */
  router.post(
    '/players/:playerId/legendary/start',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const result = await gameService.startLegendaryGather(playerId);

      res.json({ success: true, ...result });
    })
  );

  /**
   * POST /api/players/:playerId/legendary/mint
   * Confirm legendary mint
   */
  router.post(
    '/players/:playerId/legendary/mint',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { txHash } = req.body;

      if (!txHash) {
        res.status(400).json({ error: 'txHash required' });
        return;
      }

      const nft = await gameService.confirmLegendaryMint(playerId, txHash);

      res.json({ success: true, nft });
    })
  );

  // ============================================================
  // TASK HOUSES
  // ============================================================

  /**
   * GET /api/players/:playerId/taskhouses
   * Get Task Houses for current location
   */
  router.get(
    '/players/:playerId/taskhouses',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const taskHouses = await gameService.getTaskHouses(playerId);

      res.json({ taskHouses });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/submit
   * Submit resources to Task House
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/submit',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;

      await gameService.submitResourcesToTaskHouse(playerId, taskHouseId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/proof
   * Submit task proof
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/proof',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;
      const { proof } = req.body;

      if (!proof) {
        res.status(400).json({ error: 'proof required' });
        return;
      }

      const result = await gameService.submitTaskProof(playerId, taskHouseId, proof);

      res.json({ success: true, ...result });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/confirm
   * Confirm task (admin/validator)
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/confirm',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;

      await gameService.confirmTask(playerId, taskHouseId);

      res.json({ success: true });
    })
  );

  // ============================================================
  // TELEPORT
  // ============================================================

  /**
   * POST /api/players/:playerId/teleport/request
   * Request teleport
   */
  router.post(
    '/players/:playerId/teleport/request',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      await gameService.requestTeleport(playerId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/players/:playerId/teleport/execute
   * Execute teleport
   */
  router.post(
    '/players/:playerId/teleport/execute',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      await gameService.executeTeleport(playerId);
      const progress = await gameService.getProgress(playerId);

      res.json({ success: true, progress });
    })
  );

  // ============================================================
  // WHITELIST
  // ============================================================

  /**
   * GET /api/players/:playerId/wl
   * Check WL status
   */
  router.get(
    '/players/:playerId/wl',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const result = await gameService.checkWL(playerId);

      res.json({ ...result });
    })
  );

  // ============================================================
  // ADMIN
  // ============================================================

  /**
   * GET /api/admin/players
   * Get all players (admin)
   */
  router.get(
    '/admin/players',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const players = await gameService.adminGetAllPlayers();

      res.json({ players, count: players.length });
    })
  );

  /**
   * GET /api/admin/players/:playerId/nfts
   * Get player NFTs (admin)
   */
  router.get(
    '/admin/players/:playerId/nfts',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const nfts = await gameService.adminGetPlayerNFTs(playerId);

      res.json({ nfts, count: nfts.length });
    })
  );

  // ============================================================
  // NOTIFICATIONS
  // ============================================================

  /**
   * GET /api/players/:playerId/notifications
   * Get player notifications
   */
  router.get(
    '/players/:playerId/notifications',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const notifications = await gameService.getPlayerNotifications(playerId);

      res.json({ notifications, count: notifications.length });
    })
  );

  /**
   * POST /api/players/:playerId/notifications/:notificationId/read
   * Mark notification as read
   */
  router.post(
    '/players/:playerId/notifications/:notificationId/read',
    ...playerAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, notificationId } = req.params;

      await gameService.markNotificationRead(playerId, notificationId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/admin/notifications
   * Send notification (admin)
   */
  router.post(
    '/admin/notifications',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { title, message, type, expiresInHours, targetPlayers } = req.body;

      if (!title || !message) {
        res.status(400).json({ error: 'title and message required' });
        return;
      }

      const notification = await gameService.adminSendNotification(
        title,
        message,
        type || 'INFO',
        expiresInHours ?? 24,
        targetPlayers || 'all'
      );

      res.status(201).json({ notification });
    })
  );

  /**
   * GET /api/admin/notifications
   * Get all notifications (admin)
   */
  router.get(
    '/admin/notifications',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const notifications = await gameService.adminGetAllNotifications();

      res.json({ notifications, count: notifications.length });
    })
  );

  /**
   * DELETE /api/admin/notifications/:notificationId
   * Delete notification (admin)
   */
  router.delete(
    '/admin/notifications/:notificationId',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { notificationId } = req.params;

      await gameService.adminDeleteNotification(notificationId);

      res.json({ success: true });
    })
  );

  // ============================================================
  // METRICS
  // ============================================================

  /**
   * GET /api/admin/metrics
   * Get game metrics (admin)
   */
  router.get(
    '/admin/metrics',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const metrics = await gameService.adminGetMetrics();

      res.json({ metrics });
    })
  );

  /**
   * GET /api/admin/top-inviters
   * Get top inviters leaderboard (admin)
   */
  router.get(
    '/admin/top-inviters',
    ...adminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const limit = parseInt(req.query.limit as string) || 10;
      const topInviters = await gameService.adminGetTopInviters(limit);

      res.json({ topInviters, count: topInviters.length });
    })
  );

  return router;
}

// Error handling middleware
export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  console.error('[API Error]', err.message);

  if (err instanceof InvalidActionError) {
    res.status(400).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
