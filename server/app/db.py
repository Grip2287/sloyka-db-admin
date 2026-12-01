"""Подключения: рабочая база (DATABASE_URL) и база сотрудников админки (AUTH_DATABASE_URL)."""

from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


def _py_lower(value: object) -> object:
    return value.lower() if isinstance(value, str) else value


def make_engine(url: str) -> Engine:
    if not url.startswith("sqlite"):
        return create_engine(url, pool_pre_ping=True)

    db_path = url.split("///", 1)[-1]
    if db_path and db_path != ":memory:":
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _sqlite_setup(dbapi_conn, _record) -> None:  # type: ignore[no-untyped-def]
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL")  # чтение не блокирует запись
        cur.execute("PRAGMA busy_timeout=5000")  # ждать, а не падать «database is locked»
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()
        # Встроенный lower() в SQLite понимает только латиницу, этот — любые буквы.
        dbapi_conn.create_function("py_lower", 1, _py_lower, deterministic=True)

    return engine


# Рабочая база
data_engine = make_engine(settings.database_url)

# База сотрудников админки
auth_engine = make_engine(settings.auth_database_url)
AuthSessionLocal = sessionmaker(bind=auth_engine, expire_on_commit=False)


class AuthBase(DeclarativeBase):
    pass


def get_auth_db() -> Iterator[Session]:
    with AuthSessionLocal() as db:
        yield db


def create_auth_tables() -> None:
    from app import models  # noqa: F401 — регистрирует таблицы

    AuthBase.metadata.create_all(auth_engine)
