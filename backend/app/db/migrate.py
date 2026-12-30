"""Apply database migrations, adopting databases created by the pre-Alembic app."""

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.db.session import Base, engine
from app.models import Client, ClientContact, Project, Quotation, QuotationImport, QuotationItem, QuotationRevision


def migrate() -> None:
    config = Config("alembic.ini")
    tables = set(inspect(engine).get_table_names())
    if "alembic_version" not in tables:
        if "quotation_imports" in tables:
            command.stamp(config, "0007_quotation_items_and_imports")
        else:
            Base.metadata.create_all(bind=engine)
            command.stamp(config, "head")
            return
    command.upgrade(config, "head")


if __name__ == "__main__":
    migrate()
