import { Link } from 'react-router-dom';
import type { Player } from '../hooks/useAdminApi';

interface PlayerTableProps {
  players: Player[];
  onGrantWL?: (id: string) => void;
  onRevokeWL?: (id: string) => void;
  onBan?: (id: string) => void;
  onUnban?: (id: string) => void;
}

export function PlayerTable({ players, onGrantWL, onRevokeWL, onBan, onUnban }: PlayerTableProps) {
  const formatAddress = (address: string) => 
    `${address.slice(0, 6)}...${address.slice(-4)}`;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString();
  };

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Address</th>
            <th>Class</th>
            <th>Location</th>
            <th>State</th>
            <th>WL</th>
            <th>Banned</th>
            <th>Invites</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {players.length === 0 ? (
            <tr>
              <td colSpan={9} className="empty-row">No players found</td>
            </tr>
          ) : (
            players.map((player) => (
              <tr key={player.id} className={player.isBanned ? 'banned-row' : ''}>
                <td>
                  <Link to={`/admin/players/${player.id}`} className="address-link">
                    {formatAddress(player.walletAddress)}
                  </Link>
                </td>
                <td>
                  <span className={`class-badge ${player.playerClass?.toLowerCase() || 'none'}`}>
                    {player.playerClass || '-'}
                  </span>
                </td>
                <td>L{player.currentLocation}</td>
                <td>
                  <span className={`state-badge ${player.macroState.toLowerCase()}`}>
                    {player.macroState.replace('_', ' ')}
                  </span>
                </td>
                <td>
                  <span className={`wl-badge ${player.wlGranted ? 'granted' : ''}`}>
                    {player.wlGranted ? 'Yes' : 'No'}
                  </span>
                </td>
                <td>
                  <span className={`ban-badge ${player.isBanned ? 'banned' : ''}`}>
                    {player.isBanned ? 'Banned' : '-'}
                  </span>
                </td>
                <td>{player._count?.invitedPlayers || 0}</td>
                <td>{formatDate(player.createdAt)}</td>
                <td className="actions-cell">
                  <Link to={`/admin/players/${player.id}`} className="btn-action btn-view">
                    View
                  </Link>
                  {!player.wlGranted && onGrantWL && (
                    <button 
                      className="btn-action btn-grant"
                      onClick={() => onGrantWL(player.id)}
                    >
                      WL
                    </button>
                  )}
                  {player.wlGranted && onRevokeWL && (
                    <button 
                      className="btn-action btn-revoke"
                      onClick={() => onRevokeWL(player.id)}
                    >
                      Revoke
                    </button>
                  )}
                  {!player.isBanned && onBan && (
                    <button 
                      className="btn-action btn-ban"
                      onClick={() => onBan(player.id)}
                    >
                      Ban
                    </button>
                  )}
                  {player.isBanned && onUnban && (
                    <button 
                      className="btn-action btn-unban"
                      onClick={() => onUnban(player.id)}
                    >
                      Unban
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
