# DevOps Handoff Notes

This document summarizes the runtime expectations for containerizing and deploying **TaskBoard**.

## Runtime & Build

- **Node.js version**: Pinned to `20.20.2` in `.nvmrc` and `>=20.0.0 <21.0.0` in `backend/package.json` and `frontend/package.json`.
- **Frontend build**: `cd frontend && npm ci && npm run build` produces static assets in `frontend/dist/`. No environment-specific URLs or secrets are baked into the bundle; all API calls use `/api/...`.
- **Reverse proxy**: Route `/api/*` to the backend service (`PORT`, default `5000`) and serve `frontend/dist/` for all other paths.

## Backend Runtime Expectations

- Binds to `0.0.0.0:$PORT`.
- Stateless: writes nothing to the local filesystem (safe for read-only root filesystem).
- Logs structured JSON to `stdout`/`stderr` via `pino`, with sensitive fields (`password`, `DB_PASSWORD`, `authorization`, `cookie`) redacted.
- Retries database connection on startup every `3000ms` instead of crashing immediately if PostgreSQL is still starting.
- Handles `SIGTERM` and `SIGINT` gracefully: stops accepting new connections, finishes in-flight requests, closes the `pg` pool, and exits cleanly.

## Database Migrations

- The API **does not** create tables at runtime.
- Apply `db/001_create_tasks_table.sql` before or during deployment before routing traffic to the backend.
- Example:
  ```bash
  psql "postgresql://$DB_USER:$DB_PASSWORD@$DB_HOST:$DB_PORT/$DB_NAME" -f db/001_create_tasks_table.sql
  ```

## Probes

- **Liveness**: `GET /health` -> `200 {"status":"ok"}` whenever the Node process is alive.
- **Readiness**: `GET /ready` -> `200 {"status":"ready"}` when `SELECT 1` succeeds against PostgreSQL, otherwise `503 {"status":"not_ready"}`.

