from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, clients, dashboard, projects, quotations
from app.core.config import settings
from app.core.security import require_authenticated_user
from app.db.session import Base, engine
from app.models import Client, Project, Quotation, QuotationRevision, QuotationImport, QuotationItem
from app.models.quotation_comparison import QuotationRevisionChange, QuotationRevisionComparison

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.app_name, version="0.1.0", docs_url="/swagger")
allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
if settings.frontend_origin:
    allowed_origins.append(settings.frontend_origin.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
protected_dependencies = [Depends(require_authenticated_user)]
app.include_router(clients.router, prefix="/api/clients", tags=["clients"], dependencies=protected_dependencies)
app.include_router(projects.router, prefix="/api/projects", tags=["projects"], dependencies=protected_dependencies)
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"], dependencies=protected_dependencies)
app.include_router(quotations.router, prefix="/api", tags=["quotations"], dependencies=protected_dependencies)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}
