from datetime import date, datetime
from uuid import uuid4

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    project_code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    client_id: Mapped[str] = mapped_column(ForeignKey("clients.id"), index=True)
    project_type: Mapped[str] = mapped_column(String(40), default="OTHER")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    site_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    pin_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    site_contact_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    site_contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    scope_of_work: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    estimated_cost: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    quoted_amount: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    approved_contract_value: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    advance_received: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    tax_rate: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    payment_terms: Mapped[str | None] = mapped_column(String(200), nullable=True)
    status: Mapped[str] = mapped_column(String(40), default="DRAFT", index=True)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    expected_completion_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    client = relationship("Client", back_populates="projects")
    quotation = relationship("Quotation", back_populates="project", uselist=False, cascade="all, delete-orphan")
