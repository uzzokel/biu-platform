from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

connect_args = (
    {"check_same_thread": False}
    if settings.DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_sqlite_baseline_columns() -> None:
    """Add baseline_value to existing SQLite tables if missing (no-op on Postgres)."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return

    target_tables = ("department_kpis", "parastatal_records")
    with engine.begin() as conn:
        inspector = inspect(conn)
        existing_tables = set(inspector.get_table_names())

        for table in target_tables:
            if table not in existing_tables:
                continue
            columns = {col["name"] for col in inspector.get_columns(table)}
            if "baseline_value" not in columns:
                conn.execute(
                    text(
                        f"ALTER TABLE {table} "
                        "ADD COLUMN baseline_value FLOAT NOT NULL DEFAULT 0.0"
                    )
                )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()