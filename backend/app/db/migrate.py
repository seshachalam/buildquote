"""Apply database migrations, adopting databases created by the pre-Alembic app."""

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import inspect

from app.db.session import Base, engine
from app.models import Client, ClientContact, Project, Quotation, QuotationImport, QuotationItem, QuotationRevision
from app.models.quotation_comparison import QuotationRevisionChange, QuotationRevisionComparison


def migrate() -> None:
    config = Config("alembic.ini")
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    if "alembic_version" not in tables:
        if "quotation_imports" in tables:
            import_columns = {column["name"] for column in inspector.get_columns("quotation_imports")}
            baseline = (
                "0008_quotation_import_metadata"
                if "workbook_metadata" in import_columns
                else "0007_quotation_items_and_imports"
            )
            command.stamp(config, baseline)
        else:
            Base.metadata.create_all(bind=engine)
            command.stamp(config, "head")
            return

    with engine.connect() as connection:
        current_revision = MigrationContext.configure(connection).get_current_revision()
    comparison_tables_exist = {
        "quotation_revision_comparisons",
        "quotation_revision_changes",
    }.issubset(tables)
    if current_revision == "0008_quotation_import_metadata" and comparison_tables_exist:
        command.stamp(config, "0009_quotation_revision_comparisons")
    command.upgrade(config, "head")


if __name__ == "__main__":
    migrate()
