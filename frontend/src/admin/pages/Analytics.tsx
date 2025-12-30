import { useState, useEffect } from 'react';
import { useAdminApi, type OverviewStats, type HistoryData } from '../hooks/useAdminApi';
import { SimpleLineChart, SimpleBarChart } from '../components/Charts';

export function Analytics() {
  const { getOverview, getHistory, exportCSV, loading } = useAdminApi();
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [days, setDays] = useState(30);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadData();
  }, [days]);

  const loadData = async () => {
    try {
      const [overviewData, historyData] = await Promise.all([
        getOverview(),
        getHistory(days),
      ]);
      setOverview(overviewData);
      setHistory(historyData);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    }
  };

  const handleExport = async (type: string) => {
    setExporting(true);
    try {
      await exportCSV(type);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="page-loading">
        <div className="spinner"></div>
        <p>Loading analytics...</p>
      </div>
    );
  }

  if (!overview) return null;

  // Prepare data
  const retentionData = [
    { name: 'D1', value: overview.retention.d1 || 0, fill: '#00ff88' },
    { name: 'D7', value: overview.retention.d7 || 0, fill: '#00aaff' },
    { name: 'D30', value: overview.retention.d30 || 0, fill: '#ff8800' },
  ];

  const locationData = Object.entries(overview.playersByLocation).map(([name, value]) => ({
    name,
    value,
  }));

  const classData = Object.entries(overview.playersByClass).map(([name, value]) => ({
    name: name === 'NO_CLASS' ? 'None' : name,
    value,
  }));

  return (
    <div className="analytics-page">
      <div className="page-header">
        <h1>Analytics</h1>
        <div className="header-actions">
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value))}
            className="period-select"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button onClick={loadData} className="btn btn-refresh" disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {/* Export Section */}
      <section className="export-section">
        <h2>Export Data</h2>
        <div className="export-buttons">
          <button 
            onClick={() => handleExport('players')} 
            className="btn btn-export"
            disabled={exporting}
          >
            Export Players CSV
          </button>
          <button 
            onClick={() => handleExport('analytics')} 
            className="btn btn-export"
            disabled={exporting}
          >
            Export Analytics CSV
          </button>
        </div>
      </section>

      {/* Key Metrics */}
      <section className="metrics-section">
        <h2>Key Metrics</h2>
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-label">Total Players</div>
            <div className="metric-value">{overview.totalPlayers}</div>
            <div className={`metric-change ${overview.growthRate.weekly >= 0 ? 'positive' : 'negative'}`}>
              {overview.growthRate.weekly >= 0 ? '+' : ''}{overview.growthRate.weekly}% this week
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">DAU</div>
            <div className="metric-value">{overview.dau}</div>
            <div className="metric-subtitle">
              {overview.totalPlayers > 0 
                ? `${((overview.dau / overview.totalPlayers) * 100).toFixed(1)}% of total`
                : '-'}
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">WAU</div>
            <div className="metric-value">{overview.wau}</div>
            <div className="metric-subtitle">
              {overview.totalPlayers > 0 
                ? `${((overview.wau / overview.totalPlayers) * 100).toFixed(1)}% of total`
                : '-'}
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-label">MAU</div>
            <div className="metric-value">{overview.mau}</div>
            <div className="metric-subtitle">
              {overview.totalPlayers > 0 
                ? `${((overview.mau / overview.totalPlayers) * 100).toFixed(1)}% of total`
                : '-'}
            </div>
          </div>
        </div>
      </section>

      {/* Growth Charts */}
      <section className="charts-section">
        <h2>Growth</h2>
        <div className="charts-row">
          <div className="chart-card">
            {history && (
              <SimpleLineChart
                data={history.dailyNewPlayers}
                title={`New Players (${days} days)`}
              />
            )}
          </div>
          <div className="chart-card">
            {history && (
              <SimpleLineChart
                data={history.dailyDAU}
                title={`Daily Active Users (${days} days)`}
              />
            )}
          </div>
        </div>
      </section>

      {/* Retention */}
      <section className="retention-section">
        <h2>Retention</h2>
        <div className="retention-grid">
          <div className="retention-card">
            <div className="retention-label">D1 Retention</div>
            <div className="retention-value">
              {overview.retention.d1 !== null ? `${overview.retention.d1.toFixed(1)}%` : 'N/A'}
            </div>
            <div className="retention-desc">Players returning next day</div>
          </div>
          <div className="retention-card">
            <div className="retention-label">D7 Retention</div>
            <div className="retention-value">
              {overview.retention.d7 !== null ? `${overview.retention.d7.toFixed(1)}%` : 'N/A'}
            </div>
            <div className="retention-desc">Players active on day 7</div>
          </div>
          <div className="retention-card">
            <div className="retention-label">D30 Retention</div>
            <div className="retention-value">
              {overview.retention.d30 !== null ? `${overview.retention.d30.toFixed(1)}%` : 'N/A'}
            </div>
            <div className="retention-desc">Players active on day 30</div>
          </div>
        </div>
        <div className="chart-card">
          <SimpleBarChart
            data={retentionData}
            title="Retention Overview"
            dataKey="value"
            xKey="name"
          />
        </div>
      </section>

      {/* Progression */}
      <section className="progression-section">
        <h2>Player Progression</h2>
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
            <SimpleBarChart
              data={classData}
              title="Players by Class"
              dataKey="value"
              xKey="name"
            />
          </div>
        </div>

        {/* Funnel */}
        <div className="funnel-section">
          <h3>Progression Funnel</h3>
          <div className="funnel-steps">
            <div className="funnel-step">
              <div className="funnel-step-label">Registered</div>
              <div className="funnel-step-value">{overview.totalPlayers}</div>
              <div className="funnel-step-percent">100%</div>
            </div>
            <div className="funnel-arrow">→</div>
            <div className="funnel-step">
              <div className="funnel-step-label">Selected Class</div>
              <div className="funnel-step-value">
                {overview.totalPlayers - (overview.playersByClass.NO_CLASS || 0)}
              </div>
              <div className="funnel-step-percent">
                {overview.totalPlayers > 0 
                  ? `${(((overview.totalPlayers - (overview.playersByClass.NO_CLASS || 0)) / overview.totalPlayers) * 100).toFixed(0)}%`
                  : '0%'}
              </div>
            </div>
            <div className="funnel-arrow">→</div>
            <div className="funnel-step">
              <div className="funnel-step-label">Reached L1+</div>
              <div className="funnel-step-value">
                {overview.totalPlayers - (overview.playersByLocation.L0 || 0)}
              </div>
              <div className="funnel-step-percent">
                {overview.totalPlayers > 0 
                  ? `${(((overview.totalPlayers - (overview.playersByLocation.L0 || 0)) / overview.totalPlayers) * 100).toFixed(0)}%`
                  : '0%'}
              </div>
            </div>
            <div className="funnel-arrow">→</div>
            <div className="funnel-step highlight">
              <div className="funnel-step-label">Got WL</div>
              <div className="funnel-step-value">{overview.playersWithWL}</div>
              <div className="funnel-step-percent">
                {overview.totalPlayers > 0 
                  ? `${((overview.playersWithWL / overview.totalPlayers) * 100).toFixed(0)}%`
                  : '0%'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Invite Stats */}
      <section className="invite-stats-section">
        <h2>Invite System</h2>
        <div className="invite-stats-grid">
          <div className="invite-stat">
            <div className="invite-stat-label">Total Invites Used</div>
            <div className="invite-stat-value">{overview.invites.total}</div>
          </div>
          <div className="invite-stat">
            <div className="invite-stat-label">Activated (Selected Class)</div>
            <div className="invite-stat-value">{overview.invites.activated}</div>
          </div>
          <div className="invite-stat">
            <div className="invite-stat-label">Activation Rate</div>
            <div className="invite-stat-value">
              {overview.invites.total > 0 
                ? `${((overview.invites.activated / overview.invites.total) * 100).toFixed(1)}%`
                : 'N/A'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
