import { useEffect, useState } from 'react';
import { createTask, deleteTask, fetchTasks, updateTask } from './api.js';

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchTasks()
      .then((list) => {
        if (active) {
          setTasks(list);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || submitting) {
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await createTask(trimmed);
      setTasks((prev) => [created, ...prev]);
      setNewTitle('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(task) {
    setError('');
    try {
      const updated = await updateTask(task.id, { completed: !task.completed });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  const remainingCount = tasks.filter((t) => !t.completed).length;

  return (
    <main className="page">
      <section className="card">
        <header className="header">
          <div>
            <h1>TaskBoard</h1>
            <p className="subtitle">
              {loading
                ? 'Loading tasks...'
                : `${remainingCount} remaining of ${tasks.length} total`}
            </p>
          </div>
        </header>

        <form className="task-form" onSubmit={handleAdd}>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a new task..."
            maxLength={255}
            aria-label="New task title"
            disabled={submitting}
          />
          <button type="submit" disabled={submitting || !newTitle.trim()}>
            {submitting ? 'Adding...' : 'Add'}
          </button>
        </form>

        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}

        {!loading && tasks.length === 0 ? (
          <p className="empty-state">No tasks yet. Add one above to get started.</p>
        ) : (
          <ul className="task-list">
            {tasks.map((task) => (
              <li key={task.id} className={`task-item ${task.completed ? 'completed' : ''}`}>
                <label className="task-label">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => handleToggle(task)}
                  />
                  <span>{task.title}</span>
                </label>
                <button
                  type="button"
                  className="delete-btn"
                  onClick={() => handleDelete(task.id)}
                  aria-label={`Delete ${task.title}`}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

