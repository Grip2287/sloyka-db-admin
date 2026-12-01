// src/admin.config.ts — настройка админки под вашу базу. Единственный файл,
// который обычно нужно править. Программировать не обязательно: всё необязательно,
// без настроек админка сама строит экраны по структуре базы.
import type { ComponentType } from "react";
import type { IconName } from "sloyka";

export interface TableConfig {
  /** Название раздела в меню. По умолчанию — имя таблицы. */
  label?: string;
  /** Иконка Sloyka в меню: "users", "journal", "layers", "grid"… (список — Storybook, «Основа/Иконки»). */
  icon?: IconName;
  /** Подписи полей: { имя_поля: "Подпись" }. По умолчанию — имя поля. */
  fields?: Record<string, string>;
  /** Какие поля и в каком порядке показывать в таблице списка. По умолчанию — первые 6. */
  listFields?: string[];
  /** Как называть одну запись (в заголовках и выпадающих списках): имя поля или функция. */
  recordRepresentation?: string | ((record: Record<string, unknown>) => string);
  /** Скрыть таблицу из меню. */
  hidden?: boolean;
}

export interface CustomScreens {
  list?: ComponentType;
  edit?: ComponentType;
  create?: ComponentType;
  show?: ComponentType;
}

export interface AdminConfig {
  /** Название в шапке, на странице входа и в подвале. */
  brand: { mark: string; name: string };
  /** Порядок разделов в меню. Таблицы, которых нет в списке, идут после. */
  order?: string[];
  /** Настройки отдельных таблиц: ключ — имя таблицы в базе. */
  tables?: Record<string, TableConfig>;
  /**
   * Свои экраны вместо автоматических: ключ — имя таблицы.
   * Пример (экраны магазина из src/resources/ для демо-базы `uv run python -m app.demo_db`):
   *   orders: { list: OrderList, edit: OrderEdit, create: OrderCreate },
   */
  customScreens?: Record<string, CustomScreens>;
}

export const adminConfig: AdminConfig = {
  brand: { mark: "S", name: "SLOYKA" },

  // Пример настройки для демо-базы магазина. Для своей базы замените имена таблиц и полей.
  tables: {
    orders: {
      label: "Заказы",
      icon: "journal",
      fields: {
        customer_id: "Клиент",
        product_id: "Товар",
        quantity: "Кол-во",
        total: "Сумма",
        status: "Статус",
        date: "Дата",
      },
      recordRepresentation: (r) => `Заказ №${r.id}`,
    },
    customers: {
      label: "Клиенты",
      icon: "users",
      fields: {
        first_name: "Имя",
        last_name: "Фамилия",
        city: "Город",
        vip: "VIP",
        registered_at: "Клиент с",
      },
      recordRepresentation: (r) =>
        `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim(),
    },
    products: {
      label: "Товары",
      icon: "layers",
      fields: {
        name: "Название",
        category: "Категория",
        price: "Цена",
        stock: "На складе",
      },
    },
  },

  customScreens: {},
};
