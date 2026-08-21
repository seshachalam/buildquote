"""Add client business codes and multiple contacts."""

from alembic import op
import sqlalchemy as sa


revision = "0003_client_codes_and_contacts"
down_revision = "0002_client_business_details"


def upgrade() -> None:
    op.add_column("clients", sa.Column("client_code", sa.String(length=30), nullable=True))
    op.create_unique_constraint("uq_clients_client_code", "clients", ["client_code"])
    op.create_index("ix_clients_client_code", "clients", ["client_code"])
    op.create_table(
        "client_contacts",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("client_id", sa.String(length=36), sa.ForeignKey("clients.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("role", sa.String(length=100), nullable=True),
        sa.Column("phone", sa.String(length=50), nullable=True),
        sa.Column("email", sa.String(length=200), nullable=True),
        sa.Column("contact_type", sa.String(length=30), nullable=False, server_default="OTHER"),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_client_contacts_client_id", "client_contacts", ["client_id"])


def downgrade() -> None:
    op.drop_index("ix_client_contacts_client_id", table_name="client_contacts")
    op.drop_table("client_contacts")
    op.drop_index("ix_clients_client_code", table_name="clients")
    op.drop_constraint("uq_clients_client_code", "clients", type_="unique")
    op.drop_column("clients", "client_code")