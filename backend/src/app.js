import express from 'express';
import helmet from 'helmet';
import { checkDbReady } from './db.js';
import { createTasksRouter } from './routes/tasks.js';

export function createApp({ pool, logger, isProduction = false }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));

  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      logger.info({
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      }, 'http_request');
    });
    next();
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/ready', async (_req, res) => {
    const ready = await checkDbReady(pool);
    if (!ready) {
      res.status(503).json({ status: 'not_ready' });
      return;
    }
    res.status(200).json({ status: 'ready' });
  });

  app.use('/api/tasks', createTasksRouter(pool));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err, req, res, _next) => {
    if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body too large' });
      return;
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }

    logger.error(
      {
        err: {
          message: err.message,
          stack: isProduction ? undefined : err.stack,
        },
        method: req.method,
        path: req.originalUrl,
      },
      'unhandled_error'
    );

    if (isProduction) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    res.status(500).json({
      error: err.message || 'Internal server error',
      stack: err.stack,
    });
  });

  return app;
}

