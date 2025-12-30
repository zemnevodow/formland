/**
 * Auth module exports
 */

export { AUTH_CONFIG } from './config';
export { nonceStore } from './nonce';
export { generateToken, verifyToken, decodeToken, JWTPayload } from './jwt';
export {
  createSiweMessage,
  verifySiweSignature,
  verifySimpleSignature,
  createSimpleMessage,
} from './signature';
export {
  requireAuth,
  optionalAuth,
  requireSamePlayer,
  requireAdmin,
  AuthenticatedRequest,
} from './middleware';
