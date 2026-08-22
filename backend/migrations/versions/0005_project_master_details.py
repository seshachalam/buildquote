"""Add project location, scope and financial details."""

from alembic import op
import sqlalchemy as sa


revision = "0005_project_master_details"
down_revision = "0004_client_archive"


def upgrade() -> None:
    op.add_column("projects", sa.Column("site_contact_name", sa.String(length=200), nullable=True))
    op.add_column("projects", sa.Column("site_contact_phone", sa.String(length=30), nullable=True))
    op.add_column("projects", sa.Column("scope_of_work", sa.JSON(), nullable=True))
    op.add_column("projects", sa.Column("estimated_cost", sa.Numeric(14, 2), nullable=True))
    op.add_column("projects", sa.Column("quoted_amount", sa.Numeric(14, 2), nullable=True))
    op.add_column("projects", sa.Column("approved_contract_value", sa.Numeric(14, 2), nullable=True))
    op.add_column("projects", sa.Column("advance_received", sa.Numeric(14, 2), nullable=True))
    op.add_column("projects", sa.Column("tax_rate", sa.Numeric(5, 2), nullable=True))
    op.add_column("projects", sa.Column("payment_terms", sa.String(length=200), nullable=True))


def downgrade() -> None:
    for column in ("payment_terms", "tax_rate", "advance_received", "approved_contract_value", "quoted_amount", "estimated_cost", "scope_of_work", "site_contact_phone", "site_contact_name"):
        op.drop_column("projects", column)