import { Request, Response, NextFunction } from 'express';
import { verifyToken, JWTPayload } from './jwt';

/**
 * Extended Request with auth info
 */
export interface AuthenticatedRequest extends Request {
  auth?: JWTPayload;
}

/**
 * Auth middleware - requires valid JWT token
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({ error: 'Authorization header required' });
    return;
  }

  // Extract token from "Bearer <token>"
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({ error: 'Invalid authorization format. Use: Bearer <token>' });
    return;
  }

  const token = parts[1];
  const payload = verifyToken(token);

  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Attach auth info to request
  req.auth = payload;
  next();
}

/**
 * Optional auth middleware - attaches auth info if token present, but doesn't require it
 */
export function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    next();
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    next();
    return;
  }

  const token = parts[1];
  const payload = verifyToken(token);

  if (payload) {
    req.auth = payload;
  }

  next();
}

/**
 * Verify the authenticated user matches the player ID in the route
 */
export function requireSamePlayer(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const { playerId } = req.params;
  
  if (!playerId) {
    next();
    return;
  }

  if (req.auth.playerId !== playerId) {
    res.status(403).json({ error: 'Access denied: You can only access your own data' });
    return;
  }

  next();
}

/**
 * Admin middleware (placeholder - implement proper admin check)
 * For now, accepts a hardcoded admin wallet or admin token
 */
const ADMIN_WALLETS = (process.env.ADMIN_WALLETS || '').toLowerCase().split(',').filter(Boolean);

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  // Check if wallet is in admin list
  if (ADMIN_WALLETS.length > 0 && !ADMIN_WALLETS.includes(req.auth.walletAddress.toLowerCase())) {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }

  next();
}
