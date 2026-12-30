"""Store workbook identity fields extracted during quotation imports."""

from alembic import op
import sqlalchemy as sa


revision = "0008_quotation_import_metadata"
down_revision = "0007_quotation_items_and_imports"


def upgrade() -> None:
    op.add_column(
        "quotation_imports",
        sa.Column("workbook_metadata", sa.JSON(), nullable=False, server_default="{}"),
    )


def downgrade() -> None:
    op.drop_column("quotation_imports", "workbook_metadata")
