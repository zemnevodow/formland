import { useState } from 'react';
import type { InviteStats, Player } from '../api';
import * as api from '../api';

interface InviteSectionProps {
  playerId: string;
  stats: InviteStats;
  onLog: (message: string, type: 'info' | 'success' | 'error') => void;
}

export default function InviteSection({ playerId, stats, onLog }: InviteSectionProps) {
  const [showInvited, setShowInvited] = useState(false);
  const [invitedPlayers, setInvitedPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(false);

  const copyInviteCode = () => {
    navigator.clipboard.writeText(stats.inviteCode).then(() => {
      onLog(`Invite code copied: ${stats.inviteCode}`, 'success');
    }).catch(() => {
      onLog('Failed to copy invite code', 'error');
    });
  };

  const toggleInvitedPlayers = async () => {
    if (showInvited) {
      setShowInvited(false);
      return;
    }

    setLoading(true);
    try {
      const result = await api.getInvitedPlayers(playerId);
      setInvitedPlayers(result.invited);
      setShowInvited(true);
    } catch (err: any) {
      onLog(`Error loading invited players: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section">
      <h2>Invite Friends</h2>
      
      <div className="invite-code-container">
        <span className="label">Your Invite Code:</span>
        <code className="invite-code">{stats.inviteCode}</code>
        <button className="btn small secondary" onClick={copyInviteCode}>
          Copy
        </button>
      </div>

      <div className="invite-stats">
        <div className="status-item">
          <div className="label">Invited</div>
          <div className="value">{stats.totalInvited}</div>
        </div>
        <div className="status-item">
          <div className="label">Activated</div>
          <div className="value">{stats.activated}</div>
        </div>
        <div className="status-item">
          <div className="label">Reached L1</div>
          <div className="value">{stats.reachedL1}</div>
        </div>
        <div className="status-item">
          <div className="label">Got WL</div>
          <div className="value">{stats.gotWL}</div>
        </div>
      </div>

      <button 
        className="btn small" 
        onClick={toggleInvitedPlayers}
        disabled={loading}
      >
        {loading ? 'Loading...' : showInvited ? 'Hide Invited' : 'View Invited Players'}
      </button>

      {showInvited && (
        <div className="invited-players">
          {invitedPlayers.length === 0 ? (
            <p className="hint">No players invited yet. Share your code!</p>
          ) : (
            <table className="invited-table">
              <thead>
                <tr>
                  <th>Wallet</th>
                  <th>Status</th>
                  <th>Location</th>
                  <th>WL</th>
                </tr>
              </thead>
              <tbody>
                {invitedPlayers.map(p => (
                  <tr key={p.id}>
                    <td>{p.walletAddress.slice(0, 10)}...</td>
                    <td>{p.activated ? 'Active' : 'Pending'}</td>
                    <td>L{p.currentLocation}</td>
                    <td>{p.wlGranted ? 'Yes' : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
