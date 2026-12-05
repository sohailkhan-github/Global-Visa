import { app } from './app.js';
import { env } from './config/env.js';
import { closePool, healthCheck } from './config/db.js';
import { ensureUploadDir } from './utils/files.js';

async function start() {
  try {
    await healthCheck();
    console.log('[db] Connected to PostgreSQL');
    await ensureUploadDir();
    console.log('[files] Upload directory ready');
  } catch (err) {
    console.error('[startup] Database connection failed:', err.message);
    console.error('         Is PostgreSQL running? Try: docker compose up -d');
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[api] VisaFlow API listening on http://localhost:${env.PORT}`);
    console.log(`[api] Environment: ${env.NODE_ENV}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[api] ${signal} received, shutting down…`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    console.error('[api] Unhandled rejection:', reason);
  });
}

start();
