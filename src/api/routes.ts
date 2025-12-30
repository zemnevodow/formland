import { Router, Request, Response, NextFunction } from 'express';
import { GameService } from '../services/gameService';
import { ClassType } from '../fsm/types';
import { InvalidActionError } from '../fsm/errors';

export function createRouter(gameService: GameService): Router {
  const router = Router();

  // Error handler wrapper
  const asyncHandler = (fn: (req: Request, res: Response) => Promise<void>) => {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res)).catch(next);
    };
  };

  // ============================================================
  // PLAYER
  // ============================================================

  /**
   * POST /api/players/register
   * Register a new player
   */
  router.post(
    '/players/register',
    asyncHandler(async (req: Request, res: Response) => {
      const { walletAddress } = req.body;

      if (!walletAddress) {
        res.status(400).json({ error: 'walletAddress required' });
        return;
      }

      const player = gameService.registerPlayer(walletAddress);
      res.status(201).json({ player });
    })
  );

  /**
   * GET /api/players/:playerId
   * Get player info
   */
  router.get(
    '/players/:playerId',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const player = gameService.getPlayer(playerId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const progress = gameService.getProgress(playerId);

      if (!progress) {
        res.status(404).json({ error: 'Player not found' });
        return;
      }

      res.json({ progress });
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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { class: playerClass } = req.body;

      if (!playerClass || !['FISHER', 'BREWER', 'MINER'].includes(playerClass)) {
        res.status(400).json({ error: 'Invalid class. Must be FISHER, BREWER, or MINER' });
        return;
      }

      gameService.selectClass(playerId, playerClass as ClassType);
      const progress = gameService.getProgress(playerId);

      res.json({ success: true, progress });
    })
  );

  // ============================================================
  // RESOURCES
  // ============================================================

  /**
   * POST /api/players/:playerId/gather
   * Gather resources
   */
  router.post(
    '/players/:playerId/gather',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { amount } = req.body;

      const result = gameService.gatherResource(playerId, amount || 1);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const result = gameService.startLegendaryGather(playerId);

      res.json({ success: true, ...result });
    })
  );

  /**
   * POST /api/players/:playerId/legendary/mint
   * Confirm legendary mint
   */
  router.post(
    '/players/:playerId/legendary/mint',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;
      const { txHash } = req.body;

      if (!txHash) {
        res.status(400).json({ error: 'txHash required' });
        return;
      }

      const nft = gameService.confirmLegendaryMint(playerId, txHash);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const taskHouses = gameService.getTaskHouses(playerId);

      res.json({ taskHouses });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/submit
   * Submit resources to Task House
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/submit',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;

      gameService.submitResourcesToTaskHouse(playerId, taskHouseId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/proof
   * Submit task proof
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/proof',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;
      const { proof } = req.body;

      if (!proof) {
        res.status(400).json({ error: 'proof required' });
        return;
      }

      const result = gameService.submitTaskProof(playerId, taskHouseId, proof);

      res.json({ success: true, ...result });
    })
  );

  /**
   * POST /api/players/:playerId/taskhouses/:taskHouseId/confirm
   * Confirm task (admin/validator)
   */
  router.post(
    '/players/:playerId/taskhouses/:taskHouseId/confirm',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, taskHouseId } = req.params;

      gameService.confirmTask(playerId, taskHouseId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      gameService.requestTeleport(playerId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/players/:playerId/teleport/execute
   * Execute teleport
   */
  router.post(
    '/players/:playerId/teleport/execute',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      gameService.executeTeleport(playerId);
      const progress = gameService.getProgress(playerId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const result = gameService.checkWL(playerId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const players = gameService.adminGetAllPlayers();

      res.json({ players, count: players.length });
    })
  );

  /**
   * GET /api/admin/players/:playerId/nfts
   * Get player NFTs (admin)
   */
  router.get(
    '/admin/players/:playerId/nfts',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const nfts = gameService.adminGetPlayerNFTs(playerId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId } = req.params;

      const notifications = gameService.getPlayerNotifications(playerId);

      res.json({ notifications, count: notifications.length });
    })
  );

  /**
   * POST /api/players/:playerId/notifications/:notificationId/read
   * Mark notification as read
   */
  router.post(
    '/players/:playerId/notifications/:notificationId/read',
    asyncHandler(async (req: Request, res: Response) => {
      const { playerId, notificationId } = req.params;

      gameService.markNotificationRead(playerId, notificationId);

      res.json({ success: true });
    })
  );

  /**
   * POST /api/admin/notifications
   * Send notification (admin)
   */
  router.post(
    '/admin/notifications',
    asyncHandler(async (req: Request, res: Response) => {
      const { title, message, type, expiresInHours, targetPlayers } = req.body;

      if (!title || !message) {
        res.status(400).json({ error: 'title and message required' });
        return;
      }

      const notification = gameService.adminSendNotification(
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
    asyncHandler(async (req: Request, res: Response) => {
      const notifications = gameService.adminGetAllNotifications();

      res.json({ notifications, count: notifications.length });
    })
  );

  /**
   * DELETE /api/admin/notifications/:notificationId
   * Delete notification (admin)
   */
  router.delete(
    '/admin/notifications/:notificationId',
    asyncHandler(async (req: Request, res: Response) => {
      const { notificationId } = req.params;

      gameService.adminDeleteNotification(notificationId);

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
    asyncHandler(async (req: Request, res: Response) => {
      const metrics = gameService.adminGetMetrics();

      res.json({ metrics });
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
