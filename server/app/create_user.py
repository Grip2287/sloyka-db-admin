"""Создаёт сотрудника для входа в админку или меняет ему пароль.

uv run python -m app.create_user admin "Анна Петрова"
    — спросит пароль дважды (символы не видны)

echo "пароль" | uv run python -m app.create_user admin "Анна Петрова" --password-stdin
    — пароль из стандартного ввода (для скриптов и CI)
"""

import getpass
import sys

from sqlalchemy import select

from app.auth import hash_password
from app.db import AuthSessionLocal, create_auth_tables
from app.models import User

MIN_LENGTH = 8


def main(argv: list[str]) -> int:
    args = [a for a in argv if not a.startswith("--")]
    if not args:
        print(__doc__)
        return 2
    username = args[0]
    full_name = args[1] if len(args) > 1 else username

    if "--password-stdin" in argv:
        # PowerShell добавляет в начало невидимый символ BOM (﻿) — убираем его
        password = sys.stdin.readline().lstrip("﻿").rstrip("\r\n")
    else:
        password = getpass.getpass("Пароль: ")
        if getpass.getpass("Ещё раз: ") != password:
            print("Пароли не совпадают.")
            return 1
    if len(password) < MIN_LENGTH:
        print(f"Пароль слишком короткий: нужно не меньше {MIN_LENGTH} символов.")
        return 1

    create_auth_tables()
    with AuthSessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username))
        if user:
            user.password_hash = hash_password(password)
            user.full_name = full_name
            action = "Пароль обновлён"
        else:
            db.add(User(username=username, full_name=full_name, password_hash=hash_password(password)))
            action = "Сотрудник создан"
        db.commit()
    print(f"{action}: {username} ({full_name})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
