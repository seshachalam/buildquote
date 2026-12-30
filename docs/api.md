# API

FastAPI OpenAPI documentation is exposed at `/swagger`.

## Authentication

`GET /health` and `POST /api/auth/login` are public. Login accepts the configured admin username and password and returns an eight-hour bearer token. Pass that token as `Authorization: Bearer <token>` to `GET /api/auth/me` and all business API endpoints.

Local defaults are `admin` / `admin`. Production requires a unique admin password and JWT secret supplied through environment variables.

## Endpoints

- `GET /health`
- `POST /api/auth/login`
- `GET /api/auth/me` (authenticated)
- `POST /api/clients` (authenticated)
- `GET /api/clients?search=` (authenticated)
- `GET /api/clients/{id}` (authenticated)
- `PUT /api/clients/{id}` (authenticated)
- `POST /api/clients/{id}/archive` (authenticated)
- `GET /api/clients/{id}/contacts` (authenticated)
- `POST /api/clients/{id}/contacts` (authenticated)
- `GET /api/clients/{id}/projects` (authenticated)
- `POST /api/projects` (authenticated)
- `GET /api/projects?search=` (authenticated)
- `GET /api/projects/{id}` (authenticated)
- `PUT /api/projects/{id}` (authenticated)
- `POST /api/projects/{id}/archive` (authenticated)
- `POST /api/projects/{id}/close` (authenticated)
- `GET /api/dashboard/summary` (authenticated)
- `GET /api/quotations` (authenticated)
- `GET /api/projects/{id}/quotation` (authenticated)
- `POST /api/projects/{id}/quotation` (authenticated)
- `POST /api/quotations/{id}/archive` (authenticated)
- `POST /api/quotations/{id}/revisions` (authenticated)
- `POST /api/quotations/revisions/{id}/finalize` (authenticated)
- `POST /api/quotations/{id}/imports` (authenticated)
- `GET /api/quotations/imports/{id}` (authenticated)
- `POST /api/quotations/imports/{id}/confirm` (authenticated)
- `POST /api/quotations/imports/{id}/cancel` (authenticated)

`GET /api/dashboard/summary` returns portfolio counts, project and quotation status distributions, recorded contract and open-quotation values, pending review counts, and the six most recently updated projects and quotations.

Clients can be archived only when all associated projects are completed, rejected, or archived. Projects must be completed or rejected before they can be archived. Quotation archiving retains its revisions and import snapshots; pending imports must be confirmed or cancelled first, and archived quotations are read-only.
