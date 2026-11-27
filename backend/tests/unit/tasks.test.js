import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';

function createSilentLogger() {
  return {
    info() {},
    warn() {},
    error() {},
  };
}

function createMockPool(handler) {
  return {
    async query(sql, params) {
      return handler(sql, params);
    },
  };
}

describe('Health and readiness endpoints (unit)', () => {
  it('GET /health returns 200 ok', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [] })),
      logger: createSilentLogger(),
    });

    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('GET /ready returns 200 when database query succeeds', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [{ '?column?': 1 }] })),
      logger: createSilentLogger(),
    });

    const res = await request(app).get('/ready');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ready' });
  });

  it('GET /ready returns 503 when database query fails', async () => {
    const app = createApp({
      pool: createMockPool(async () => {
        throw new Error('connection refused');
      }),
      logger: createSilentLogger(),
    });

    const res = await request(app).get('/ready');
    assert.equal(res.status, 503);
    assert.deepEqual(res.body, { status: 'not_ready' });
  });
});

describe('Tasks API endpoints (unit with mock pool)', () => {
  it('GET /api/tasks returns task list', async () => {
    const sampleTasks = [
      { id: 1, title: 'Write tests', completed: false },
    ];
    const app = createApp({
      pool: createMockPool(async () => ({ rows: sampleTasks })),
      logger: createSilentLogger(),
    });

    const res = await request(app).get('/api/tasks');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { tasks: sampleTasks });
  });

  it('POST /api/tasks validates empty title', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [] })),
      logger: createSilentLogger(),
    });

    const res = await request(app)
      .post('/api/tasks')
      .send({ title: '   ' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'title must not be empty');
  });

  it('POST /api/tasks creates a trimmed task', async () => {
    let capturedParams;
    const created = { id: 42, title: 'Ship app', completed: false };

    const app = createApp({
      pool: createMockPool(async (_sql, params) => {
        capturedParams = params;
        return { rows: [created] };
      }),
      logger: createSilentLogger(),
    });

    const res = await request(app)
      .post('/api/tasks')
      .send({ title: '  Ship app  ' });

    assert.equal(res.status, 201);
    assert.deepEqual(capturedParams, ['Ship app']);
    assert.deepEqual(res.body, { task: created });
  });

  it('PATCH /api/tasks/:id rejects invalid id and non-boolean completed', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [], rowCount: 0 })),
      logger: createSilentLogger(),
    });

    const badId = await request(app)
      .patch('/api/tasks/abc')
      .send({ completed: true });
    assert.equal(badId.status, 400);

    const badBody = await request(app)
      .patch('/api/tasks/1')
      .send({ completed: 'yes' });
    assert.equal(badBody.status, 400);
  });

  it('PATCH /api/tasks/:id returns 404 when task does not exist', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [], rowCount: 0 })),
      logger: createSilentLogger(),
    });

    const res = await request(app)
      .patch('/api/tasks/999')
      .send({ completed: true });

    assert.equal(res.status, 404);
  });

  it('DELETE /api/tasks/:id returns 204 when deleted', async () => {
    const app = createApp({
      pool: createMockPool(async () => ({ rows: [{ id: 1 }], rowCount: 1 })),
      logger: createSilentLogger(),
    });

    const res = await request(app).delete('/api/tasks/1');
    assert.equal(res.status, 204);
  });

  it('hides stack traces in production error responses', async () => {
    const app = createApp({
      pool: createMockPool(async () => {
        throw new Error('sensitive db error');
      }),
      logger: createSilentLogger(),
      isProduction: true,
    });

    const res = await request(app).get('/api/tasks');
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'Internal server error');
    assert.equal(res.body.stack, undefined);
  });
});

