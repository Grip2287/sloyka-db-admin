// playground/src/admin.tsx — настройка админки для демо-магазина.
// Так же это выглядит в проекте пользователя: dataProvider + config.
import { HttpError, type AuthProvider } from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";
import { defineConfig } from "sloyka-admin";
import { data } from "./data";
import users from "./users.json";
import { OrderList, OrderEdit, OrderCreate } from "./resources/orders";
import {
  CustomerList,
  CustomerShow,
  CustomerEdit,
  CustomerCreate,
} from "./resources/customers";

// Данные в памяти браузера. В настоящем проекте — например,
// simpleRestProvider("/api") из ra-data-simple-rest или свой провайдер.
export const dataProvider = fakeRestDataProvider(
  data,
  import.meta.env.DEV,
  300,
);

// Демо-вход: тестовые пользователи из users.json. Только для показа!
const USER_KEY = "demo-admin-user";
export const authProvider: AuthProvider = {
  login: ({ username, password }) => {
    const user = users.users.find(
      (u) => u.username === username && u.password === password,
    );
    if (!user)
      return Promise.reject(new HttpError("Неверный логин или пароль", 401));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safe } = user;
    localStorage.setItem(USER_KEY, JSON.stringify(safe));
    return Promise.resolve();
  },
  logout: () => {
    localStorage.removeItem(USER_KEY);
    return Promise.resolve();
  },
  checkAuth: () =>
    localStorage.getItem(USER_KEY) ? Promise.resolve() : Promise.reject(),
  checkError: () => Promise.resolve(),
  getIdentity: () => {
    const saved = localStorage.getItem(USER_KEY);
    return Promise.resolve(saved ? JSON.parse(saved) : null);
  },
};

export const config = defineConfig({
  brand: { mark: "М", name: "МОЙ МАГАЗИН" },
  resources: {
    // Свои экраны
    orders: {
      label: "Заказы",
      icon: "journal",
      list: OrderList,
      edit: OrderEdit,
      create: OrderCreate,
      fields: {
        customer_id: "Клиент",
        total: "Сумма",
        status: "Статус",
        date: "Дата",
      },
      recordRepresentation: (r) => `Заказ №${r.id}`,
    },
    customers: {
      label: "Клиенты",
      icon: "users",
      list: CustomerList,
      show: CustomerShow,
      edit: CustomerEdit,
      create: CustomerCreate,
      recordRepresentation: (r) =>
        `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim(),
    },
    // Автоматические экраны: поля и их типы угадываются по данным
    products: {
      label: "Товары",
      icon: "layers",
      fields: {
        name: { label: "Название", required: true, maxLength: 80 },
        category: {
          label: "Категория",
          choices: ["Посуда", "Текстиль", "Свет", "Декор"],
        },
        price: { label: "Цена", required: true },
        stock: "На складе",
      },
    },
  },

  dashboard: [
    {
      type: "alert",
      table: "products",
      title: "Заканчиваются товары: {count}",
      filter: { "stock<": 5 },
      show: "name",
      detail: "stock",
      detailUnit: " шт.",
      text: "Пополните склад.",
    },
    { type: "total", table: "orders", title: "Заказов" },
    {
      type: "total",
      table: "orders",
      title: "Выручка",
      value: "total",
      unit: " ₽",
      filter: { "status!": "cancelled" },
    },
    {
      type: "total",
      table: "orders",
      title: "Средний чек",
      value: "total",
      show: "avg",
      unit: " ₽",
      filter: { "status!": "cancelled" },
    },
    { type: "total", table: "customers", title: "Клиентов" },
    {
      type: "by-month",
      table: "orders",
      title: "Выручка по месяцам",
      date: "date",
      value: "total",
      unit: " ₽",
      note: "Без отменённых заказов",
      filter: { "status!": "cancelled" },
    },
    {
      type: "breakdown",
      table: "orders",
      title: "Заказы по статусам",
      field: "status",
      totalLabel: "заказов",
      labels: {
        new: "Новый",
        paid: "Оплачен",
        shipped: "Отправлен",
        delivered: "Доставлен",
        cancelled: "Отменён",
      },
      order: ["paid", "new", "shipped", "delivered", "cancelled"],
      tones: {
        new: "off",
        shipped: "warn",
        delivered: "ok",
        cancelled: "crit",
      },
    },
    {
      type: "latest",
      table: "orders",
      title: "Последние заказы",
      sort: "date",
      fields: ["id", "date", "customer_id", "total", "status"],
    },
  ],
});
