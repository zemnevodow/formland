import { Router, Request, Response, NextFunction } from 'express';
import {
  nonceStore,
  createSiweMessage,
  verifySiweSignature,
  generateToken,
  verifyToken,
  AUTH_CONFIG,
} from '../auth';
import { PlayerRepository } from '../repositories/playerRepository';
import { GameServiceDb } from '../services/gameServiceDb';
import { analyticsService } from '../analytics/analyticsService';

export function createAuthRouter(gameService: GameServiceDb, playerRepository: PlayerRepository): Router {
  const router = Router();

  // Error handler wrapper for async routes
  const asyncHandler = (fn: (req: Request, res: Response) => Promise<void>) => {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res)).catch(next);
    };
  };

  /**
   * GET /api/auth/nonce
   * Get a nonce for wallet signature
   * Query params: address (wallet address)
   */
  router.get(
    '/nonce',
    asyncHandler(async (req: Request, res: Response) => {
      const { address } = req.query;

      if (!address || typeof address !== 'string') {
        res.status(400).json({ error: 'address query parameter required' });
        return;
      }

      // Validate address format (basic check)
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        res.status(400).json({ error: 'Invalid Ethereum address format' });
        return;
      }

      const nonce = nonceStore.generate(address);
      
      // Create SIWE message for the client to sign
      const message = createSiweMessage(address, nonce);

      res.json({
        nonce,
        message,
        expiresIn: AUTH_CONFIG.NONCE_EXPIRES_MS,
      });
    })
  );

  /**
   * POST /api/auth/verify
   * Verify signature and return JWT token
   * Body: { message, signature, address }
   */
  router.post(
    '/verify',
    asyncHandler(async (req: Request, res: Response) => {
      const { message, signature, address, inviteCode } = req.body;

      if (!message || !signature || !address) {
        res.status(400).json({ error: 'message, signature, and address required' });
        return;
      }

      // Validate address format
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        res.status(400).json({ error: 'Invalid Ethereum address format' });
        return;
      }

      // Extract nonce from the SIWE message
      const nonceMatch = message.match(/Nonce: ([a-f0-9-]+)/i);
      if (!nonceMatch) {
        res.status(400).json({ error: 'Invalid message format: nonce not found' });
        return;
      }
      const nonce = nonceMatch[1];

      // Verify nonce is valid and not expired
      if (!nonceStore.verify(nonce, address)) {
        res.status(401).json({ error: 'Invalid or expired nonce' });
        return;
      }

      // Verify the signature
      const result = await verifySiweSignature(message, signature, nonce);

      if (!result.valid || !result.address) {
        // Invalidate the nonce since verification failed
        nonceStore.invalidate(nonce);
        res.status(401).json({ error: result.error || 'Signature verification failed' });
        return;
      }

      // Verify the recovered address matches
      if (result.address.toLowerCase() !== address.toLowerCase()) {
        res.status(401).json({ error: 'Address mismatch' });
        return;
      }

      // Check if player exists
      let player = await playerRepository.findByWallet(address);
      let isNewPlayer = false;

      if (!player) {
        // Register new player
        const registerResult = await gameService.registerPlayer(address, inviteCode);
        player = registerResult.player;
        isNewPlayer = true;
      }

      // Generate JWT token
      const token = generateToken(address, player.id);

      // Log login activity
      analyticsService.logActivity(player.id, 'login', { isNewPlayer });

      res.json({
        token,
        player,
        isNewPlayer,
        expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN_SECONDS,
      });
    })
  );

  /**
   * GET /api/auth/session
   * Get current session info (requires valid JWT)
   */
  router.get(
    '/session',
    asyncHandler(async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;

      if (!authHeader) {
        res.status(401).json({ error: 'Authorization header required' });
        return;
      }

      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer') {
        res.status(401).json({ error: 'Invalid authorization format' });
        return;
      }

      const token = parts[1];
      const payload = verifyToken(token);

      if (!payload) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }

      // Get fresh player data
      const player = await playerRepository.findByWallet(payload.walletAddress);

      if (!player) {
        res.status(404).json({ error: 'Player not found' });
        return;
      }

      res.json({
        walletAddress: payload.walletAddress,
        playerId: payload.playerId,
        player,
        tokenExp: payload.exp,
      });
    })
  );

  /**
   * POST /api/auth/refresh
   * Refresh JWT token (optional - for extending sessions)
   */
  router.post(
    '/refresh',
    asyncHandler(async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization;

      if (!authHeader) {
        res.status(401).json({ error: 'Authorization header required' });
        return;
      }

      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer') {
        res.status(401).json({ error: 'Invalid authorization format' });
        return;
      }

      const token = parts[1];
      const payload = verifyToken(token);

      if (!payload) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }

      // Generate new token
      const newToken = generateToken(payload.walletAddress, payload.playerId);

      res.json({
        token: newToken,
        expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN_SECONDS,
      });
    })
  );

  return router;
}
