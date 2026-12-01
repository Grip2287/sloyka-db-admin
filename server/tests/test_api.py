"""Проверка на «рабочей» базе со своей структурой.

База — временный файл SQLite, таблицы созданы обычным SQL, как в чужом проекте:
  clients   — ключ client_id, поле created_at с DEFAULT, скрытое поле password_hash
  invoices  — текстовый ключ code (не автонумерация), ссылка на clients, сумма NUMERIC
  audit_log — без первичного ключа (должна быть пропущена)
  pairs     — составной ключ (должна быть пропущена)
"""

import json
import os
import sqlite3
import tempfile

import pytest

_tmp = tempfile.mkdtemp()
_db = os.path.join(_tmp, "work.db")
os.environ.update(
    DATABASE_URL=f"sqlite:///{_db}",
    AUTH_DATABASE_URL=f"sqlite:///{_tmp}/admin.db",
    HIDDEN_FIELDS="clients.password_hash",
    READONLY_FIELDS="clients.created_at",
    TABLES="",
)

with sqlite3.connect(_db) as con:
    con.executescript("""
        CREATE TABLE clients (
            client_id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            email VARCHAR(200) NOT NULL UNIQUE,
            active BOOLEAN NOT NULL DEFAULT 1,
            password_hash TEXT,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE invoices (
            code VARCHAR(20) PRIMARY KEY,
            client_id INTEGER REFERENCES clients(client_id) ON DELETE RESTRICT,
            amount NUMERIC(10, 2) NOT NULL,
            issued DATE NOT NULL,
            note TEXT
        );
        CREATE TABLE audit_log (msg TEXT);
        CREATE TABLE pairs (a INTEGER, b INTEGER, PRIMARY KEY (a, b));
        INSERT INTO clients (name, email, password_hash) VALUES
            ('Ольга Смирнова', 'olga@example.com', 'secret-hash'),
            ('Иван Петров', 'ivan@example.com', NULL),
            ('ООО «Плед и Ко»', 'pled@example.com', NULL);
        INSERT INTO invoices VALUES
            ('INV-1', 1, 1500.50, '2026-03-01', NULL),
            ('INV-2', 1, 99.90, '2026-04-12', 'срочно'),
            ('INV-3', 2, 12000, '2026-05-20', NULL);
    """)

from fastapi.testclient import TestClient  # noqa: E402

from app.auth import hash_password  # noqa: E402
from app.config import settings  # noqa: E402
from app.db import AuthSessionLocal, create_auth_tables  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402

PASSWORD = "test-password-123"


@pytest.fixture(scope="module")
def client() -> TestClient:
    with TestClient(app) as c:
        create_auth_tables()
        with AuthSessionLocal() as db:
            if not db.query(User).filter_by(username="tester").first():
                db.add(User(username="tester", full_name="Тестер", password_hash=hash_password(PASSWORD)))
                db.commit()
        token = c.post("/auth/login", json={"username": "tester", "password": PASSWORD}).json()["token"]
        c.headers["Authorization"] = f"Bearer {token}"
        yield c


def q(**params: object) -> dict[str, str]:
    return {k: json.dumps(v) for k, v in params.items()}


# ---------- Вход ----------


def test_requires_login() -> None:
    with TestClient(app) as anon:
        assert anon.get("/clients").status_code == 401
        assert anon.get("/meta").status_code == 401


def test_wrong_password() -> None:
    with TestClient(app) as anon:
        assert anon.post("/auth/login", json={"username": "tester", "password": "nope"}).status_code == 401


def test_admin_users_not_in_work_db(client: TestClient) -> None:
    with sqlite3.connect(_db) as con:
        names = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert not any(n.startswith("sloyka_admin") for n in names)


def test_cors_preflight_allows_admin_headers(client: TestClient) -> None:
    # Браузер спрашивает разрешение перед запросом списка с заголовками Authorization и Range
    r = client.options(
        "/clients",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,range",
        },
    )
    assert r.status_code == 200
    # Админке нужен доступ к Content-Range, иначе она не узнает общее число записей
    listed = client.get("/clients", headers={"Origin": "http://localhost:5173"})
    assert "content-range" in listed.headers.get("access-control-expose-headers", "").lower()


# ---------- Структура ----------


