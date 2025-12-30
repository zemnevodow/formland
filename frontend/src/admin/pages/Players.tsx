import { useState, useEffect, useCallback } from 'react';
import { useAdminApi, type Player, type PlayerFilters } from '../hooks/useAdminApi';
import { PlayerTable } from '../components/PlayerTable';

export function Players() {
  const { getPlayers, grantWhitelist, revokeWhitelist, banPlayer, unbanPlayer, loading, error } = useAdminApi();
  const [players, setPlayers] = useState<Player[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<PlayerFilters>({
    page: 1,
    limit: 20,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const loadPlayers = useCallback(async () => {
    try {
      const result = await getPlayers(filters);
      setPlayers(result.players);
      setTotal(result.total);
      setPage(result.page);
      setTotalPages(result.totalPages);
    } catch (err) {
      console.error('Failed to load players:', err);
    }
  }, [filters, getPlayers]);

  useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  const handleFilterChange = (key: string, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: 1, // Reset to first page on filter change
    }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleGrantWL = async (id: string) => {
    if (confirm('Grant whitelist to this player?')) {
      await grantWhitelist(id);
      loadPlayers();
    }
  };

  const handleRevokeWL = async (id: string) => {
    if (confirm('Revoke whitelist from this player?')) {
      await revokeWhitelist(id);
      loadPlayers();
    }
  };

  const handleBan = async (id: string) => {
    const reason = prompt('Enter ban reason (optional):');
    if (reason !== null) {
      await banPlayer(id, reason || undefined);
      loadPlayers();
    }
  };

  const handleUnban = async (id: string) => {
    if (confirm('Unban this player?')) {
      await unbanPlayer(id);
      loadPlayers();
    }
  };

  return (
    <div className="players-page">
      <div className="page-header">
        <h1>Players</h1>
        <span className="total-count">{total} total</span>
      </div>

      {/* Filters */}
      <div className="filters-section">
        <div className="filter-row">
          <input
            type="text"
            placeholder="Search by address or ID..."
            value={filters.search || ''}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="filter-input search-input"
          />

          <select
            value={filters.location ?? ''}
            onChange={(e) => handleFilterChange('location', e.target.value ? parseInt(e.target.value) : undefined)}
            className="filter-select"
          >
            <option value="">All Locations</option>
            {[0, 1, 2, 3, 4, 5].map((l) => (
              <option key={l} value={l}>L{l}</option>
            ))}
          </select>

          <select
            value={filters.class || ''}
            onChange={(e) => handleFilterChange('class', e.target.value || undefined)}
            className="filter-select"
          >
            <option value="">All Classes</option>
            <option value="FISHER">Fisher</option>
            <option value="BREWER">Brewer</option>
            <option value="MINER">Miner</option>
          </select>

          <select
            value={filters.macroState || ''}
            onChange={(e) => handleFilterChange('macroState', e.target.value || undefined)}
            className="filter-select"
          >
            <option value="">All States</option>
            <option value="INIT">Init</option>
            <option value="ACTIVE_LOCATION">Active</option>
            <option value="LOCATION_COMPLETED">Completed</option>
            <option value="WL_GRANTED">WL Granted</option>
          </select>
        </div>

        <div className="filter-row">
          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={filters.hasWL === true}
              onChange={(e) => handleFilterChange('hasWL', e.target.checked ? true : undefined)}
            />
            Has WL
          </label>

          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={filters.isBanned === true}
              onChange={(e) => handleFilterChange('isBanned', e.target.checked ? true : undefined)}
            />
            Banned Only
          </label>

          <select
            value={filters.sortBy || 'createdAt'}
            onChange={(e) => handleFilterChange('sortBy', e.target.value)}
            className="filter-select"
          >
            <option value="createdAt">Sort by Created</option>
            <option value="lastActiveAt">Sort by Last Active</option>
            <option value="currentLocation">Sort by Location</option>
          </select>

          <select
            value={filters.sortOrder || 'desc'}
            onChange={(e) => handleFilterChange('sortOrder', e.target.value)}
            className="filter-select"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>

          <button onClick={loadPlayers} className="btn btn-refresh" disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && <div className="error-message">{error}</div>}

      {/* Table */}
      <PlayerTable
        players={players}
        onGrantWL={handleGrantWL}
        onRevokeWL={handleRevokeWL}
        onBan={handleBan}
        onUnban={handleUnban}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1}
            className="btn-page"
          >
            Previous
          </button>
          <span className="page-info">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={page >= totalPages}
            className="btn-page"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
