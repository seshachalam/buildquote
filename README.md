# BuildQuote

Construction estimate, quotation and revision management foundation. The repository is a modular monorepo with a React/Vite frontend and FastAPI backend.

## Current foundation

- PostgreSQL-ready SQLAlchemy persistence with local SQLite fallback for development
- Client and project CRUD APIs with validation and generated `PRJ-YYYY-NNNN` codes
- Dashboard summary API and responsive frontend shell
- Configured admin sign-in with expiring JWT sessions protecting business APIs
- Docker Compose services for frontend, backend, PostgreSQL, Redis and MinIO
- Alembic handoff structure and backend API tests

Quotation revisions and Excel ingestion preserve immutable finalized revisions and structured item snapshots rather than treating Excel as the database. Audit history and export remain future domain slices.

## Run with Docker

```bash
docker compose up --build
```

Open `http://localhost:5173`; API docs are at `http://localhost:8000/swagger`.

## Local development

Backend requires Python 3.12+:

```bash
cd backend
python -m venv .venv
.venv\\Scripts\\activate
pip install -r requirements-dev.txt
python -m app.db.migrate
uvicorn app.main:app --reload
pytest
```

Frontend requires Node 22+:

```bash
cd frontend
npm install
npm run dev
```

Copy `backend/.env.example` to `backend/.env` for local development. The local demo credentials are `admin` / `admin`; change them before exposing the app to other users. Business APIs require a signed-in session.

## Deploy a demo to Render

The root `render.yaml` defines a free-tier Render Blueprint with a static frontend, FastAPI backend, and managed PostgreSQL database. Push the repository branch to GitHub, then create a Blueprint in Render and connect that repository. Render will provision the services and show the generated frontend URL; the API documentation is available at `<backend-url>/swagger`.

This setup is for a disposable demo, not production:

- The free backend may sleep after inactivity, so its first request can take about a minute.
- The free PostgreSQL database expires after 30 days.
- Uploaded Excel originals are stored on the backend's ephemeral filesystem and can disappear when it restarts or redeploys; structured import data is stored in PostgreSQL.
- Render generates a unique admin password and JWT secret through the Blueprint; retrieve the admin password from the `buildquote-api` service environment before signing in.

For durable uploads or real business data, use paid persistent storage or implement object storage. The current login is a single configured admin account, not a multi-user identity system.

## Architecture

See `docs/architecture.md`, `docs/database.md`, `docs/excel-import.md`, `docs/revision-matching.md` and `docs/api.md`.

The complete product and delivery reference is maintained in [`docs/master-development-specification.md`](docs/master-development-specification.md).
