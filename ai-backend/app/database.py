from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.config import DATABASE_URL


engine: Engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)


def init_database() -> None:
    schema_path = Path(__file__).resolve().parents[2] / "database" / "schema.sql"
    schema = schema_path.read_text(encoding="utf-8")

    with engine.begin() as connection:
        for statement in (item.strip() for item in schema.split(";")):
            if statement:
                connection.execute(text(statement))


def check_database() -> bool:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
