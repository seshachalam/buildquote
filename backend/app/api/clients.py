from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.client import Client
from app.models.client_contact import ClientContact
from app.models.project import Project
from app.schemas.client import ClientContactCreate, ClientContactRead, ClientCreate, ClientRead
from app.schemas.project import ProjectRead
from app.services.project_service import CLOSED_PROJECT_STATUSES

router = APIRouter()


def next_client_code(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"CLI-{year}-"
    count = db.scalar(select(func.count(Client.id)).where(Client.client_code.like(f"{prefix}%"))) or 0
    return f"{prefix}{count + 1:03d}"


@router.post("", response_model=ClientRead, status_code=status.HTTP_201_CREATED)
def create_client(payload: ClientCreate, db: Session = Depends(get_db)) -> Client:
    client = Client(client_code=next_client_code(db), **payload.model_dump())
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@router.get("", response_model=list[ClientRead])
def list_clients(
    search: str | None = Query(default=None),
    include_archived: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[Client]:
    query = select(Client).order_by(Client.created_at.desc())
    if not include_archived:
        query = query.where(Client.is_archived.is_(False))
    if search:
        query = query.where(
            Client.name.ilike(f"%{search}%")
            | Client.company_name.ilike(f"%{search}%")
            | Client.gst_number.ilike(f"%{search}%")
        )
    return list(db.scalars(query).all())


@router.get("/{client_id}", response_model=ClientRead)
def get_client(client_id: str, db: Session = Depends(get_db)) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return client


@router.get("/{client_id}/contacts", response_model=list[ClientContactRead])
def list_contacts(client_id: str, db: Session = Depends(get_db)) -> list[ClientContact]:
    if db.get(Client, client_id) is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return list(db.scalars(select(ClientContact).where(ClientContact.client_id == client_id).order_by(ClientContact.is_primary.desc(), ClientContact.name)).all())


@router.post("/{client_id}/contacts", response_model=ClientContactRead, status_code=status.HTTP_201_CREATED)
def create_contact(client_id: str, payload: ClientContactCreate, db: Session = Depends(get_db)) -> ClientContact:
    if db.get(Client, client_id) is None:
        raise HTTPException(status_code=404, detail="Client not found")
    if payload.is_primary:
        db.query(ClientContact).filter(ClientContact.client_id == client_id).update({ClientContact.is_primary: False})
    contact = ClientContact(client_id=client_id, **payload.model_dump())
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.get("/{client_id}/projects", response_model=list[ProjectRead])
def list_client_projects(client_id: str, db: Session = Depends(get_db)) -> list[Project]:
    if db.get(Client, client_id) is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return list(db.scalars(select(Project).where(Project.client_id == client_id).order_by(Project.created_at.desc())).all())


@router.put("/{client_id}", response_model=ClientRead)
def update_client(client_id: str, payload: ClientCreate, db: Session = Depends(get_db)) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    for key, value in payload.model_dump().items():
        setattr(client, key, value)
    db.commit()
    db.refresh(client)
    return client

@router.post("/{client_id}/archive", response_model=ClientRead)
def archive_client(client_id: str, db: Session = Depends(get_db)) -> Client:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    if client.is_archived:
        return client
    open_project_count = db.scalar(
        select(func.count(Project.id)).where(
            Project.client_id == client.id,
            Project.status.notin_(CLOSED_PROJECT_STATUSES),
        )
    ) or 0
    if open_project_count:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Client has {open_project_count} open project(s). "
                "Complete, reject, or archive every project before archiving this client."
            ),
        )
    client.is_archived = True
    db.commit()
    db.refresh(client)
    return client
