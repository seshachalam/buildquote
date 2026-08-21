"""Add complete client business, contact, address, and tax details."""

from alembic import op
import sqlalchemy as sa


revision = "0002_client_business_details"
down_revision = "0001_foundation"


def upgrade() -> None:
    columns = [
        ("alternate_phone", sa.String(length=50)),
        ("alternate_email", sa.String(length=200)),
        ("website", sa.String(length=255)),
        ("billing_address", sa.Text()),
        ("billing_city", sa.String(length=100)),
        ("billing_state", sa.String(length=100)),
        ("billing_country", sa.String(length=100), "India"),
        ("billing_pin_code", sa.String(length=20)),
        ("gst_registered", sa.Boolean(), False),
        ("gst_type", sa.String(length=30)),
        ("pan_number", sa.String(length=20)),
    ]
    for column in columns:
        name, column_type, *default = column
        op.add_column("clients", sa.Column(name, column_type, nullable=True, server_default=default[0] if default else None))


def downgrade() -> None:
    for name in ["pan_number", "gst_type", "gst_registered", "billing_pin_code", "billing_country", "billing_state", "billing_city", "billing_address", "website", "alternate_email", "alternate_phone"]:
        op.drop_column("clients", name)