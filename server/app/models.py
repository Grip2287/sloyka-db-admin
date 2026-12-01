"""Таблицы сотрудников админки. Лежат в AUTH_DATABASE_URL, а не в рабочей базе."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import AuthBase


class User(AuthBase):
    """Сотрудник, который входит в админку."""

    __tablename__ = "sloyka_admin_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True)
    full_name: Mapped[str] = mapped_column(String(160))
    password_hash: Mapped[str] = mapped_column(String(300))


class AuthSession(AuthBase):
    """Вход сотрудника. Храним только хэш токена: утечка базы не даёт войти."""

    __tablename__ = "sloyka_admin_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("sloyka_admin_users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
