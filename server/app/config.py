"""Настройки сервера из переменных окружения и файла .env (описание — в .env.example)."""

from pydantic_settings import BaseSettings, SettingsConfigDict


def _split(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Рабочая база, которую показывает админка. Сервер её структуру не меняет.
    database_url: str = "sqlite:///./data/demo.db"
    # Схема PostgreSQL (по умолчанию public). Для SQLite не нужна.
    db_schema: str | None = None
    # Какие таблицы показать (через запятую). Пусто — все, кроме служебных.
    tables: str = ""
    # true — только просмотр: создавать, менять и удалять нельзя.
    read_only: bool = False
    # Поля «только для чтения» и скрытые поля: таблица.поле через запятую.
    readonly_fields: str = ""
    hidden_fields: str = ""

    # Отдельная маленькая база для сотрудников админки и их входов.
    # Рабочую базу сервер не трогает.
    auth_database_url: str = "sqlite:///./data/admin.db"
    session_hours: int = 12

    cors_origins: str = "http://localhost:5173"
    docs_enabled: bool = True

    @property
    def table_list(self) -> list[str]:
        return _split(self.tables)

    @property
    def readonly_set(self) -> set[str]:
        return set(_split(self.readonly_fields))

    @property
    def hidden_set(self) -> set[str]:
        return set(_split(self.hidden_fields))

    @property
    def cors_list(self) -> list[str]:
        return _split(self.cors_origins)


settings = Settings()
