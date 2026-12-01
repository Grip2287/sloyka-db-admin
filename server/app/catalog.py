"""Чтение структуры рабочей базы: таблицы, поля, типы, ключи и связи.

Сервер ничего в базе не создаёт и не меняет — только читает её описание
и по нему понимает, какие поля показывать и как проверять ввод.
"""

import logging
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    Float,
    Integer,
    LargeBinary,
    MetaData,
    Numeric,
    Table,
    Text,
    Time,
    Uuid,
    inspect,
)
from sqlalchemy.engine import Engine
from sqlalchemy.types import String, TypeEngine

from app.config import settings

log = logging.getLogger("catalog")

# Таблицы, которые никогда не показываем
SERVICE_TABLES = {"alembic_version", "sloyka_admin_users", "sloyka_admin_sessions", "sqlite_sequence"}

# Типы полей, понятные админке
WRITABLE = {"string", "text", "integer", "number", "boolean", "date", "datetime", "time", "uuid", "enum"}


def kind_of(t: TypeEngine) -> str:
    """Тип колонки базы → тип поля в админке."""
    if isinstance(t, Boolean):
        return "boolean"
    if isinstance(t, Integer):
        return "integer"
    if isinstance(t, Numeric | Float):
        return "number"
    if isinstance(t, DateTime):
        return "datetime"
    if isinstance(t, Date):
        return "date"
    if isinstance(t, Time):
        return "time"
    if isinstance(t, Uuid):
        return "uuid"
    if isinstance(t, Enum):
        return "enum"
    if isinstance(t, Text):
        return "text"
    if isinstance(t, String):
        return "text" if (t.length or 0) > 255 else "string"
    if isinstance(t, LargeBinary):
        return "binary"
    if isinstance(t, JSON):
        return "json"
    return "other"


@dataclass
class FieldInfo:
    name: str
    kind: str
    column: Column[Any]
    nullable: bool
    generated: bool  # значение ставит база (автонумерация, DEFAULT)
    readonly: bool
    max_length: int | None = None
    choices: list[str] | None = None
    reference: str | None = None  # таблица, на которую ссылается поле

    @property
    def required(self) -> bool:
        return not self.nullable and not self.generated and not self.readonly

    def meta(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "type": self.kind,
            "required": self.required,
            "nullable": self.nullable,
            "readOnly": self.readonly,
            "maxLength": self.max_length,
            "choices": self.choices,
            "reference": self.reference,
        }


@dataclass
class TableInfo:
    name: str
    table: Table
    pk: FieldInfo
    fields: dict[str, FieldInfo] = field(default_factory=dict)

    @property
    def search_fields(self) -> list[FieldInfo]:
        return [f for f in self.fields.values() if f.kind in ("string", "text", "enum")]

    def meta(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "primaryKey": self.pk.name,
            "fields": [f.meta() for f in self.fields.values()],
        }


@dataclass
class Catalog:
    tables: dict[str, TableInfo] = field(default_factory=dict)
    skipped: dict[str, str] = field(default_factory=dict)  # таблица → почему не показана

    def meta(self) -> dict[str, Any]:
        return {
            "readOnly": settings.read_only,
            "resources": [t.meta() for t in self.tables.values()],
            "skipped": self.skipped,
        }


def _is_generated(col: Column[Any], dialect: str) -> bool:
    if col.server_default is not None or col.identity is not None:
        return True
    # INTEGER PRIMARY KEY в SQLite — автонумерация
    return bool(col.primary_key and isinstance(col.type, Integer) and dialect == "sqlite")


def load_catalog(engine: Engine) -> Catalog:
    dialect = engine.dialect.name
    schema = settings.db_schema
    md = MetaData()
    names = inspect(engine).get_table_names(schema=schema)
    wanted = settings.table_list or [n for n in names if n not in SERVICE_TABLES and not n.startswith("sqlite_")]

    cat = Catalog()
    missing = [n for n in wanted if n not in names]
    for n in missing:
        cat.skipped[n] = "таблицы нет в базе"
    md.reflect(engine, schema=schema, only=[n for n in wanted if n in names])

    for table in md.tables.values():
        name = table.name
        pks = list(table.primary_key.columns)
        if len(pks) != 1:
            cat.skipped[name] = "нужен первичный ключ из одного поля"
            continue
        if "id" in table.columns and not table.columns["id"].primary_key:
            cat.skipped[name] = "поле id есть, но это не первичный ключ"
            continue

        fields: dict[str, FieldInfo] = {}
        for col in table.columns:
            full = f"{name}.{col.name}"
            kind = kind_of(col.type)
            if full in settings.hidden_set or kind == "binary":
                continue
            fk = next(iter(col.foreign_keys), None)
            fields[col.name] = FieldInfo(
                name=col.name,
                kind=kind,
                column=col,
                # SQLite помечает текстовый первичный ключ как «может быть NULL», но ключ пустым не бывает
                nullable=bool(col.nullable) and not col.primary_key,
                generated=_is_generated(col, dialect),
                readonly=settings.read_only or full in settings.readonly_set or kind not in WRITABLE,
                max_length=getattr(col.type, "length", None),
                choices=list(col.type.enums) if isinstance(col.type, Enum) else None,
                reference=fk.column.table.name if fk is not None else None,
            )
        pk_name = pks[0].name
        if pk_name not in fields:
            cat.skipped[name] = "первичный ключ скрыт в HIDDEN_FIELDS"
            continue
        cat.tables[name] = TableInfo(name=name, table=table, pk=fields[pk_name], fields=fields)

    # Ссылки только на показанные таблицы и только на их первичный ключ
    for t in cat.tables.values():
        for f in t.fields.values():
            if f.reference is None:
                continue
            target = cat.tables.get(f.reference)
            fk = next(iter(f.column.foreign_keys))
            if target is None or fk.column.name != target.pk.name:
                f.reference = None

    for n, why in cat.skipped.items():
        log.warning("Таблица %s не показана: %s", n, why)
    log.info("Таблицы в админке: %s", ", ".join(cat.tables) or "нет")
    return cat


# ---------- Приведение значений ----------


class BadValue(ValueError):
    pass


def to_db(f: FieldInfo, value: Any) -> Any:
    """Значение из JSON → значение для колонки базы. Ошибка → BadValue."""
    if value is None or (value == "" and f.kind not in ("string", "text")):
        return None
    try:
        match f.kind:
            case "integer":
                return int(value)
            case "number":
                return (
                    Decimal(str(value))
                    if isinstance(f.column.type, Numeric) and f.column.type.asdecimal
                    else float(value)
                )
            case "boolean":
                return value if isinstance(value, bool) else str(value).lower() in ("1", "true", "yes", "да")
            case "date":
                return value if isinstance(value, date) else date.fromisoformat(str(value)[:10])
            case "datetime":
                return (
                    value if isinstance(value, datetime) else datetime.fromisoformat(str(value).replace("Z", "+00:00"))
                )
            case "time":
                return value if isinstance(value, time) else time.fromisoformat(str(value))
            case "uuid":
                return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
            case "enum":
                if f.choices and str(value) not in f.choices:
                    raise BadValue(value)
                return str(value)
            case _:
                text = str(value)
                if f.max_length and len(text) > f.max_length:
                    raise BadValue(value)
                return text
    except (TypeError, ValueError, InvalidOperation) as e:
        raise BadValue(value) from e


def to_json(value: Any) -> Any:
    """Значение из базы → значение для JSON-ответа."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime | date | time):
        return value.isoformat()
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, bytes | memoryview):
        return None
    return value
