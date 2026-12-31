from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, JSON, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class QuotationRevisionComparison(Base):
    __tablename__ = "quotation_revision_comparisons"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    quotation_id: Mapped[str] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"), index=True)
    previous_revision_id: Mapped[str | None] = mapped_column(
        ForeignKey("quotation_revisions.id", ondelete="CASCADE"), nullable=True
    )
    revision_id: Mapped[str] = mapped_column(
        ForeignKey("quotation_revisions.id", ondelete="CASCADE"), unique=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    revision = relationship(
        "QuotationRevision",
        back_populates="comparison",
        foreign_keys=[revision_id],
    )
    previous_revision = relationship("QuotationRevision", foreign_keys=[previous_revision_id])
    changes = relationship(
        "QuotationRevisionChange",
        back_populates="comparison",
        cascade="all, delete-orphan",
        order_by="QuotationRevisionChange.created_at, QuotationRevisionChange.id",
    )


class QuotationRevisionChange(Base):
    __tablename__ = "quotation_revision_changes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    comparison_id: Mapped[str] = mapped_column(
        ForeignKey("quotation_revision_comparisons.id", ondelete="CASCADE"), index=True
    )
    old_item_id: Mapped[str | None] = mapped_column(
        ForeignKey("quotation_items.id", ondelete="SET NULL"), nullable=True
    )
    new_item_id: Mapped[str | None] = mapped_column(
        ForeignKey("quotation_items.id", ondelete="SET NULL"), nullable=True
    )
    change_type: Mapped[str] = mapped_column(String(30))
    match_method: Mapped[str] = mapped_column(String(30))
    confidence: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    resolution: Mapped[str] = mapped_column(String(30), default="AUTO")
    old_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    new_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    comparison = relationship("QuotationRevisionComparison", back_populates="changes")
