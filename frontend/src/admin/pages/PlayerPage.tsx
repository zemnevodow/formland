import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAdminApi } from '../hooks/useAdminApi';

export function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getPlayer, grantWhitelist, revokeWhitelist, banPlayer, unbanPlayer, loading, error } = useAdminApi();
  const [player, setPlayer] = useState<any>(null);

  useEffect(() => {
    if (id) {
      loadPlayer();
    }
  }, [id]);

  const loadPlayer = async () => {
    try {
      const data = await getPlayer(id!);
      setPlayer(data);
    } catch (err) {
      console.error('Failed to load player:', err);
    }
  };

  const handleGrantWL = async () => {
    if (confirm('Grant whitelist to this player?')) {
      await grantWhitelist(id!);
      loadPlayer();
    }
  };

  const handleRevokeWL = async () => {
    if (confirm('Revoke whitelist from this player?')) {
      await revokeWhitelist(id!);
      loadPlayer();
    }
  };

  const handleBan = async () => {
    const reason = prompt('Enter ban reason (optional):');
    if (reason !== null) {
      await banPlayer(id!, reason || undefined);
      loadPlayer();
    }
  };

  const handleUnban = async () => {
    if (confirm('Unban this player?')) {
      await unbanPlayer(id!);
      loadPlayer();
    }
  };

  if (loading && !player) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading player...</p>
      </div>
    );
  }

  if (error && !player) {
    return (
      <div className="page-error">
        <p className="error">{error}</p>
        <button onClick={() => navigate('/admin/players')} className="btn">Back to Players</button>
      </div>
    );
  }

  if (!player) return null;

  const formatDate = (dateStr: string) => new Date(dateStr).toLocaleString();

  return (
    <div className="player-page">
      <div className="page-header">
        <button onClick={() => navigate('/admin/players')} className="btn-back">
          ← Back
        </button>
        <h1>Player Details</h1>
      </div>

      {/* Basic Info */}
      <section className="detail-section">
        <h2>Basic Information</h2>
        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">Wallet Address</span>
            <span className="detail-value address-full">{player.walletAddress}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Player ID</span>
            <span className="detail-value">{player.id}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Class</span>
            <span className={`detail-value class-badge ${player.playerClass?.toLowerCase() || 'none'}`}>
              {player.playerClass || 'Not selected'}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Created</span>
            <span className="detail-value">{formatDate(player.createdAt)}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Last Active</span>
            <span className="detail-value">{formatDate(player.lastActiveAt)}</span>
          </div>
        </div>
      </section>

      {/* Game Progress */}
      <section className="detail-section">
        <h2>Game Progress</h2>
        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">Current Location</span>
            <span className="detail-value">L{player.currentLocation}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Location Phase</span>
            <span className="detail-value">{player.locationPhase}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Macro State</span>
            <span className={`detail-value state-badge ${player.macroState.toLowerCase()}`}>
              {player.macroState.replace('_', ' ')}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Task Houses Completed</span>
            <span className="detail-value">{player.taskHousesCompleted}/4</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Legendary Minted</span>
            <span className="detail-value">{player.legendaryMinted ? 'Yes' : 'No'}</span>
          </div>
        </div>
      </section>

      {/* Status */}
      <section className="detail-section">
        <h2>Status</h2>
        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">Whitelist</span>
            <span className={`detail-value wl-badge ${player.wlGranted ? 'granted' : ''}`}>
              {player.wlGranted ? 'Granted' : 'Not granted'}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Ban Status</span>
            <span className={`detail-value ban-badge ${player.isBanned ? 'banned' : ''}`}>
              {player.isBanned ? `Banned: ${player.bannedReason || 'No reason'}` : 'Not banned'}
            </span>
          </div>
        </div>
      </section>

      {/* Referral Info */}
      <section className="detail-section">
        <h2>Referral Information</h2>
        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">Invite Code</span>
            <span className="detail-value code">{player.inviteCode || 'None'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Invited By</span>
            <span className="detail-value">
              {player.invitedBy ? player.invitedBy.walletAddress : 'None'}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Players Invited</span>
            <span className="detail-value">{player._count?.invitedPlayers || 0}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">NFTs Owned</span>
            <span className="detail-value">{player._count?.nfts || 0}</span>
          </div>
        </div>
      </section>

      {/* Resources */}
      {player.resources && player.resources.length > 0 && (
        <section className="detail-section">
          <h2>Resources</h2>
          <div className="resources-list">
            {player.resources.map((r: any) => (
              <div key={r.resourceType} className="resource-item">
                <span className="resource-type">{r.resourceType}</span>
                <span className="resource-amount">{r.amount}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Activity Log */}
      {player.activities && player.activities.length > 0 && (
        <section className="detail-section">
          <h2>Recent Activity</h2>
          <div className="activity-list">
            {player.activities.slice(0, 20).map((a: any) => (
              <div key={a.id} className="activity-item">
                <span className="activity-action">{a.action}</span>
                <span className="activity-time">{formatDate(a.timestamp)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Actions */}
      <section className="detail-section actions-section">
        <h2>Admin Actions</h2>
        <div className="action-buttons">
          {!player.wlGranted ? (
            <button onClick={handleGrantWL} className="btn btn-grant" disabled={loading}>
              Grant Whitelist
            </button>
          ) : (
            <button onClick={handleRevokeWL} className="btn btn-revoke" disabled={loading}>
              Revoke Whitelist
            </button>
          )}

          {!player.isBanned ? (
            <button onClick={handleBan} className="btn btn-ban" disabled={loading}>
              Ban Player
            </button>
          ) : (
            <button onClick={handleUnban} className="btn btn-unban" disabled={loading}>
              Unban Player
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
