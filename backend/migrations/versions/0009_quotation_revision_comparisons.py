"""Persist deterministic quotation revision comparisons."""

from alembic import op
import sqlalchemy as sa


revision = "0009_quotation_revision_comparisons"
down_revision = "0008_quotation_import_metadata"


def upgrade() -> None:
    op.create_table(
        "quotation_revision_comparisons",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "quotation_id",
            sa.String(length=36),
            sa.ForeignKey("quotations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "previous_revision_id",
            sa.String(length=36),
            sa.ForeignKey("quotation_revisions.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "revision_id",
            sa.String(length=36),
            sa.ForeignKey("quotation_revisions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_quotation_revision_comparisons_quotation_id", "quotation_revision_comparisons", ["quotation_id"])
    op.create_index(
        "ix_quotation_revision_comparisons_revision_id",
        "quotation_revision_comparisons",
        ["revision_id"],
        unique=True,
    )

    op.create_table(
        "quotation_revision_changes",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "comparison_id",
            sa.String(length=36),
            sa.ForeignKey("quotation_revision_comparisons.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "old_item_id",
            sa.String(length=36),
            sa.ForeignKey("quotation_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "new_item_id",
            sa.String(length=36),
            sa.ForeignKey("quotation_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("change_type", sa.String(length=30), nullable=False),
        sa.Column("match_method", sa.String(length=30), nullable=False),
        sa.Column("confidence", sa.Numeric(5, 2), nullable=True),
        sa.Column("resolution", sa.String(length=30), nullable=False, server_default="AUTO"),
        sa.Column("old_snapshot", sa.JSON(), nullable=True),
        sa.Column("new_snapshot", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_quotation_revision_changes_comparison_id", "quotation_revision_changes", ["comparison_id"])


def downgrade() -> None:
    op.drop_index("ix_quotation_revision_changes_comparison_id", table_name="quotation_revision_changes")
    op.drop_table("quotation_revision_changes")
    op.drop_index("ix_quotation_revision_comparisons_revision_id", table_name="quotation_revision_comparisons")
    op.drop_index("ix_quotation_revision_comparisons_quotation_id", table_name="quotation_revision_comparisons")
    op.drop_table("quotation_revision_comparisons")
