import pg from 'pg';

const { Pool } = pg;

export function createPool(dbConfig) {
  return new Pool({
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    password: dbConfig.password,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

export async function checkDbReady(pool) {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
  });
}

export async function connectWithRetry(
  pool,
  logger,
  { delayMs = 3000, maxAttempts = Infinity, signal } = {}
) {
  let attempt = 0;

  while (attempt < maxAttempts && !signal?.aborted) {
    attempt += 1;
    try {
      await pool.query('SELECT 1');
      logger.info({ attempt }, 'Database connection established');
      return true;
    } catch (err) {
      logger.warn(
        { attempt, err: err.message, retryInMs: delayMs },
        'Database not ready, retrying connection'
      );
      await sleep(delayMs, signal);
    }
  }

  return false;
}

