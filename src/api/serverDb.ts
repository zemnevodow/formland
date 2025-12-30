import express from 'express';
import cors from 'cors';
import path from 'path';
import { GameServiceDb } from '../services/gameServiceDb';
import { createRouterDb, errorHandler } from './routesDb';
import { createAuthRouter } from './authRoutes';
import { createAdminRouter } from '../admin/adminRoutes';
import { getRepositories, disconnectPrisma } from '../repositories';
import { startAnalyticsScheduler, stopAnalyticsScheduler } from '../analytics/analyticsScheduler';

const PORT = parseInt(process.env.PORT || '3000', 10);

async function main() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Serve static files from React frontend dist directory
  const frontendPath = path.join(__dirname, '../../frontend/dist');
  app.use(express.static(frontendPath));
  
  // Also keep legacy public folder for backward compatibility
  app.use(express.static(path.join(__dirname, '../../public')));

  // Initialize game service with DB
  const gameService = new GameServiceDb();
  const repos = getRepositories();
  
  // Initialize task houses in DB
  console.log('[FORMLAND] Initializing database...');
  await gameService.initialize();
  console.log('[FORMLAND] Database initialized');

  // Auth routes (unauthenticated)
  app.use('/api/auth', createAuthRouter(gameService, repos.player));
  
  // Admin routes (requires admin authentication)
  app.use('/api/admin', createAdminRouter());
  
  // API routes (with auth enabled)
  const enableAuth = process.env.ENABLE_AUTH !== 'false'; // Default to enabled
  app.use('/api', createRouterDb(gameService, { enableAuth }));
  
  // Start analytics scheduler
  startAnalyticsScheduler();

  // Error handler
  app.use(errorHandler);
  
  // SPA fallback - serve index.html for any non-API routes
  app.use((req, res, next) => {
    // Don't serve index.html for API routes
    if (req.path.startsWith('/api')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    // Only for GET requests
    if (req.method === 'GET') {
      res.sendFile(path.join(frontendPath, 'index.html'));
    } else {
      next();
    }
  });

  // Start server
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FORMLAND] Server running on port ${PORT}`);
    console.log(`[FORMLAND] Game UI: http://0.0.0.0:${PORT}`);
    console.log(`[FORMLAND] API base: http://0.0.0.0:${PORT}/api`);
    console.log(`[FORMLAND] Database: PostgreSQL`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\n[FORMLAND] Shutting down...');
    stopAnalyticsScheduler();
    server.close(() => {
      console.log('[FORMLAND] HTTP server closed');
    });
    await disconnectPrisma();
    console.log('[FORMLAND] Database disconnected');
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[FORMLAND] Failed to start server:', err);
  process.exit(1);
});
