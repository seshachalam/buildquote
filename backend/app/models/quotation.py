from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Quotation(Base):
    __tablename__ = "quotations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), unique=True, index=True)
    quotation_number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(30), default="DRAFT", index=True)
    current_revision_number: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = relationship("Project", back_populates="quotation")
    revisions = relationship(
        "QuotationRevision", back_populates="quotation", cascade="all, delete-orphan", order_by="QuotationRevision.revision_number.desc()"
    )
    comparisons = relationship(
        "QuotationRevisionComparison",
        cascade="all, delete-orphan",
        foreign_keys="QuotationRevisionComparison.quotation_id",
    )


class QuotationRevision(Base):
    __tablename__ = "quotation_revisions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    quotation_id: Mapped[str] = mapped_column(ForeignKey("quotations.id"), index=True)
    revision_number: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(30))
    source_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="DRAFT", index=True)
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    discount: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    tax: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    grand_total: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    quotation = relationship("Quotation", back_populates="revisions")
    items = relationship(
        "QuotationItem",
        back_populates="revision",
        cascade="all, delete-orphan",
        order_by="QuotationItem.item_order, QuotationItem.source_row",
    )
    comparison = relationship(
        "QuotationRevisionComparison",
        back_populates="revision",
        uselist=False,
        cascade="all, delete-orphan",
        foreign_keys="QuotationRevisionComparison.revision_id",
    )
