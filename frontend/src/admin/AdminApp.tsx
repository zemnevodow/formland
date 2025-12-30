import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminGuard } from './AdminGuard';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { Players } from './pages/Players';
import { PlayerPage } from './pages/PlayerPage';
import { Invites } from './pages/Invites';
import { Analytics } from './pages/Analytics';
import './admin.css';

export function AdminApp() {
  return (
    <AdminGuard>
      <div className="admin-layout">
        <Sidebar />
        <main className="admin-main">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="players" element={<Players />} />
            <Route path="players/:id" element={<PlayerPage />} />
            <Route path="invites" element={<Invites />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </AdminGuard>
  );
}
