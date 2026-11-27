import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { loadConfig } from '../../src/config.js';
import { createPool } from '../../src/db.js';
import { createApp } from '../../src/app.js';

const silentLogger = {
  info() {},
  warn() {},
  error() {},
};

describe('Tasks API integration (requires PostgreSQL)', () => {
  let pool;
  let app;

  before(async () => {
    const config = loadConfig();
    pool = createPool(config.db);
    app = createApp({ pool, logger: silentLogger, isProduction: config.isProduction });
    await pool.query('SELECT 1');
  });

  after(async () => {
    if (pool) {
      await pool.end();
    }
  });

  it('performs full CRUD lifecycle against PostgreSQL', async () => {
    const createRes = await request(app)
      .post('/api/tasks')
      .send({ title: 'Integration test task' });
    assert.equal(createRes.status, 201);
    const taskId = createRes.body.task.id;

    const listRes = await request(app).get('/api/tasks');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.tasks.some((t) => t.id === taskId));

    const patchRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .send({ completed: true });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.task.completed, true);

    const deleteRes = await request(app).delete(`/api/tasks/${taskId}`);
    assert.equal(deleteRes.status, 204);
  });
});

