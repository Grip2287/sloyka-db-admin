"""Вход в админку: пароль → токен. Токен передаётся в заголовке Authorization: Bearer <токен>."""

import hashlib
import hmac
import secrets
import time
from collections import defaultdict
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_auth_db as get_db
from app.models import AuthSession, User
from app.schemas import LoginIn

# ---------- Пароли: scrypt из стандартной библиотеки ----------

_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P)
    return f"scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        check = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p))
    except ValueError:
        return False
    return hmac.compare_digest(check.hex(), digest)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# ---------- Защита от перебора: 5 ошибок подряд → пауза 60 секунд ----------

_MAX_FAILS, _LOCK_SECONDS = 5, 60
_fails: dict[str, list[float]] = defaultdict(list)


def _check_lock(username: str) -> None:
    now = time.monotonic()
    recent = [t for t in _fails[username] if now - t < _LOCK_SECONDS]
    _fails[username] = recent
    if len(recent) >= _MAX_FAILS:
        raise HTTPException(status_code=429, detail="Слишком много попыток входа. Подождите минуту")


# ---------- Проверка токена для всех защищённых адресов ----------


def require_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Нужно войти")
    session = db.scalar(
        select(AuthSession).where(AuthSession.token_hash == _token_hash(authorization.removeprefix("Bearer ")))
    )
    now = datetime.now(UTC)
    if session is None or session.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(status_code=401, detail="Сессия закончилась, войдите снова")
    user = db.get(User, session.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Нужно войти")
    return user


# ---------- Адреса /auth ----------

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(user: User) -> dict[str, object]:
    return {"id": user.id, "username": user.username, "fullName": user.full_name}


@router.post("/login")
def login(data: LoginIn, db: Session = Depends(get_db)) -> dict[str, object]:
    _check_lock(data.username)
    user = db.scalar(select(User).where(User.username == data.username))
    if user is None or not verify_password(data.password, user.password_hash):
        _fails[data.username].append(time.monotonic())
        raise HTTPException(status_code=401, detail="Неверный логин или пароль")
    _fails.pop(data.username, None)

    token = secrets.token_urlsafe(32)
    db.execute(delete(AuthSession).where(AuthSession.expires_at < datetime.now(UTC)))  # чистим старые входы
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=_token_hash(token),
            expires_at=datetime.now(UTC) + timedelta(hours=settings.session_hours),
        )
    )
    db.commit()
    return {"token": token, "user": _user_out(user)}


@router.post("/logout")
def logout(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> dict[str, bool]:
    if authorization and authorization.startswith("Bearer "):
        db.execute(
            delete(AuthSession).where(AuthSession.token_hash == _token_hash(authorization.removeprefix("Bearer ")))
        )
        db.commit()
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(require_user)) -> dict[str, object]:
    return _user_out(user)
