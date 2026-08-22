"""Add quotations and quotation revisions."""

from alembic import op
import sqlalchemy as sa


revision = "0006_quotations_and_revisions"
down_revision = "0005_project_master_details"


def upgrade() -> None:
    op.create_table(
        "quotations",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("project_id", sa.String(length=36), sa.ForeignKey("projects.id"), nullable=False, unique=True),
        sa.Column("quotation_number", sa.String(length=30), nullable=False, unique=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="DRAFT"),
        sa.Column("current_revision_number", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_quotations_project_id", "quotations", ["project_id"])
    op.create_index("ix_quotations_quotation_number", "quotations", ["quotation_number"])
    op.create_index("ix_quotations_status", "quotations", ["status"])

    op.create_table(
        "quotation_revisions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("quotation_id", sa.String(length=36), sa.ForeignKey("quotations.id"), nullable=False),
        sa.Column("revision_number", sa.Integer(), nullable=False),
        sa.Column("label", sa.String(length=30), nullable=False),
        sa.Column("source_filename", sa.String(length=255), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="DRAFT"),
        sa.Column("subtotal", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("discount", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("tax", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("grand_total", sa.Numeric(14, 2), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("approved_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_quotation_revisions_quotation_id", "quotation_revisions", ["quotation_id"])
    op.create_index("ix_quotation_revisions_status", "quotation_revisions", ["status"])


def downgrade() -> None:
    op.drop_index("ix_quotation_revisions_status", table_name="quotation_revisions")
    op.drop_index("ix_quotation_revisions_quotation_id", table_name="quotation_revisions")
    op.drop_table("quotation_revisions")
    op.drop_index("ix_quotations_status", table_name="quotations")
    op.drop_index("ix_quotations_quotation_number", table_name="quotations")
    op.drop_index("ix_quotations_project_id", table_name="quotations")
    op.drop_table("quotations")
