# Руководство: sloyka-admin

## 1. Установка в готовый проект

Нужен React-проект (Vite, Next.js, CRA, Remix — любой) на React 18 или 19.

```bash
npm install sloyka-admin sloyka ra-core @tanstack/react-query react-router-dom
```

Стили Sloyka подключаются один раз, в точке входа проекта:

```ts
import "sloyka/styles.css";
```

## 2. Маршрут `/admin`

**Проект на react-router** — добавьте маршрут со звёздочкой и укажите `basename`:

```tsx
<Route
  path="/admin/*"
  element={<SloykaAdmin basename="/admin" dataProvider={dataProvider} config={config} />}
/>
```

**Next.js (App Router)** — страница `app/admin/[[...slug]]/page.tsx`:

```tsx
"use client";
import "sloyka/styles.css";
import { SloykaAdmin } from "sloyka-admin";
import { config, dataProvider } from "@/admin";

export default function AdminPage() {
  // Без роутера react-router админка использует адреса вида /admin#/orders
  return <SloykaAdmin dataProvider={dataProvider} config={config} />;
}
```

**Без роутера** — просто отрисуйте `<SloykaAdmin … />` где нужно: адреса внутри админки будут вида `#/orders`.

## 3. Данные: dataProvider

Админка ничего не знает о вашей базе — она ходит за данными через **dataProvider** ra-core.

