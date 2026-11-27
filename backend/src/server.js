import dotenv from 'dotenv';
import { loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { createPool, connectWithRetry } from './db.js';
import { createApp } from './app.js';

dotenv.config();
dotenv.config({ path: '../.env' });

const SHUTDOWN_TIMEOUT_MS = 10000;
const DB_RETRY_DELAY_MS = 3000;

async function main() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const pool = createPool(config.db);

  pool.on('error', (err) => {
    logger.error({ err: err.message }, 'Unexpected PostgreSQL pool error');
  });

  const app = createApp({
    pool,
    logger,
    isProduction: config.isProduction,
  });

  const retryController = new AbortController();

  const server = app.listen(config.port, '0.0.0.0', () => {
    logger.info(
      { host: '0.0.0.0', port: config.port, env: config.nodeEnv },
      'API server listening'
    );
  });

  // Connect to DB with retry so transient startup unavailability does not crash the process.
  connectWithRetry(pool, logger, {
    delayMs: DB_RETRY_DELAY_MS,
    signal: retryController.signal,
  });

  let shuttingDown = false;

  async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Shutdown signal received, closing server');

    retryController.abort();

    const forceTimer = setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error({ err: closeErr.message }, 'Error closing HTTP server');
      }

      try {
        await pool.end();
        logger.info('Database pool closed');
        clearTimeout(forceTimer);
        process.exit(closeErr ? 1 : 0);
      } catch (poolErr) {
        logger.error({ err: poolErr.message }, 'Error closing database pool');
        clearTimeout(forceTimer);
        process.exit(1);
      }
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  // Fallback structured JSON log to stderr if startup fails before logger is ready
  process.stderr.write(
    `${JSON.stringify({
      level: 'fatal',
      time: new Date().toISOString(),
      msg: 'Failed to start server',
      error: err.message,
    })}\n`
  );
  process.exit(1);
});

