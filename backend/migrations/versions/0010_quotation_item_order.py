"""Preserve imported quotation line order."""

from alembic import op
import sqlalchemy as sa


revision = "0010_quotation_item_order"
down_revision = "0009_quotation_revision_comparisons"


def upgrade() -> None:
    op.add_column(
        "quotation_items",
        sa.Column("item_order", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("quotation_items", "item_order")
