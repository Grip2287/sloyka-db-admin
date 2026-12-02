# sloyka-admin

**Админка для вашего React-проекта одним компонентом.** Ставите пакет, добавляете маршрут `/admin` — и получаете меню, таблицы с поиском и фильтрами, формы правки, удаление с подтверждением, главную с графиками. Логика — [ra-core](https://marmelab.com/react-admin/) (ядро react-admin без Material UI), внешний вид — [Sloyka](https://github.com/Grip2287/sloyka-ui). Подключается так же, как сама Sloyka: `npm install` и `import`.

![Обзор](docs/images/dashboard.jpg)

## Установка

```bash
npm install sloyka-admin sloyka ra-core @tanstack/react-query react-router-dom
```

## Подключение

```tsx
import "sloyka/styles.css";
import { Route } from "react-router-dom";
import simpleRestProvider from "ra-data-simple-rest";
import { SloykaAdmin, defineConfig } from "sloyka-admin";

const config = defineConfig({
  brand: { mark: "М", name: "МОЙ МАГАЗИН" },
  resources: {
    orders: { label: "Заказы", icon: "journal" },
    customers: { label: "Клиенты", icon: "users" },
    products: { label: "Товары", icon: "layers", fields: { price: "Цена" } },
  },
});

// где-то среди маршрутов вашего проекта
<Route
  path="/admin/*"
  element={
    <SloykaAdmin
      basename="/admin"
      dataProvider={simpleRestProvider("/api")}
      config={config}
    />
  }
/>;
```

Готово: `http://ваш-сайт/admin`. Если в проекте нет react-router, просто отрисуйте `<SloykaAdmin … />`: админка заведёт свой роутер с адресами вида `#/orders`.

## Откуда данные

Через любой **dataProvider** ra-core: [ra-data-simple-rest](https://github.com/marmelab/react-admin/tree/master/packages/ra-data-simple-rest), json-server, Supabase, Firebase, GraphQL или свой (объект с методами `getList`, `getOne`, `getMany`, `create`, `update`, `delete` и др.). Список готовых — [в документации react-admin](https://marmelab.com/react-admin/DataProviderList.html).

Поля и их типы админка **угадывает по самим записям**: числа, даты, да/нет, длинный текст, связи `customer_id` → раздел `customers`. Что угадано не так — уточните в `config.resources.<раздел>.fields`.

## Возможности

| | |
|---|---|
| 🧩 **Один компонент** | `<SloykaAdmin>` встаёт в маршрут вашего проекта, ничего отдельно запускать не нужно |
| 🪄 **Экраны сами** | Меню, колонки, поля форм, выпадающие списки для связей — по данным и настройкам |
| 🔍 **Списки** | Поиск, фильтры, сортировка, постраничный вывод, всё в адресе страницы |
| ✏️ **Правка** | Проверка обязательных полей и длины; удаление с подтверждением |
| 📊 **Главная** | Показатели, графики по месяцам, диаграммы, предупреждения, последние записи — в `config.dashboard` |
| 🛡️ **Только чтение** | `readOnly` для всей админки или отдельного раздела |
| 👤 **Вход** | Любой `authProvider` ra-core; без него админка открывается без логина |
| 🎨 **Sloyka** | Светлая и тёмная тема, адаптив, единый вид; `sloyka-check` при сборке |
| 🛠️ **Свои экраны** | Для важных разделов — `list`, `edit`, `create`, `show` в настройках раздела |

![Автоматический список](docs/images/list.jpg)

## Свойства `<SloykaAdmin>`

| Свойство | Что это |
|---|---|
| `dataProvider` | **обязательно.** Откуда брать данные |
| `config` | **обязательно.** Разделы, подписи, главная — см. [руководство](docs/USER_GUIDE.md) |
| `authProvider` | вход сотрудников; без него — без логина |
| `basename` | путь админки в вашем роутере, например `"/admin"` |
| `dashboard` | своя главная страница вместо виджетов |
| `i18nProvider` | тексты ядра; по умолчанию русский |
| `withProviders` | `false`, если `ThemeProvider` и `ToastProvider` Sloyka уже есть в проекте |
| `children` | дополнительные `<Resource>` и `<CustomRoutes>` ra-core |

## Разработка библиотеки

```bash
npm install
npm run dev      # демо-проект playground/: сайт «Мой магазин» с админкой на /admin (логин janedoe / password)
npm run build    # sloyka-check + типы + сборка dist/
```

```
src/                 библиотека
  SloykaAdmin.tsx    компонент целиком
  config.ts          типы настроек (AdminConfig)
  schema.ts          поля раздела: из настроек + угаданные по записям
  stats.ts           подсчёт виджетов главной
  generic/           автоматические экраны: список, форма, главная
  layout/            каркас (шапка, меню, подвал) и вход
  inputs.tsx         поля форм для своих экранов
playground/          пример «готового проекта» с подключённой админкой и своими экранами
```

## Лицензия

[MIT](LICENSE)