def test_meta(client: TestClient) -> None:
    meta = client.get("/meta").json()
    res = {r["name"]: r for r in meta["resources"]}
    assert set(res) == {"clients", "invoices"}
    assert "audit_log" in meta["skipped"] and "pairs" in meta["skipped"]

    clients = {f["name"]: f for f in res["clients"]["fields"]}
    assert res["clients"]["primaryKey"] == "client_id"
    assert "password_hash" not in clients  # скрыто
    assert clients["created_at"]["readOnly"] and not clients["created_at"]["required"]
    assert clients["name"]["required"] and clients["active"]["type"] == "boolean"

    invoices = {f["name"]: f for f in res["invoices"]["fields"]}
    assert invoices["client_id"]["reference"] == "clients"
    assert invoices["amount"]["type"] == "number"
    assert invoices["code"]["required"]  # текстовый ключ задаёт человек


# ---------- Чтение ----------


def test_list_adds_id_and_content_range(client: TestClient) -> None:
    r = client.get("/clients", params=q(sort=["name", "ASC"], range=[0, 1]))
    assert r.headers["content-range"] == "clients 0-1/3"
    rows = r.json()
    assert all(row["id"] == row["client_id"] for row in rows)
    assert all("password_hash" not in row for row in rows)


def test_cyrillic_search_and_filters(client: TestClient) -> None:
    found = client.get("/clients", params=q(filter={"q": "плед"})).json()
    assert [c["name"] for c in found] == ["ООО «Плед и Ко»"]

    by_ref = client.get("/invoices", params=q(filter={"client_id": 1})).json()
    assert sorted(i["code"] for i in by_ref) == ["INV-1", "INV-2"]

    many = client.get("/invoices", params=q(filter={"id": ["INV-1", "INV-3"]})).json()
    assert sorted(i["id"] for i in many) == ["INV-1", "INV-3"]

    assert client.get("/invoices", params=q(filter={"nope": 1})).status_code == 400


def test_hidden_field_not_filterable(client: TestClient) -> None:
    assert client.get("/clients", params=q(filter={"password_hash": "x"})).status_code == 400


def test_get_one_by_text_key(client: TestClient) -> None:
    inv = client.get("/invoices/INV-2").json()
    assert inv["id"] == "INV-2" and inv["amount"] == 99.9 and inv["issued"] == "2026-04-12"


# ---------- Запись ----------


def test_create_update_delete(client: TestClient) -> None:
    new = client.post("/clients", json={"name": "Новый", "email": "new@example.com", "created_at": "1999-01-01"})
    assert new.status_code == 201
    body = new.json()
    assert body["active"] is True and body["created_at"] != "1999-01-01"  # DEFAULT, поле только для чтения
    cid = body["id"]

    upd = client.put(f"/clients/{cid}", json={**body, "name": "Переименован", "client_id": 999}).json()
    assert upd["name"] == "Переименован" and upd["id"] == cid  # ключ не меняется

    assert client.delete(f"/clients/{cid}").status_code == 200
    assert client.get(f"/clients/{cid}").status_code == 404


def test_create_with_text_key(client: TestClient) -> None:
    r = client.post("/invoices", json={"code": "INV-9", "client_id": 2, "amount": "10.25", "issued": "2026-06-01"})
    assert r.status_code == 201 and r.json()["id"] == "INV-9"


def test_required_fields(client: TestClient) -> None:
    r = client.post("/invoices", json={"client_id": 1})
    assert r.status_code == 422
    assert "code" in r.json()["message"] and "amount" in r.json()["message"]


def test_bad_value(client: TestClient) -> None:
    r = client.post("/invoices", json={"code": "X", "amount": "много", "issued": "2026-01-01"})
    assert r.status_code == 422 and "amount" in r.json()["message"]


def test_conflicts(client: TestClient) -> None:
    dup = client.post("/clients", json={"name": "Дубль", "email": "olga@example.com"})
    assert dup.status_code == 409
    # У клиента 1 есть счета, ON DELETE RESTRICT не даёт удалить
    assert client.delete("/clients/1").status_code == 409


def test_read_only_mode(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "read_only", True)
    assert client.post("/clients", json={"name": "X", "email": "x@example.com"}).status_code == 403
    assert client.delete("/invoices/INV-3").status_code == 403
    assert client.get("/clients").status_code == 200
