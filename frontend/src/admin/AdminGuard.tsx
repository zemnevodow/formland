import { type ReactNode } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';

// Admin wallet address (lowercase for comparison)
const ADMIN_WALLET = '0x7dd0b7532be965177599b4d44a223cc491ba649c';

interface AdminGuardProps {
  children: ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const { address, isConnected } = useAccount();

  // Check if connected wallet is the admin wallet
  const isAdmin = address?.toLowerCase() === ADMIN_WALLET;

  // Not connected - show connect button
  if (!isConnected) {
    return (
      <div className="admin-guard">
        <div className="admin-guard-content">
          <h1>Admin Panel</h1>
          <p>Connect your wallet to access the admin panel.</p>
          <div className="connect-button-container">
            <ConnectButton />
          </div>
        </div>
      </div>
    );
  }

  // Connected but not admin wallet - show access denied
  if (!isAdmin) {
    return (
      <div className="admin-guard">
        <div className="admin-guard-content">
          <h1>Access Denied</h1>
          <p className="error">This wallet does not have admin access.</p>
          <p className="wallet-info">Connected: {address}</p>
          <p className="hint">Please connect with the admin wallet.</p>
          <div className="connect-button-container">
            <ConnectButton />
          </div>
        </div>
      </div>
    );
  }

  // Is admin - render children
  return <>{children}</>;
}
