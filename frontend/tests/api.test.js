import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchTasks, createTask, updateTask, deleteTask } from '../src/api.js';

describe('Frontend API client (unit)', () => {
  it('calls relative /api/tasks endpoints', async () => {
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      if (options.method === 'DELETE') {
        return { ok: true, status: 204 };
      }
      if (options.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({ task: { id: 1, title: 'New', completed: false } }),
        };
      }
      if (options.method === 'PATCH') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ task: { id: 1, title: 'New', completed: true } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ tasks: [] }),
      };
    };

    await fetchTasks();
    await createTask('New');
    await updateTask(1, { completed: true });
    await deleteTask(1);

    assert.equal(calls[0].url, '/api/tasks');
    assert.equal(calls[1].url, '/api/tasks');
    assert.equal(calls[1].options.method, 'POST');
    assert.equal(calls[2].url, '/api/tasks/1');
    assert.equal(calls[2].options.method, 'PATCH');
    assert.equal(calls[3].url, '/api/tasks/1');
    assert.equal(calls[3].options.method, 'DELETE');
  });
});

