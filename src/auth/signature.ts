import { verifyMessage, getAddress } from 'ethers';
import { SiweMessage } from 'siwe';
import { AUTH_CONFIG } from './config';

/**
 * Create SIWE message for signing
 */
export function createSiweMessage(
  walletAddress: string,
  nonce: string,
  chainId: number = AUTH_CONFIG.SIWE_CHAIN_ID
): string {
  const message = new SiweMessage({
    domain: AUTH_CONFIG.SIWE_DOMAIN,
    address: getAddress(walletAddress), // Checksum address
    statement: AUTH_CONFIG.SIWE_STATEMENT,
    uri: AUTH_CONFIG.SIWE_URI,
    version: AUTH_CONFIG.SIWE_VERSION,
    chainId,
    nonce,
    issuedAt: new Date().toISOString(),
  });

  return message.prepareMessage();
}

/**
 * Verify SIWE signature
 */
export async function verifySiweSignature(
  message: string,
  signature: string,
  expectedNonce: string
): Promise<{ valid: boolean; address: string | null; error?: string }> {
  try {
    const siweMessage = new SiweMessage(message);
    
    // Verify the signature
    const fields = await siweMessage.verify({
      signature,
      nonce: expectedNonce,
    });

    if (!fields.success) {
      return { valid: false, address: null, error: 'Signature verification failed' };
    }

    return { 
      valid: true, 
      address: siweMessage.address.toLowerCase() 
    };
  } catch (err: any) {
    return { 
      valid: false, 
      address: null, 
      error: err.message || 'Invalid signature' 
    };
  }
}

/**
 * Simple signature verification (for personal_sign)
 * Use this as fallback if SIWE is not available
 */
export function verifySimpleSignature(
  message: string,
  signature: string,
  expectedAddress: string
): boolean {
  try {
    const recoveredAddress = verifyMessage(message, signature);
    return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
  } catch (err) {
    return false;
  }
}

/**
 * Create a simple message for signing (fallback)
 */
export function createSimpleMessage(nonce: string): string {
  return `Sign this message to authenticate with FORMLAND.\n\nNonce: ${nonce}\n\nThis request will not trigger a blockchain transaction or cost any gas fees.`;
}
