import { useState, useEffect } from 'react';
import { useAdminApi, type InviteCode } from '../hooks/useAdminApi';

export function Invites() {
  const { getInvites, createPromoCode, error } = useAdminApi();
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [newCode, setNewCode] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadInvites();
  }, []);

  const loadInvites = async () => {
    try {
      const data = await getInvites();
      setInvites(data);
    } catch (err) {
      console.error('Failed to load invites:', err);
    }
  };

  const handleCreate = async () => {
    if (!newCode.trim()) return;
    
    setCreating(true);
    try {
      await createPromoCode(newCode.trim());
      setNewCode('');
      loadInvites();
    } catch (err) {
      console.error('Failed to create promo code:', err);
    } finally {
      setCreating(false);
    }
  };

  const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString();

  const formatAddress = (address: string) => 
    address.startsWith('promo_') ? 'PROMO' : `${address.slice(0, 6)}...${address.slice(-4)}`;

  return (
    <div className="invites-page">
      <div className="page-header">
        <h1>Invite Codes</h1>
        <span className="total-count">{invites.length} codes</span>
      </div>

      {/* Create Promo Code */}
      <section className="create-section">
        <h2>Create Promo Code</h2>
        <div className="create-form">
          <input
            type="text"
            placeholder="Enter promo code..."
            value={newCode}
            onChange={(e) => setNewCode(e.target.value.toUpperCase())}
            className="create-input"
            maxLength={20}
          />
          <button 
            onClick={handleCreate} 
            className="btn btn-create"
            disabled={creating || !newCode.trim()}
          >
            {creating ? 'Creating...' : 'Create'}
          </button>
        </div>
        <p className="create-hint">
          Promo codes can be shared publicly. They are not tied to a specific player.
        </p>
      </section>

      {/* Error */}
      {error && <div className="error-message">{error}</div>}

      {/* Invites Table */}
      <section className="table-section">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Owner</th>
                <th>Total Invited</th>
                <th>Activated</th>
                <th>Reached L1+</th>
                <th>Got WL</th>
                <th>Conversion</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {invites.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-row">No invite codes found</td>
                </tr>
              ) : (
                invites.map((invite) => (
                  <tr key={invite.code}>
                    <td>
                      <span className="code-badge">{invite.code}</span>
                    </td>
                    <td>{formatAddress(invite.ownerAddress)}</td>
                    <td>{invite.totalInvited}</td>
                    <td>{invite.activated}</td>
                    <td>{invite.reachedL1}</td>
                    <td>{invite.gotWL}</td>
                    <td>
                      {invite.totalInvited > 0 
                        ? `${((invite.activated / invite.totalInvited) * 100).toFixed(0)}%`
                        : '-'}
                    </td>
                    <td>{formatDate(invite.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Summary Stats */}
      <section className="summary-section">
        <h2>Summary</h2>
        <div className="summary-grid">
          <div className="summary-item">
            <span className="summary-label">Total Codes</span>
            <span className="summary-value">{invites.length}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Invited</span>
            <span className="summary-value">
              {invites.reduce((sum, i) => sum + i.totalInvited, 0)}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Activated</span>
            <span className="summary-value">
              {invites.reduce((sum, i) => sum + i.activated, 0)}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total WL</span>
            <span className="summary-value">
              {invites.reduce((sum, i) => sum + i.gotWL, 0)}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
