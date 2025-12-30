import { Request, Response, NextFunction } from 'express';
import { prisma } from '../repositories';

export interface AdminRequest extends Request {
  admin?: {
    id: string;
    walletAddress: string;
    role: string;
  };
  walletAddress?: string;
}

/**
 * Middleware to check if the request is from an admin
 * Checks wallet address from X-Wallet-Address header against Admin table
 */
export async function adminMiddleware(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get wallet address from header
    const walletHeader = req.headers['x-wallet-address'];
    if (!walletHeader || typeof walletHeader !== 'string') {
      res.status(401).json({ error: 'No wallet address provided' });
      return;
    }

    const walletAddress = walletHeader.toLowerCase();

    // Validate wallet address format
    if (!/^0x[a-f0-9]{40}$/i.test(walletAddress)) {
      res.status(401).json({ error: 'Invalid wallet address format' });
      return;
    }

    // Check if wallet is admin
    const admin = await prisma.admin.findUnique({
      where: { walletAddress },
    });

    if (!admin) {
      res.status(403).json({ error: 'Access denied: not an admin' });
      return;
    }

    if (!admin.isActive) {
      res.status(403).json({ error: 'Access denied: admin account is disabled' });
      return;
    }

    // Attach admin info to request
    req.admin = {
      id: admin.id,
      walletAddress: admin.walletAddress,
      role: admin.role,
    };
    req.walletAddress = walletAddress;

    next();
  } catch (error) {
    console.error('[Admin] Middleware error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
}

/**
 * Check if a wallet address is an admin
 */
export async function isAdmin(walletAddress: string): Promise<boolean> {
  const admin = await prisma.admin.findUnique({
    where: { walletAddress: walletAddress.toLowerCase() },
  });
  return admin !== null && admin.isActive;
}
