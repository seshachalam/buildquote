from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import clients, dashboard, projects, quotations
from app.core.config import settings
from app.db.session import Base, engine
from app.models import Client, Project, Quotation, QuotationRevision, QuotationImport, QuotationItem

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.app_name, version="0.1.0", docs_url="/swagger")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(clients.router, prefix="/api/clients", tags=["clients"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(quotations.router, prefix="/api", tags=["quotations"])


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}
