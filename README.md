# BuildQuote

Construction estimate, quotation and revision management foundation. The repository is a modular monorepo with a React/Vite frontend and FastAPI backend.

## Current foundation

- PostgreSQL-ready SQLAlchemy persistence with local SQLite fallback for development
- Client and project CRUD APIs with validation and generated `PRJ-YYYY-NNNN` codes
- Dashboard summary API and responsive frontend shell
- Docker Compose services for frontend, backend, PostgreSQL, Redis and MinIO
- Alembic handoff structure and backend API tests

Quotation revisions, Excel ingestion, deterministic item matching, audit history and export are the next domain slices. The schema direction preserves immutable revision records and stores structured item snapshots rather than treating Excel as the database.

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
uvicorn app.main:app --reload
pytest
```

Frontend requires Node 22+:

```bash
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env` and provide non-development secrets before sharing the environment.

## Deploy a demo to Render

The root `render.yaml` defines a free-tier Render Blueprint with a static frontend, FastAPI backend, and managed PostgreSQL database. Push the repository branch to GitHub, then create a Blueprint in Render and connect that repository. Render will provision the services and show the generated frontend URL; the API documentation is available at `<backend-url>/swagger`.

This setup is for a disposable demo, not production:

- The free backend may sleep after inactivity, so its first request can take about a minute.
- The free PostgreSQL database expires after 30 days.
- Uploaded Excel originals are stored on the backend's ephemeral filesystem and can disappear when it restarts or redeploys; structured import data is stored in PostgreSQL.
- The API does not require authentication. Use synthetic demo data only.

For durable uploads or real business data, use paid persistent storage or implement object storage, and add authentication before sharing the deployment.

## Architecture

See `docs/architecture.md`, `docs/database.md`, `docs/excel-import.md`, `docs/revision-matching.md` and `docs/api.md`.

The complete product and delivery reference is maintained in [`docs/master-development-specification.md`](docs/master-development-specification.md).
