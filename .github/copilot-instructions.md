Правила проекта — в файле AGENTS.md в корне репозитория. Прочитай и выполняй его.

- Это npm-библиотека `sloyka-admin`: компонент `<SloykaAdmin dataProvider config />` вставляется в готовый React-проект маршрутом `/admin/*` с `basename="/admin"`. Своего сервера нет, данные — через dataProvider ra-core. Порядок — docs/USER_GUIDE.md.
- Интерфейс собирается только из компонентов Sloyka (`import { … } from "sloyka"`): без своих тегов, className, style, Material UI. Справочник: node_modules/sloyka/agents/components.md. Проверка: `npm run check`.
- react, ra-core, sloyka, react-router, @tanstack/react-query — peerDependencies, в сборку не вшиваются.
- Секреты только в .env, не в git и не в чате.
