import { Router, Response } from 'express';
import { adminMiddleware, AdminRequest } from './adminMiddleware';
import { adminService } from './adminService';
import { analyticsService } from '../analytics/analyticsService';
import { MacroState, LocationPhase, ClassType } from '@prisma/client';

export function createAdminRouter(): Router {
  const router = Router();

  // All routes require admin authentication
  router.use(adminMiddleware);

  // ============================================================
  // ADMIN VERIFICATION
  // ============================================================

  /**
   * Verify admin access
   * GET /api/admin/verify
   */
  router.get('/verify', async (req: AdminRequest, res: Response) => {
    res.json({
      success: true,
      admin: req.admin,
    });
  });

  // ============================================================
  // PLAYERS
  // ============================================================

  /**
   * Get players list with filters
   * GET /api/admin/players
   */
  router.get('/players', async (req: AdminRequest, res: Response) => {
    try {
      const filters = {
        search: req.query.search as string,
        location: req.query.location ? parseInt(req.query.location as string) : undefined,
        class: req.query.class as ClassType,
        macroState: req.query.macroState as MacroState,
        isBanned: req.query.isBanned === 'true' ? true : req.query.isBanned === 'false' ? false : undefined,
        hasWL: req.query.hasWL === 'true' ? true : req.query.hasWL === 'false' ? false : undefined,
        sortBy: (req.query.sortBy as 'createdAt' | 'lastActiveAt' | 'currentLocation') || 'createdAt',
        sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc',
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
      };

      const result = await adminService.getPlayers(filters);
      res.json(result);
    } catch (error: any) {
      console.error('[Admin] Get players error:', error);
      res.status(500).json({ error: error.message || 'Failed to get players' });
    }
  });

  /**
   * Get player details
   * GET /api/admin/players/:id
   */
  router.get('/players/:id', async (req: AdminRequest, res: Response) => {
    try {
      const player = await adminService.getPlayerById(req.params.id);
      res.json(player);
    } catch (error: any) {
      console.error('[Admin] Get player error:', error);
      if (error.message === 'Player not found') {
        res.status(404).json({ error: 'Player not found' });
      } else {
        res.status(500).json({ error: error.message || 'Failed to get player' });
      }
    }
  });

  /**
   * Update player
   * PATCH /api/admin/players/:id
   */
  router.patch('/players/:id', async (req: AdminRequest, res: Response) => {
    try {
      const { currentLocation, locationPhase, macroState, playerClass, taskHousesCompleted, legendaryMinted, resources } = req.body;

      // Update basic info
      if (currentLocation !== undefined || locationPhase || macroState || playerClass || taskHousesCompleted !== undefined || legendaryMinted !== undefined) {
        await adminService.updatePlayer(req.params.id, {
          currentLocation,
          locationPhase: locationPhase as LocationPhase,
          macroState: macroState as MacroState,
          playerClass: playerClass as ClassType,
          taskHousesCompleted,
          legendaryMinted,
        });
      }

      // Update resources if provided
      if (resources && Array.isArray(resources)) {
        await adminService.updatePlayerResources(req.params.id, resources);
      }

      const updated = await adminService.getPlayerById(req.params.id);
      res.json(updated);
    } catch (error: any) {
      console.error('[Admin] Update player error:', error);
      res.status(400).json({ error: error.message || 'Failed to update player' });
    }
  });

  /**
   * Grant whitelist
   * POST /api/admin/players/:id/whitelist
   */
  router.post('/players/:id/whitelist', async (req: AdminRequest, res: Response) => {
    try {
      const player = await adminService.grantWhitelist(req.params.id);
      res.json({ success: true, player });
    } catch (error: any) {
      console.error('[Admin] Grant WL error:', error);
      res.status(400).json({ error: error.message || 'Failed to grant whitelist' });
    }
  });

  /**
   * Revoke whitelist
   * DELETE /api/admin/players/:id/whitelist
   */
  router.delete('/players/:id/whitelist', async (req: AdminRequest, res: Response) => {
    try {
      const player = await adminService.revokeWhitelist(req.params.id);
      res.json({ success: true, player });
    } catch (error: any) {
      console.error('[Admin] Revoke WL error:', error);
      res.status(400).json({ error: error.message || 'Failed to revoke whitelist' });
    }
  });

  /**
   * Ban player
   * POST /api/admin/players/:id/ban
   */
  router.post('/players/:id/ban', async (req: AdminRequest, res: Response) => {
    try {
      const { reason } = req.body;
      const player = await adminService.banPlayer(req.params.id, reason);
      res.json({ success: true, player });
    } catch (error: any) {
      console.error('[Admin] Ban player error:', error);
      res.status(400).json({ error: error.message || 'Failed to ban player' });
    }
  });

  /**
   * Unban player
   * DELETE /api/admin/players/:id/ban
   */
  router.delete('/players/:id/ban', async (req: AdminRequest, res: Response) => {
    try {
      const player = await adminService.unbanPlayer(req.params.id);
      res.json({ success: true, player });
    } catch (error: any) {
      console.error('[Admin] Unban player error:', error);
      res.status(400).json({ error: error.message || 'Failed to unban player' });
    }
  });

  // ============================================================
  // INVITE CODES
  // ============================================================

  /**
   * Get all invite codes
   * GET /api/admin/invites
   */
  router.get('/invites', async (req: AdminRequest, res: Response) => {
    try {
      const invites = await adminService.getInviteCodes();
      res.json(invites);
    } catch (error: any) {
      console.error('[Admin] Get invites error:', error);
      res.status(500).json({ error: error.message || 'Failed to get invite codes' });
    }
  });

  /**
   * Get invite code stats
   * GET /api/admin/invites/:code
   */
  router.get('/invites/:code', async (req: AdminRequest, res: Response) => {
    try {
      const stats = await adminService.getInviteCodeStats(req.params.code);
      res.json(stats);
    } catch (error: any) {
      console.error('[Admin] Get invite stats error:', error);
      if (error.message === 'Invite code not found') {
        res.status(404).json({ error: 'Invite code not found' });
      } else {
        res.status(500).json({ error: error.message || 'Failed to get invite code stats' });
      }
    }
  });

  /**
   * Create promo code
   * POST /api/admin/invites
   */
  router.post('/invites', async (req: AdminRequest, res: Response) => {
    try {
      const { code } = req.body;
      if (!code) {
        res.status(400).json({ error: 'Code is required' });
        return;
      }
      const createdCode = await adminService.createPromoCode(code);
      res.json({ success: true, code: createdCode });
    } catch (error: any) {
      console.error('[Admin] Create promo code error:', error);
      res.status(400).json({ error: error.message || 'Failed to create promo code' });
    }
  });

  /**
   * Deactivate invite code
   * DELETE /api/admin/invites/:code
   */
  router.delete('/invites/:code', async (req: AdminRequest, res: Response) => {
    try {
      await adminService.deactivateInviteCode(req.params.code);
      res.json({ success: true });
    } catch (error: any) {
      console.error('[Admin] Deactivate invite error:', error);
      res.status(400).json({ error: error.message || 'Failed to deactivate invite code' });
    }
  });

  // ============================================================
  // ANALYTICS
  // ============================================================

  /**
   * Get analytics overview
   * GET /api/admin/stats/overview
   */
  router.get('/stats/overview', async (req: AdminRequest, res: Response) => {
    try {
      const overview = await analyticsService.getOverview();
      res.json(overview);
    } catch (error: any) {
      console.error('[Admin] Get overview error:', error);
      res.status(500).json({ error: error.message || 'Failed to get overview' });
    }
  });

  /**
   * Get analytics history (for charts)
   * GET /api/admin/stats/history
   */
  router.get('/stats/history', async (req: AdminRequest, res: Response) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const history = await analyticsService.getHistory(days);
      res.json(history);
    } catch (error: any) {
      console.error('[Admin] Get history error:', error);
      res.status(500).json({ error: error.message || 'Failed to get history' });
    }
  });

  /**
   * Get retention stats
   * GET /api/admin/stats/retention
   */
  router.get('/stats/retention', async (req: AdminRequest, res: Response) => {
    try {
      const retention = await analyticsService.getRetentionStats();
      res.json(retention);
    } catch (error: any) {
      console.error('[Admin] Get retention error:', error);
      res.status(500).json({ error: error.message || 'Failed to get retention stats' });
    }
  });

  /**
   * Get referral stats
   * GET /api/admin/stats/referrals
   */
  router.get('/stats/referrals', async (req: AdminRequest, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const referrals = await adminService.getTopReferrers(limit);
      res.json(referrals);
    } catch (error: any) {
      console.error('[Admin] Get referrals error:', error);
      res.status(500).json({ error: error.message || 'Failed to get referral stats' });
    }
  });

  /**
   * Export data to CSV
   * GET /api/admin/stats/export
   */
  router.get('/stats/export', async (req: AdminRequest, res: Response) => {
    try {
      const type = req.query.type as string || 'players';
      const csv = await analyticsService.exportCSV(type);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=${type}_export_${Date.now()}.csv`);
      res.send(csv);
    } catch (error: any) {
      console.error('[Admin] Export error:', error);
      res.status(500).json({ error: error.message || 'Failed to export data' });
    }
  });

  return router;
}
