/**
 * Auth configuration
 */
export const AUTH_CONFIG = {
  // JWT settings
  JWT_SECRET: process.env.JWT_SECRET || 'formland-dev-secret-change-in-production',
  JWT_EXPIRES_IN_SECONDS: 7 * 24 * 60 * 60, // 7 days in seconds
  
  // Nonce settings
  NONCE_EXPIRES_MS: 5 * 60 * 1000, // 5 minutes
  
  // SIWE message settings
  SIWE_DOMAIN: process.env.SIWE_DOMAIN || 'localhost',
  SIWE_URI: process.env.SIWE_URI || 'http://localhost:3000',
  SIWE_STATEMENT: 'Sign in to FORMLAND',
  SIWE_VERSION: '1',
  SIWE_CHAIN_ID: 1, // Ethereum mainnet, can be changed
};
