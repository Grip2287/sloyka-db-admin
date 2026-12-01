"""CRUD для любой таблицы из каталога по протоколу ra-data-simple-rest.

Админка шлёт:
  GET    /orders?sort=["date","DESC"]&range=[0,9]&filter={"status":"paid"}
  GET    /orders/1005
  POST   /orders            (тело — новая запись)
  PUT    /orders/1005       (тело — запись целиком)
  DELETE /orders/1005
и для списка ждёт заголовок Content-Range: orders 0-9/80.

Админке нужно поле id у каждой записи. Если первичный ключ называется иначе
(order_id, uuid…), сервер добавляет в ответ id с тем же значением.
"""

import json
from typing import Any

from fastapi import HTTPException
from sqlalchemy import delete, func, insert, or_, select, update
from sqlalchemy.engine import Engine, RowMapping
from sqlalchemy.exc import DataError, IntegrityError

from app.catalog import BadValue, FieldInfo, TableInfo, to_db, to_json


def _bad(msg: str, code: int = 400) -> HTTPException:
    return HTTPException(status_code=code, detail=msg)


def _json_param(raw: str | None, default: Any, name: str) -> Any:
    if not raw:
        return default
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise _bad(f"Параметр {name} должен быть JSON") from e


def _field(t: TableInfo, name: str) -> FieldInfo:
    if name == "id":
        return t.pk
    f = t.fields.get(name)
    if f is None:
        raise _bad(f"У таблицы «{t.name}» нет поля «{name}»")
    return f


def _value(f: FieldInfo, raw: Any) -> Any:
    try:
        return to_db(f, raw)
    except BadValue as e:
        raise _bad(f"Неверное значение поля «{f.name}»: {raw!r}", 422) from e


def record(t: TableInfo, row: RowMapping) -> dict[str, Any]:
    out = {name: to_json(row[name]) for name in t.fields}
    out["id"] = out[t.pk.name]
    return out


def _contains(dialect: str, f: FieldInfo, text: str):  # type: ignore[no-untyped-def]
    """Подстрока без учёта регистра, в том числе для кириллицы."""
    pattern = f"%{text.lower()}%"
    if dialect == "sqlite":
        return func.py_lower(f.column).like(pattern)  # функция из db.py
    return f.column.ilike(pattern)


def _where(t: TableInfo, filters: Any, dialect: str) -> list[Any]:
    if not isinstance(filters, dict):
        raise _bad("filter должен быть объектом")
    conds: list[Any] = []
    for name, raw in filters.items():
        if raw is None or raw == "":
            continue
        if name == "q":
            text = str(raw).strip()
            if t.search_fields:
                conds.append(or_(*(_contains(dialect, f, text) for f in t.search_fields)))
            continue
        f = _field(t, name)
        if isinstance(raw, list):
            conds.append(f.column.in_([_value(f, v) for v in raw]))
        else:
            conds.append(f.column == _value(f, raw))
    return conds


def list_records(
    engine: Engine, t: TableInfo, sort: str | None, range_: str | None, filter_: str | None
) -> tuple[list[dict[str, Any]], str]:
    filters = _json_param(filter_, {}, "filter")
    sort_field, sort_order = _json_param(sort, ["id", "ASC"], "sort")
    start, end = _json_param(range_, [0, 24], "range")
    if not (isinstance(start, int) and isinstance(end, int) and 0 <= start <= end):
        raise _bad("range должен быть [начало, конец]")
    end = min(end, start + 999)  # не больше 1000 записей за раз

    conds = _where(t, filters, engine.dialect.name)
    col = _field(t, sort_field).column
    order = col.desc() if str(sort_order).upper() == "DESC" else col.asc()
    columns = [f.column for f in t.fields.values()]

    with engine.connect() as conn:
        total = conn.scalar(select(func.count()).select_from(t.table).where(*conds)) or 0
        rows = (
            conn.execute(
                select(*columns).where(*conds).order_by(order, t.pk.column).offset(start).limit(end - start + 1)
            )
            .mappings()
            .all()
        )

    last = start + len(rows) - 1 if rows else start
    return [record(t, r) for r in rows], f"{t.name} {start}-{last}/{total}"


def get_one(engine: Engine, t: TableInfo, record_id: str) -> dict[str, Any]:
    columns = [f.column for f in t.fields.values()]
    with engine.connect() as conn:
        row = conn.execute(select(*columns).where(t.pk.column == _value(t.pk, record_id))).mappings().first()
    if row is None:
        raise _bad("Запись не найдена", 404)
    return record(t, row)


def _values(t: TableInfo, body: dict[str, Any], creating: bool) -> dict[str, Any]:
    """Тело запроса → значения для записи. Только существующие, редактируемые поля."""
    values: dict[str, Any] = {}
    missing: list[str] = []
    for f in t.fields.values():
        if f.readonly:
            continue
        if f is t.pk and (f.generated or not creating):
            continue  # ключ ставит база, а у существующей записи его не меняем
        if f.name not in body:
            if creating and f.required:
                missing.append(f.name)
            continue
        value = _value(f, body[f.name])
        if value is None and not f.nullable:
            missing.append(f.name)
            continue
        values[f.name] = value
    if missing:
        raise _bad(f"Заполните поля: {', '.join(missing)}", 422)
    return values


def _write(engine: Engine, stmt: Any) -> RowMapping | None:
    try:
        with engine.begin() as conn:
            res = conn.execute(stmt)
            return res.mappings().first() if res.returns_rows else None
    except IntegrityError as e:
        raise _bad("Запись конфликтует с другими данными (повтор уникального значения или неверная ссылка)", 409) from e
    except DataError as e:
        raise _bad("База отклонила значение: проверьте формат и длину полей", 422) from e


def create(engine: Engine, t: TableInfo, body: dict[str, Any]) -> dict[str, Any]:
    columns = [f.column for f in t.fields.values()]
    row = _write(engine, insert(t.table).values(**_values(t, body, creating=True)).returning(*columns))
    assert row is not None
    return record(t, row)


def update_one(engine: Engine, t: TableInfo, record_id: str, body: dict[str, Any]) -> dict[str, Any]:
    values = _values(t, body, creating=False)
    if not values:
        return get_one(engine, t, record_id)
    columns = [f.column for f in t.fields.values()]
    stmt = update(t.table).where(t.pk.column == _value(t.pk, record_id)).values(**values).returning(*columns)
    row = _write(engine, stmt)
    if row is None:
        raise _bad("Запись не найдена", 404)
    return record(t, row)


def delete_one(engine: Engine, t: TableInfo, record_id: str) -> dict[str, Any]:
    before = get_one(engine, t, record_id)
    _write(engine, delete(t.table).where(t.pk.column == _value(t.pk, record_id)))
    return before
