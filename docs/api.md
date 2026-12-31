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
- `POST /api/quotations/{id}/revisions/from-latest` (authenticated; creates a draft copied from the latest finalized revision)
- `PUT /api/quotations/revisions/{id}/items` (authenticated; updates all numeric values on a draft revision)
- `POST /api/quotations/revisions/{id}/finalize` (authenticated)
- `POST /api/quotations/revisions/{id}/comparison` (authenticated; creates or returns a persisted comparison with the prior revision)
- `GET /api/quotations/comparisons/{id}` (authenticated)
- `POST /api/quotations/comparisons/{id}/changes/{change_id}/resolve` (authenticated; body: `{"decision":"ACCEPT"}` or `{"decision":"REJECT"}`)
- `POST /api/quotations/comparisons/{id}/manual-match` (authenticated; body: `{"old_item_id":"...","new_item_id":"..."}`)
- `POST /api/quotations/{id}/imports` (authenticated)
- `GET /api/quotations/imports/{id}` (authenticated)
- `POST /api/quotations/imports/{id}/confirm` (authenticated; optional `item_values` contains numeric overrides keyed by parsed `item_index`)
- `POST /api/quotations/imports/{id}/cancel` (authenticated)

`GET /api/dashboard/summary` returns portfolio counts, project and quotation status distributions, recorded contract and open-quotation values, pending review counts, and the six most recently updated projects and quotations.

Clients can be archived only when all associated projects are completed, rejected, or archived. Projects must be completed or rejected before they can be archived. Quotation archiving retains its revisions and import snapshots; pending imports must be confirmed or cancelled first, and archived quotations are read-only.

Revision comparisons are persisted once per current revision and use snapshots, so later review decisions do not change the source revisions. Similarity suggestions require explicit acceptance or rejection; unmatched items can be manually mapped.

Project `quoted_amount` is the proposed high-level quotation value and remains separate from detailed revision totals. Workbook uploads retain the original file and parsed import snapshot; confirmation creates a draft from the reviewed line values. Draft item updates must include every item exactly once and recalculate the subtotal and grand total. Finalized revisions are immutable. A new revision can be uploaded or copied from the latest finalized revision only when no draft is open.
