import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { mainnet, sepolia, polygon, arbitrum, optimism } from 'viem/chains';

// Get WalletConnect project ID from env or use placeholder
const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || 'YOUR_PROJECT_ID';

export const config = getDefaultConfig({
  appName: 'FORMLAND',
  projectId,
  chains: [mainnet, sepolia, polygon, arbitrum, optimism],
});
