"""Приложение FastAPI: вход, структура базы (/meta) и CRUD для каждой показанной таблицы."""

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Body, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import auth, crud
from app.catalog import Catalog, TableInfo, load_catalog
from app.config import settings
from app.db import create_auth_tables, data_engine

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

state: dict[str, Catalog] = {}


def catalog() -> Catalog:
    return state["catalog"]


def table(name: str) -> TableInfo:
    t = catalog().tables.get(name)
    if t is None:
        raise HTTPException(status_code=404, detail=f"Таблица «{name}» не найдена или скрыта")
    return t


def writable() -> None:
    if settings.read_only:
        raise HTTPException(status_code=403, detail="Включён режим «только чтение» (READ_ONLY=true)")


@asynccontextmanager
async def lifespan(_app: FastAPI):  # type: ignore[no-untyped-def]
    create_auth_tables()
    state["catalog"] = load_catalog(data_engine)
    yield


app = FastAPI(
    title="Sloyka Admin API",
    lifespan=lifespan,
    docs_url="/docs" if settings.docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.docs_enabled else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    # Range шлёт ra-data-simple-rest при запросе списка
    allow_headers=["Authorization", "Content-Type", "Accept", "Range"],
    expose_headers=["Content-Range"],  # без этого админка не узнает, сколько всего записей
)


# Ошибки в формате, который понимает админка: {"message": "..."}
@app.exception_handler(HTTPException)
async def http_error(_req: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse({"message": exc.detail, "detail": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_req: Request, exc: RequestValidationError) -> JSONResponse:
    fields = ", ".join(str(err["loc"][-1]) for err in exc.errors())
    msg = f"Проверьте поля: {fields}"
    return JSONResponse({"message": msg, "detail": msg}, status_code=422)


@app.get("/health", tags=["service"])
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(auth.router)

protected = [Depends(auth.require_user)]


@app.get("/meta", tags=["service"], dependencies=protected)
def meta() -> dict[str, Any]:
    """Структура базы для админки: таблицы, поля, типы, связи."""
    return catalog().meta()


@app.get("/{name}", tags=["data"], dependencies=protected)
def list_(
    name: str,
    response: Response,
    sort: str | None = Query(default=None),
    range: str | None = Query(default=None),  # noqa: A002 — так называет параметр react-admin
    filter: str | None = Query(default=None),  # noqa: A002
) -> list[dict[str, Any]]:
    rows, content_range = crud.list_records(data_engine, table(name), sort, range, filter)
    response.headers["Content-Range"] = content_range
    return rows


@app.get("/{name}/{record_id}", tags=["data"], dependencies=protected)
def get_one(name: str, record_id: str) -> dict[str, Any]:
    return crud.get_one(data_engine, table(name), record_id)


@app.post("/{name}", tags=["data"], status_code=201, dependencies=[*protected, Depends(writable)])
def create(name: str, body: dict[str, Any] = Body(...)) -> dict[str, Any]:
    return crud.create(data_engine, table(name), body)


@app.put("/{name}/{record_id}", tags=["data"], dependencies=[*protected, Depends(writable)])
def update(name: str, record_id: str, body: dict[str, Any] = Body(...)) -> dict[str, Any]:
    return crud.update_one(data_engine, table(name), record_id, body)


@app.delete("/{name}/{record_id}", tags=["data"], dependencies=[*protected, Depends(writable)])
def remove(name: str, record_id: str) -> dict[str, Any]:
    return crud.delete_one(data_engine, table(name), record_id)
