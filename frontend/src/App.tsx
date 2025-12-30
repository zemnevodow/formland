import { useState, useEffect, useRef, useCallback } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import '@rainbow-me/rainbowkit/styles.css';
import {
  RainbowKitProvider,
  ConnectButton,
  darkTheme,
} from '@rainbow-me/rainbowkit';
import { WagmiProvider, useAccount, useSignMessage, useDisconnect } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { config } from './wagmi';
import { 
  getAuthState, 
  checkSession, 
  clearAuth,
  setInviteCode,
  setAuthState,
} from './authAdapter';
import Game from './components/Game';
import { AdminApp } from './admin/AdminApp';
import './App.css';

const queryClient = new QueryClient();

type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated' | 'signing';

// API URL
const API_URL = import.meta.env.VITE_API_URL || '';

function GameContent() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { disconnect } = useDisconnect();
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [inviteCode, setInviteCodeLocal] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  // Track if we've already attempted sign-in for this address
  const signInAttemptedRef = useRef<string | null>(null);

  // Handle invite code
  const handleInviteCodeChange = (code: string) => {
    setInviteCodeLocal(code);
    setInviteCode(code || null);
  };

  // Sign in with SIWE
  const handleSignIn = useCallback(async (walletAddress: string) => {
    // Prevent duplicate sign-in attempts
    if (signInAttemptedRef.current === walletAddress) {
      return;
    }
    signInAttemptedRef.current = walletAddress;

    setAuthStatus('signing');
    setError(null);

    try {
      // 1. Get nonce from server
      const nonceRes = await fetch(`${API_URL}/api/auth/nonce?address=${walletAddress}`);
      if (!nonceRes.ok) {
        throw new Error('Failed to get nonce');
      }
      const { message } = await nonceRes.json();

      // 2. Sign the message
      const signature = await signMessageAsync({ message, account: walletAddress as `0x${string}` });

      // 3. Verify signature and get token
      const verifyRes = await fetch(`${API_URL}/api/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          signature,
          address: walletAddress,
          inviteCode: inviteCode || undefined,
        }),
      });

      if (!verifyRes.ok) {
        const errData = await verifyRes.json();
        throw new Error(errData.error || 'Verification failed');
      }

      const data = await verifyRes.json();

      // 4. Store auth state
      setAuthState({
        token: data.token,
        playerId: data.player.id,
        walletAddress: walletAddress.toLowerCase(),
        player: data.player,
      });

      localStorage.setItem('formland_token', data.token);
      localStorage.setItem('formland_playerId', data.player.id);
      localStorage.setItem('formland_wallet', walletAddress.toLowerCase());

      setAuthStatus('authenticated');
      console.log('Sign in successful!', data);
    } catch (err: any) {
      console.error('Sign in error:', err);
      // Reset attempt tracker so user can retry
      signInAttemptedRef.current = null;
      
      // Check if user rejected the signature
      if (err.message?.includes('User rejected') || err.code === 4001) {
        setError('Signature rejected. Please try again.');
        disconnect();
        setAuthStatus('unauthenticated');
      } else {
        setError(err.message || 'Sign in failed');
        setAuthStatus('unauthenticated');
      }
    }
  }, [signMessageAsync, inviteCode, disconnect]);

  // Check existing session on mount
  useEffect(() => {
    const checkAuth = async () => {
      const savedWallet = localStorage.getItem('formland_wallet');
      const savedToken = localStorage.getItem('formland_token');
      
      if (!savedToken || !savedWallet) {
        setAuthStatus('unauthenticated');
        return;
      }

      // If connected address doesn't match saved, clear auth
      if (address && savedWallet && address.toLowerCase() !== savedWallet.toLowerCase()) {
        clearAuth();
        setAuthStatus('unauthenticated');
        return;
      }

      const isValid = await checkSession();
      if (isValid) {
        // Mark as already signed in for this address
        signInAttemptedRef.current = savedWallet.toLowerCase();
        setAuthStatus('authenticated');
      } else {
        clearAuth();
        setAuthStatus('unauthenticated');
      }
    };
    
    checkAuth();
  }, [address]);

  // Auto sign-in when wallet connects
  useEffect(() => {
    if (
      isConnected && 
      address && 
      authStatus === 'unauthenticated' &&
      signInAttemptedRef.current !== address.toLowerCase()
    ) {
      // Small delay to ensure wallet is fully ready
      const timer = setTimeout(() => {
        handleSignIn(address);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isConnected, address, authStatus, handleSignIn]);

  // Reset when disconnected
  useEffect(() => {
    if (!isConnected && authStatus !== 'loading') {
      clearAuth();
      signInAttemptedRef.current = null;
      setAuthStatus('unauthenticated');
      setError(null);
    }
  }, [isConnected, authStatus]);

  const authState = getAuthState();
  const isAuthenticated = authStatus === 'authenticated' && authState.playerId;
  const isSigning = authStatus === 'signing';

  console.log('App state:', { isConnected, address, authStatus, isAuthenticated });

  // Retry sign-in after error
  const handleRetry = () => {
    if (address) {
      signInAttemptedRef.current = null;
      setError(null);
      handleSignIn(address);
    }
  };

  return (
    <div className="container">
      <h1>FORMLAND</h1>
      
      {!isAuthenticated ? (
        <div className="section">
          <h2>Welcome to FORMLAND</h2>
          
          <div className="connect-section">
            {/* Invite code input - shown before connecting */}
            {!isConnected && (
              <div className="invite-input-container">
                <input
                  type="text"
                  placeholder="Invite Code (optional)"
                  value={inviteCode}
                  onChange={(e) => handleInviteCodeChange(e.target.value)}
                  className="invite-input"
                />
              </div>
            )}
            
            {/* RainbowKit Connect Button */}
            <div className="connect-button-container">
              <ConnectButton />
            </div>
            
            {/* Signing status */}
            {isSigning && (
              <div className="signing-status">
                <div className="spinner"></div>
                <p>Please sign the message in your wallet...</p>
              </div>
            )}
            
            {/* Error with retry button */}
            {error && (
              <div className="error-section">
                <p className="error">{error}</p>
                <button className="btn retry-btn" onClick={handleRetry}>
                  Try Again
                </button>
              </div>
            )}
            
            {/* Hints */}
            <p className="hint">
              {!isConnected 
                ? 'Connect your wallet to get started.'
                : isSigning 
                  ? 'Signing is free and proves you own this wallet.'
                  : 'Connected! Waiting for signature...'}
            </p>
          </div>
        </div>
      ) : (
        <Game 
          playerId={authState.playerId!}
          onDisconnect={() => {
            clearAuth();
            signInAttemptedRef.current = null;
            setAuthStatus('unauthenticated');
            disconnect();
          }}
        />
      )}
    </div>
  );
}

function AppContent() {
  // Using location for potential future routing logic
  useLocation();

  return (
    <RainbowKitProvider
      theme={darkTheme({
        accentColor: '#00ff88',
        accentColorForeground: 'black',
        borderRadius: 'medium',
      })}
    >
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<GameContent />} />
      </Routes>
    </RainbowKitProvider>
  );
}

function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AppContent />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
