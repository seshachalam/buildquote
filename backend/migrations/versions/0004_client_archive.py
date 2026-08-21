"""Add client archive state."""

from alembic import op
import sqlalchemy as sa


revision = "0004_client_archive"
down_revision = "0003_client_codes_and_contacts"


def upgrade() -> None:
    op.add_column("clients", sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_index("ix_clients_is_archived", "clients", ["is_archived"])


def downgrade() -> None:
    op.drop_index("ix_clients_is_archived", table_name="clients")
    op.drop_column("clients", "is_archived")