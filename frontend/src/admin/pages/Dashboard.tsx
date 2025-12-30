import { useState, useEffect } from 'react';
import { useAdminApi, type OverviewStats, type HistoryData } from '../hooks/useAdminApi';
import { StatsCard } from '../components/StatsCard';
import { SimpleLineChart, SimpleBarChart, SimplePieChart } from '../components/Charts';

export function Dashboard() {
  const { getOverview, getHistory, getTopReferrers, loading, error } = useAdminApi();
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [topReferrers, setTopReferrers] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [overviewData, historyData, referrersData] = await Promise.all([
        getOverview(),
        getHistory(30),
        getTopReferrers(5),
      ]);
      setOverview(overviewData);
      setHistory(historyData);
      setTopReferrers(referrersData);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  if (loading && !overview) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="page-error">
        <p className="error">{error}</p>
        <button onClick={loadData} className="btn">Retry</button>
      </div>
    );
  }

  if (!overview) return null;

  // Prepare chart data
  const locationData = Object.entries(overview.playersByLocation).map(([name, value]) => ({
    name,
    value,
  }));

  const classData = Object.entries(overview.playersByClass)
    .filter(([name]) => name !== 'NO_CLASS')
    .map(([name, value]) => ({
      name,
      value,
    }));

  const retentionData = [
    { name: 'D1', value: overview.retention.d1 || 0 },
    { name: 'D7', value: overview.retention.d7 || 0 },
    { name: 'D30', value: overview.retention.d30 || 0 },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <button onClick={loadData} className="btn btn-refresh" disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <StatsCard
          title="Total Players"
          value={overview.totalPlayers}
          change={overview.growthRate.weekly}
          icon="👥"
        />
        <StatsCard
          title="DAU"
          value={overview.dau}
          subtitle={`WAU: ${overview.wau} / MAU: ${overview.mau}`}
          icon="📈"
        />
        <StatsCard
          title="New Today"
          value={overview.newToday}
          subtitle={`Week: ${overview.newThisWeek}`}
          change={overview.growthRate.daily}
          icon="🆕"
        />
        <StatsCard
          title="Whitelist"
          value={overview.playersWithWL}
          subtitle={`${((overview.playersWithWL / overview.totalPlayers) * 100 || 0).toFixed(1)}% of total`}
          icon="✅"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="charts-row">
        <div className="chart-card">
          {history && (
            <SimpleLineChart
              data={history.dailyNewPlayers}
              title="New Players (30 days)"
            />
          )}
        </div>
        <div className="chart-card">
          {history && (
            <SimpleLineChart
              data={history.dailyDAU}
              title="Daily Active Users (30 days)"
            />
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="charts-row">
        <div className="chart-card">
          <SimpleBarChart
            data={locationData}
            title="Players by Location"
            dataKey="value"
            xKey="name"
          />
        </div>
        <div className="chart-card">
          <SimplePieChart
            data={classData}
            title="Players by Class"
          />
        </div>
      </div>

      {/* Charts Row 3 */}
      <div className="charts-row">
        <div className="chart-card">
          <SimpleBarChart
            data={retentionData}
            title="Retention"
            dataKey="value"
            xKey="name"
          />
        </div>
        <div className="chart-card">
          <h3 className="chart-title">Top Referrers</h3>
          <div className="referrers-list">
            {topReferrers.length === 0 ? (
              <p className="empty-message">No referrers yet</p>
            ) : (
              <table className="mini-table">
                <thead>
                  <tr>
                    <th>Address</th>
                    <th>Invited</th>
                    <th>WL</th>
                  </tr>
                </thead>
                <tbody>
                  {topReferrers.map((r, i) => (
                    <tr key={i}>
                      <td>{r.walletAddress.slice(0, 6)}...{r.walletAddress.slice(-4)}</td>
                      <td>{r.totalInvited}</td>
                      <td>{r.gotWL}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Invite Stats */}
      <div className="invite-stats-section">
        <h3>Invite System</h3>
        <div className="stats-row">
          <div className="stat-item">
            <span className="stat-label">Total Invites</span>
            <span className="stat-value">{overview.invites.total}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Activated</span>
            <span className="stat-value">{overview.invites.activated}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Activation Rate</span>
            <span className="stat-value">
              {overview.invites.total > 0 
                ? ((overview.invites.activated / overview.invites.total) * 100).toFixed(1) 
                : 0}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
