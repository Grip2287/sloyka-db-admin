Правила проекта — в файле AGENTS.md в корне репозитория. Прочитай и выполняй его.

- Интерфейс собирается только из компонентов Sloyka (`import { … } from "sloyka"`): без своих тегов, className, style, Material UI. Справочник: node_modules/sloyka/agents/components.md. Проверка: `npm run check`.
- Установка и подключение базы: сначала спроси вариант — (1) своя база (PostgreSQL/MySQL/SQLite) через сервер `server/`, экраны строятся автоматически; (2) любая база или бэкенд через `src/dataProvider.ts`; (3) демо. Порядок — docs/USER_GUIDE.md.
- Рабочая база: сначала READ_ONLY=true, явный TABLES, никаких DROP/ALTER/demo_db. Секреты только в .env, не в git и не в чате.
