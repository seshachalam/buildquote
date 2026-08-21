# API

FastAPI OpenAPI documentation is exposed at `/swagger`.

Current endpoints:

- `GET /health`
- `POST /api/clients`
- `GET /api/clients?search=`
- `GET /api/clients/{id}`
- `PUT /api/clients/{id}`
- `POST /api/projects`
- `GET /api/projects?search=`
- `GET /api/projects/{id}`
- `GET /api/dashboard/summary`

The quotation, revision, upload and audit endpoint groups will follow the same REST boundary. Authentication middleware and role checks should be applied before exposing write routes beyond the foundation.
