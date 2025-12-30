import jwt, { SignOptions, Secret } from 'jsonwebtoken';
import { AUTH_CONFIG } from './config';

/**
 * JWT Payload
 */
export interface JWTPayload {
  walletAddress: string;
  playerId: string;
  iat?: number;
  exp?: number;
}

/**
 * Generate a JWT token
 */
export function generateToken(walletAddress: string, playerId: string): string {
  const payload: JWTPayload = {
    walletAddress: walletAddress.toLowerCase(),
    playerId,
  };

  const options: SignOptions = {
    expiresIn: AUTH_CONFIG.JWT_EXPIRES_IN_SECONDS,
  };

  return jwt.sign(payload, AUTH_CONFIG.JWT_SECRET as Secret, options);
}

/**
 * Verify a JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, AUTH_CONFIG.JWT_SECRET) as JWTPayload;
    return decoded;
  } catch (err) {
    return null;
  }
}

/**
 * Decode a JWT token without verification (for debugging)
 */
export function decodeToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    return decoded;
  } catch (err) {
    return null;
  }
}
