"""Тело запроса входа. Записи таблиц проверяются по структуре базы (catalog.py)."""

from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)
