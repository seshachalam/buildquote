"""Add quotation items and Excel import staging."""

from alembic import op
import sqlalchemy as sa


revision = "0007_quotation_items_and_imports"
down_revision = "0006_quotations_and_revisions"


def upgrade() -> None:
    op.create_table(
        "quotation_items",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("revision_id", sa.String(length=36), sa.ForeignKey("quotation_revisions.id"), nullable=False),
        sa.Column("section_name", sa.String(length=200), nullable=True),
        sa.Column("sl_no", sa.String(length=20), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("quantity", sa.Numeric(14, 3), nullable=True),
        sa.Column("unit", sa.String(length=30), nullable=True),
        sa.Column("rate", sa.Numeric(14, 2), nullable=True),
        sa.Column("amount", sa.Numeric(14, 2), nullable=True),
        sa.Column("source_sheet", sa.String(length=120), nullable=False),
        sa.Column("source_row", sa.Integer(), nullable=False),
    )
    op.create_index("ix_quotation_items_revision_id", "quotation_items", ["revision_id"])

    op.create_table(
        "quotation_imports",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("quotation_id", sa.String(length=36), sa.ForeignKey("quotations.id"), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_path", sa.String(length=500), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="PENDING_REVIEW"),
        sa.Column("detected_sheets", sa.JSON(), nullable=False),
        sa.Column("warnings", sa.JSON(), nullable=False),
        sa.Column("parsed_items", sa.JSON(), nullable=False),
        sa.Column("subtotal", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_quotation_imports_quotation_id", "quotation_imports", ["quotation_id"])
    op.create_index("ix_quotation_imports_status", "quotation_imports", ["status"])


def downgrade() -> None:
    op.drop_index("ix_quotation_imports_status", table_name="quotation_imports")
    op.drop_index("ix_quotation_imports_quotation_id", table_name="quotation_imports")
    op.drop_table("quotation_imports")
    op.drop_index("ix_quotation_items_revision_id", table_name="quotation_items")
    op.drop_table("quotation_items")
