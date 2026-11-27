import { Router } from 'express';

const MAX_TITLE_LENGTH = 255;

function parseTaskId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    return null;
  }
  return id;
}

function validateTitle(title) {
  if (typeof title !== 'string') {
    return { valid: false, error: 'title must be a string' };
  }
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'title must not be empty' };
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    return {
      valid: false,
      error: `title must be at most ${MAX_TITLE_LENGTH} characters`,
    };
  }
  return { valid: true, value: trimmed };
}

export function createTasksRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const result = await pool.query(
        'SELECT id, title, completed, created_at, updated_at FROM tasks ORDER BY created_at DESC, id DESC'
      );
      res.json({ tasks: result.rows });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const check = validateTitle(req.body?.title);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }

      const result = await pool.query(
        'INSERT INTO tasks (title) VALUES ($1) RETURNING id, title, completed, created_at, updated_at',
        [check.value]
      );
      res.status(201).json({ task: result.rows[0] });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const id = parseTaskId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'Invalid task id' });
        return;
      }

      const { title, completed } = req.body ?? {};
      const updates = [];
      const values = [];

      if (title !== undefined) {
        const check = validateTitle(title);
        if (!check.valid) {
          res.status(400).json({ error: check.error });
          return;
        }
        values.push(check.value);
        updates.push(`title = $${values.length}`);
      }

      if (completed !== undefined) {
        if (typeof completed !== 'boolean') {
          res.status(400).json({ error: 'completed must be a boolean' });
          return;
        }
        values.push(completed);
        updates.push(`completed = $${values.length}`);
      }

      if (updates.length === 0) {
        res.status(400).json({ error: 'Provide title or completed to update' });
        return;
      }

      updates.push('updated_at = NOW()');
      values.push(id);

      const query = `UPDATE tasks SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING id, title, completed, created_at, updated_at`;
      const result = await pool.query(query, values);

      if (result.rowCount === 0) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.json({ task: result.rows[0] });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = parseTaskId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'Invalid task id' });
        return;
      }

      const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

