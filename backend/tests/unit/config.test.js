import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config.js';

const VALID_ENV = {
  NODE_ENV: 'production',
  PORT: '5000',
  LOG_LEVEL: 'info',
  DB_HOST: 'db.internal',
  DB_PORT: '5432',
  DB_NAME: 'taskboard',
  DB_USER: 'taskboard_user',
  DB_PASSWORD: 'secret',
};

describe('Config loader (unit)', () => {
  it('parses valid environment variables', () => {
    const cfg = loadConfig(VALID_ENV);
    assert.equal(cfg.port, 5000);
    assert.equal(cfg.isProduction, true);
    assert.equal(cfg.db.host, 'db.internal');
    assert.equal(cfg.db.port, 5432);
  });

  it('throws when required variables are missing', () => {
    const partial = { ...VALID_ENV };
    delete partial.DB_PASSWORD;
    assert.throws(() => loadConfig(partial), /Missing required environment variables: DB_PASSWORD/);
  });

  it('throws when PORT is invalid', () => {
    assert.throws(() => loadConfig({ ...VALID_ENV, PORT: '99999' }), /Invalid PORT/);
  });
});