| Ваш бэкенд | Что взять |
|---|---|
| REST: `GET /orders?sort=…&range=…&filter=…`, ответ с `Content-Range` | `ra-data-simple-rest` |
| json-server / похожие | `ra-data-json-server` |
| Supabase, Firebase, Hasura, GraphQL, Strapi, Directus… | готовые провайдеры из [списка react-admin](https://marmelab.com/react-admin/DataProviderList.html) |
| Своё API | свой объект с методами `getList`, `getOne`, `getMany`, `getManyReference`, `create`, `update`, `updateMany`, `delete`, `deleteMany` |

У каждой записи должно быть поле `id`.

Токен в запросах (пример для simple-rest):

```ts
import { fetchUtils } from "ra-core";
import simpleRestProvider from "ra-data-simple-rest";

const httpClient = (url: string, options: fetchUtils.Options = {}) => {
  const headers = new Headers(options.headers ?? { Accept: "application/json" });
  const token = localStorage.getItem("token");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetchUtils.fetchJson(url, { ...options, headers });
};

export const dataProvider = simpleRestProvider("/api", httpClient);
```

## 4. Настройки: config

```ts
import { defineConfig } from "sloyka-admin";

export const config = defineConfig({
  brand: { mark: "М", name: "МОЙ МАГАЗИН" },  // шапка, вход, подвал
  title: "Панель администрирования",          // подпись в шапке
  readOnly: false,                            // только просмотр для всех разделов
  resources: {                                // порядок ключей = порядок в меню
    orders: {
      label: "Заказы",
      icon: "journal",                        // иконки Sloyka: users, layers, grid…
      fields: {
        customer_id: "Клиент",                // только подпись
        status: { label: "Статус", choices: ["new", "paid", "cancelled"] },
        total: { label: "Сумма", type: "number", required: true },
        comment: { label: "Комментарий", type: "text", maxLength: 500 },
      },
      listFields: ["id", "date", "customer_id", "total", "status"],
      recordRepresentation: (r) => `Заказ №${r.id}`,
    },
    customers: { label: "Клиенты", icon: "users", recordRepresentation: "email" },
    logs: { hidden: true, readOnly: true },
  },
});
```

### Поля

Без настроек поля и типы угадываются по последним 25 записям раздела:

| Значение в данных | Тип | В форме |
|---|---|---|
| `true` / `false` | boolean | переключатель |
| целое / дробное число | integer / number | поле числа |
| `"2026-03-01"` | date | выбор даты |
| `"2026-03-01T10:00"` | datetime | текст с подсказкой |
| строка длиннее 120 символов или с переносами | text | многострочное поле |
| объект или массив | json | только просмотр |
| `customer_id`, и есть раздел `customers` | связь | выпадающий список записей `customers` |

Для пустого раздела (записей ещё нет) перечислите поля в `fields` — иначе форма создания будет пустой.

Описание поля: `label`, `type`, `required`, `readOnly`, `maxLength`, `choices` (варианты → выпадающий список), `reference` (раздел для связи).

## 5. Главная страница: config.dashboard

Без `dashboard` на главной — карточки разделов с количеством записей. Виджеты:

```ts
dashboard: [
  { type: "alert", table: "products", title: "Заканчиваются товары: {count}",
    filter: { "stock<": 5 }, show: "name", detail: "stock", detailUnit: " шт." },
  { type: "total", table: "orders", title: "Заказов" },
  { type: "total", table: "orders", title: "Выручка", value: "total", unit: " ₽",
    filter: { "status!": "cancelled" } },
  { type: "total", table: "orders", title: "Средний чек", value: "total", show: "avg" },
  { type: "by-month", table: "orders", title: "Выручка по месяцам", date: "date", value: "total" },
  { type: "breakdown", table: "orders", title: "По статусам", field: "status",
    labels: { paid: "Оплачен" }, tones: { cancelled: "crit" } },
  { type: "latest", table: "orders", title: "Последние заказы", sort: "date" },
],
```

Условия `filter`: `"поле"` — равно (или одно из массива), `"поле!"` — не равно, `"поле<"`, `"поле<="`, `"поле>"`, `"поле>="`.

Числа считаются **в браузере** по последним `statsLimit` записям раздела (по умолчанию 1000). Если записей больше, на графике будет пометка «по последним записям». Для больших таблиц сделайте свою главную (`dashboard={MyDashboard}`) и берите итоги со своего API.

## 6. Вход: authProvider

Без `authProvider` админка открывается без логина — защитите адрес сами (например, админка видна только вошедшим в ваш сайт). С `authProvider` появляется страница входа Sloyka и кнопка выхода:

```ts
const authProvider: AuthProvider = {
  login: async ({ username, password }) => { /* POST /api/login, сохранить токен */ },
  logout: async () => { localStorage.removeItem("token"); },
  checkAuth: async () => { if (!localStorage.getItem("token")) throw new Error(); },
  checkError: async (e) => { if (e?.status === 401) throw e; },
  getIdentity: async () => ({ id: 1, fullName: "Анна" }),
};
```

## 7. Свои экраны

Для важных разделов — свои экраны вместо автоматических:

```ts
resources: {
  orders: { label: "Заказы", list: OrderList, edit: OrderEdit, create: OrderCreate },
}
```

Свои экраны собираются из компонентов Sloyka и хуков ra-core. Готовые детали из `sloyka-admin`: поля форм (`TextInput`, `NumberInput`, `SelectInput`, `DateInput`, `SwitchInput`, `TextareaInput`, `ReferenceSelectInput`), `RouterLink`, `ListPagination`, `useSearchFilter`, `useSelectFilter`, `useSortSelect`, а также автоматические `GenericList`, `GenericEdit`, `FieldValue` — как основа. Пример — `playground/src/resources/`.

Ссылки внутри админки пишутся от её корня: `href="/orders"` через `linkAs={RouterLink}` — `basename` подставится сам.

## 8. Частые проблемы

| Что видно | Причина |
|---|---|
| Пустая страница, ошибка «useNavigate() may be used only in the context of a <Router>» | маршрут без `/*`: нужен `path="/admin/*"` |
| Ссылки ведут на `/orders` вместо `/admin/orders` | не указан `basename="/admin"` |
| Нет стилей | не подключён `sloyka/styles.css` |
| Две копии React / ra-core, ошибки хуков | версии в проекте не совпадают с `peerDependencies` — выполните `npm ls ra-core react` |
| Поле показано не тем типом | уточните `type` в `config.resources.<раздел>.fields` |
| Форма создания пустая | в разделе нет записей — перечислите поля в `fields` |
