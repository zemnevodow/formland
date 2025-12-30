import express from 'express';
import path from 'path';
import { createRouter, errorHandler } from './routes';
import { GameService } from '../services/gameService';

export function createServer(port: number = 3000) {
  const app = express();
  const gameService = new GameService();

  // Middleware
  app.use(express.json());

  // CORS for local development
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    next();
  });

  // Static files
  app.use(express.static(path.join(__dirname, '../../public')));

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api', createRouter(gameService));

  // Error handler
  app.use(errorHandler);

  // Start server on all interfaces (0.0.0.0)
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[FORMLAND] Server running on port ${port}`);
    console.log(`[FORMLAND] Game UI: http://0.0.0.0:${port}`);
    console.log(`[FORMLAND] API base: http://0.0.0.0:${port}/api`);
  });

  return { app, server, gameService };
}

// Start if run directly
if (require.main === module) {
  const port = parseInt(process.env.PORT || '3000', 10);
  createServer(port);
}
