# TaskBoard

TaskBoard is a lightweight full-stack task-tracker web application built with React, Node.js/Express, and PostgreSQL. Users can view, create, complete/uncomplete, and delete tasks from a single-page interface. The application is designed to be stateless, configured solely via environment variables, and ready for containerization and reverse-proxy deployment.

## Architecture

The system consists of three components:

1. **Frontend (`frontend/`)**: A React single-page application built with Vite. In production it is served as static files (`frontend/dist/`) and issues all API requests to relative `/api/...` paths. In local development, Vite's dev server proxies `/api` requests to the backend.
2. **Backend (`backend/`)**: A stateless Node.js + Express REST API using `pg` (connection pool) to query PostgreSQL. It binds to `0.0.0.0`, logs structured JSON to stdout/stderr with `pino`, exposes `/health` and `/ready` probes, and handles `SIGTERM`/`SIGINT` gracefully.
3. **Database (`db/`)**: PostgreSQL storing the `tasks` table, initialized via SQL scripts in `db/` (the API never creates tables at runtime).

```text
Browser ──(/api/*)──▶ [Reverse Proxy / Vite Dev Proxy] ──▶ Backend (Express :5000) ──▶ PostgreSQL (:5432)
```

Additional DevOps handoff details are in [docs/handoff.md](docs/handoff.md).

## Environment Variables

All backend configuration comes from environment variables (see `.env.example`):

| Name | Purpose | Example | Required |
| --- | --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development`, `test`, `production`) | `development` | Yes |
| `PORT` | TCP port the Express API listens on (`0.0.0.0`) | `5000` | Yes |
| `LOG_LEVEL` | `pino` log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) | `info` | Yes |
| `DB_HOST` | PostgreSQL hostname or IP | `localhost` | Yes |
| `DB_PORT` | PostgreSQL TCP port | `5432` | Yes |
| `DB_NAME` | PostgreSQL database name | `taskboard` | Yes |
| `DB_USER` | PostgreSQL username | `taskboard_user` | Yes |
| `DB_PASSWORD` | PostgreSQL password (never logged) | `change_me_in_production` | Yes |

## Ports

| Service | Default Port | Notes |
| --- | --- | --- |
| Backend API | `5000` | Controlled by `PORT` env var; binds to `0.0.0.0` |
| Frontend (Vite dev) | `5173` | Proxies `/api` to `http://localhost:5000` during local development |
| Frontend (Vite preview) | `4173` | Used by `npm start` in `frontend/` |
| PostgreSQL | `5432` | Controlled by `DB_PORT` env var |

## Running Locally (Without Docker)

### Prerequisites

- Node.js `20.20.2` (see `.nvmrc`) and npm
- PostgreSQL 14+ running locally

### 1. Set up the database and run the migration

Create a database and user in PostgreSQL, then run the SQL migration script:

```bash
psql -U postgres -c "CREATE USER taskboard_user WITH PASSWORD 'change_me_in_production';"
psql -U postgres -c "CREATE DATABASE taskboard OWNER taskboard_user;"
psql -U taskboard_user -d taskboard -h localhost -f db/001_create_tasks_table.sql
```

### 2. Configure environment variables

Copy `.env.example` to `.env` in `backend/` (or export the variables in your shell):

```bash
cp .env.example backend/.env
```

Update `backend/.env` with your local PostgreSQL credentials if different.

### 3. Install dependencies and start the backend

```bash
cd backend
npm install
npm run dev
```

The API will listen on `http://0.0.0.0:5000`.

### 4. Install dependencies and start the frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://localhost:5000`.

## Running Tests and Linting

### Backend

```bash
cd backend
npm test              # Unit tests (no database required)
npm run test:integration  # Integration tests (requires running PostgreSQL + migrated schema + env vars)
npm run lint          # ESLint check
```

### Frontend

```bash
cd frontend
npm test              # Unit tests for API client (no backend/DB required)
npm run lint          # ESLint check
npm run build         # Production static build to frontend/dist/
```

## API Endpoints

### `GET /api/tasks`

Lists all tasks ordered by newest first.

- **Response `200 OK`**:
  ```json
  {
    "tasks": [
      {
        "id": 1,
        "title": "Set up CI pipeline",
        "completed": false,
        "created_at": "2026-11-27T15:00:00.000Z",
        "updated_at": "2026-11-27T15:00:00.000Z"
      }
    ]
  }
  ```

### `POST /api/tasks`

Creates a new task. `title` is required, trimmed, and limited to 255 characters.

- **Request**:
  ```json
  { "title": "Write deployment docs" }
  ```
- **Response `201 Created`**:
  ```json
  {
    "task": {
      "id": 2,
      "title": "Write deployment docs",
      "completed": false,
      "created_at": "2026-11-27T15:05:00.000Z",
      "updated_at": "2026-11-27T15:05:00.000Z"
    }
  }
  ```
- **Response `400 Bad Request`**: `{ "error": "title must not be empty" }`

### `PATCH /api/tasks/:id`

Updates `title` and/or `completed` for an existing task.

- **Request**:
  ```json
  { "completed": true }
  ```
- **Response `200 OK`**:
  ```json
  {
    "task": {
      "id": 2,
      "title": "Write deployment docs",
      "completed": true,
      "created_at": "2026-11-27T15:05:00.000Z",
      "updated_at": "2026-11-27T15:06:00.000Z"
    }
  }
  ```
- **Response `404 Not Found`**: `{ "error": "Task not found" }`

### `DELETE /api/tasks/:id`

Deletes a task by ID.

- **Response `204 No Content`** (empty body)
- **Response `404 Not Found`**: `{ "error": "Task not found" }`

## Health and Readiness Endpoints

- **`GET /health` (Liveness)**:
  Returns `200 OK` with `{"status":"ok"}` as long as the Node.js process is running and serving HTTP requests.
- **`GET /ready` (Readiness)**:
  Executes `SELECT 1` against the PostgreSQL pool. Returns `200 OK` with `{"status":"ready"}` when the database is reachable, or `503 Service Unavailable` with `{"status":"not_ready"}` when it is not.

## Known Limitations and Assumptions

- **No authentication**: Designed as a single-user or internal team demo without auth/authorization.
- **No runtime schema creation**: The `db/001_create_tasks_table.sql` migration must be applied before the API can serve `/api/tasks` requests.
- **Vite dev proxy target**: `frontend/vite.config.js` proxies `/api` to `http://localhost:5000` for local development; in production, a reverse proxy (e.g., Nginx/Ingress) must route `/api` to the backend.
- **Database SSL**: `pg` Pool uses standard unencrypted TCP by default; if managed PostgreSQL requires TLS/SSL in production, `PGSSLMODE` or pool SSL options would need to be added.

