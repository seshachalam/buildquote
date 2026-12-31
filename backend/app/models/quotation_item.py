from datetime import datetime
from uuid import uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class QuotationItem(Base):
    """Line item extracted from an Excel import and attached to a finalized-or-draft revision."""

    __tablename__ = "quotation_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    revision_id: Mapped[str] = mapped_column(ForeignKey("quotation_revisions.id"), index=True)
    item_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    section_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sl_no: Mapped[str | None] = mapped_column(String(20), nullable=True)
    description: Mapped[str] = mapped_column(Text)
    quantity: Mapped[float | None] = mapped_column(Numeric(14, 3), nullable=True)
    unit: Mapped[str | None] = mapped_column(String(30), nullable=True)
    rate: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    amount: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    source_sheet: Mapped[str] = mapped_column(String(120))
    source_row: Mapped[int] = mapped_column(Integer)

    revision = relationship("QuotationRevision", back_populates="items")


class QuotationImport(Base):
    """A pending or confirmed Excel upload; parsed items are staged as JSON until confirmed."""

    __tablename__ = "quotation_imports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    quotation_id: Mapped[str] = mapped_column(ForeignKey("quotations.id"), index=True)
    original_filename: Mapped[str] = mapped_column(String(255))
    stored_path: Mapped[str] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(30), default="PENDING_REVIEW", index=True)
    detected_sheets: Mapped[list] = mapped_column(JSON)
    warnings: Mapped[list] = mapped_column(JSON)
    workbook_metadata: Mapped[dict] = mapped_column(JSON, default=dict)
    parsed_items: Mapped[list] = mapped_column(JSON)
    subtotal: Mapped[float] = mapped_column(Numeric(14, 2), default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
