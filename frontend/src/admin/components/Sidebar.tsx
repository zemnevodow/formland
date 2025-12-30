import { NavLink } from 'react-router-dom';
import { useAccount, useDisconnect } from 'wagmi';

export function Sidebar() {
  const { address } = useAccount();
  const { disconnect } = useDisconnect();

  const navItems = [
    { path: '/admin', label: 'Dashboard', icon: '📊' },
    { path: '/admin/players', label: 'Players', icon: '👥' },
    { path: '/admin/invites', label: 'Invites', icon: '🎟️' },
    { path: '/admin/analytics', label: 'Analytics', icon: '📈' },
  ];

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-header">
        <h2>FORMLAND</h2>
        <span className="admin-badge">Admin</span>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/admin'}
            className={({ isActive }) => 
              `nav-item ${isActive ? 'active' : ''}`
            }
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="wallet-info">
          <span className="wallet-address">
            {address?.slice(0, 6)}...{address?.slice(-4)}
          </span>
        </div>
        <button className="btn-disconnect" onClick={() => disconnect()}>
          Disconnect
        </button>
        <a href="/" className="back-link">← Back to Game</a>
      </div>
    </aside>
  );
}
