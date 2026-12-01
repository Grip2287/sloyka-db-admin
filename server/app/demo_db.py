"""Демо-база для знакомства с админкой: магазин (клиенты, товары, заказы).

    uv run python -m app.demo_db

Пишет в базу из DATABASE_URL. Запускайте только на пустой или тестовой базе!
Если таблицы customers/products/orders уже есть, команда ничего не делает.
"""

import random
import sys
from datetime import date

from sqlalchemy import Boolean, Column, Date, ForeignKey, Integer, MetaData, String, Table, insert, inspect

from app.db import data_engine

md = MetaData()

customers = Table(
    "customers", md,
    Column("id", Integer, primary_key=True),
    Column("first_name", String(80), nullable=False),
    Column("last_name", String(80), nullable=False, index=True),
    Column("email", String(200), nullable=False, unique=True),
    Column("city", String(80)),
    Column("vip", Boolean, nullable=False, server_default="0"),
    Column("registered_at", Date),
)  # fmt: skip

products = Table(
    "products", md,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("category", String(80), nullable=False),
    Column("price", Integer, nullable=False),
    Column("stock", Integer, nullable=False, server_default="0"),
)  # fmt: skip

orders = Table(
    "orders", md,
    Column("id", Integer, primary_key=True),
    Column("customer_id", ForeignKey("customers.id", ondelete="SET NULL"), index=True),
    Column("product_id", ForeignKey("products.id", ondelete="SET NULL"), index=True),
    Column("quantity", Integer, nullable=False, server_default="1"),
    Column("total", Integer, nullable=False),
    Column("status", String(20), nullable=False, server_default="new"),
    Column("date", Date, nullable=False),
)  # fmt: skip

LAST_NAMES = ["Иванов", "Петров", "Смирнов", "Кузнецов", "Попов", "Соколов", "Лебедев", "Новиков", "Морозов", "Волков"]
FEMALE = ["Анна", "Мария", "Елена", "Ольга", "Наталья"]
MALE = ["Иван", "Дмитрий", "Сергей", "Алексей", "Павел"]
CITIES = ["Москва", "Санкт-Петербург", "Казань", "Екатеринбург", "Новосибирск", "Сочи"]
PRODUCTS = [
    ("Кружка керамическая", "Посуда", 590), ("Чайник стеклянный", "Посуда", 1890),
    ("Плед шерстяной", "Текстиль", 3490), ("Подушка декоративная", "Текстиль", 1290),
    ("Лампа настольная", "Свет", 2790), ("Гирлянда LED", "Свет", 990),
    ("Свеча ароматическая", "Декор", 750), ("Ваза бетонная", "Декор", 2190),
    ("Рамка для фото", "Декор", 450), ("Набор полотенец", "Текстиль", 2490),
    ("Тарелка обеденная", "Посуда", 690), ("Торшер напольный", "Свет", 6990),
]  # fmt: skip
STATUSES = ["new", "paid", "shipped", "delivered", "cancelled"]


def create_demo() -> bool:
    existing = set(inspect(data_engine).get_table_names())
    if existing & {"customers", "products", "orders"}:
        print("Таблицы customers/products/orders уже есть — ничего не меняю.")
        return False

    md.create_all(data_engine)
    rnd = random.Random(42)  # noqa: S311 — демо-данные, не криптография
    today = date.today()

    with data_engine.begin() as conn:
        for i in range(30):
            female = rnd.random() > 0.5
            conn.execute(insert(customers).values(
                first_name=rnd.choice(FEMALE if female else MALE),
                last_name=rnd.choice(LAST_NAMES) + ("а" if female else ""),
                email=f"user{i + 1}@example.com",
                city=rnd.choice(CITIES),
                vip=rnd.random() > 0.8,
                registered_at=date(today.year - 1, rnd.randint(1, 12), rnd.randint(1, 27)),
            ))  # fmt: skip
        for name, category, price in PRODUCTS:
            conn.execute(insert(products).values(name=name, category=category, price=price, stock=rnd.randint(0, 79)))
        for _ in range(80):
            pid = rnd.randint(1, len(PRODUCTS))
            qty = rnd.randint(1, 4)
            conn.execute(insert(orders).values(
                customer_id=rnd.randint(1, 30),
                product_id=pid,
                quantity=qty,
                total=PRODUCTS[pid - 1][2] * qty,
                status=rnd.choice(STATUSES),
                date=date(today.year, rnd.randint(1, today.month), rnd.randint(1, 27)),
            ))  # fmt: skip
    print("Готово: 30 клиентов, 12 товаров, 80 заказов.")
    return True


if __name__ == "__main__":
    sys.exit(0 if create_demo() else 1)
