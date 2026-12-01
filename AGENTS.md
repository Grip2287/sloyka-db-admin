# AGENTS.md — инструкция для ИИ-агентов

Этот файл читают Codex, Cursor, GitHub Copilot, Gemini CLI, Claude Code и другие агенты.
Отвечай пользователю на его языке (по умолчанию — русский).

## Что это за проект

**sloyka-db-admin** — админка к базе данных пользователя. Интерфейс собран на библиотеке компонентов **Sloyka**, логика — на **ra-core** (ядро react-admin без Material UI), данные идут через сервер **FastAPI** из папки `server/`, который читает структуру любой базы (PostgreSQL, MySQL/MariaDB, SQLite) и отдаёт её по REST.

```
src/                    админка (React + TypeScript + Vite)
  App.tsx               режимы: демо (свои экраны магазина) или сервер (экраны по структуре базы)
  admin.config.ts       ← настройки под базу пользователя: подписи, иконки, порядок, свои экраны
  config.ts             VITE_API_URL → режим сервера; пусто → демо
  dataProvider.ts       ra-data-simple-rest (сервер) или ra-data-fakerest (демо)
  authProvider.ts       вход через /auth/login (сервер) или src/users.json (демо)
  meta.ts               загрузка структуры базы (GET /meta), подписи полей
  generic/              автоматические экраны: список, форма, обзор
  resources/            свои экраны демо-магазина (пример ручных экранов)
  inputs.tsx            поля форм: useInput из ra-core + компоненты Sloyka
  ui/shared.tsx         общие части: уведомления, пагинация, фильтры, форматирование
  layout/               каркас (Shell, Topbar, Nav, Footer) и страница входа
  i18n.ts               русские тексты ядра ra-core
server/                 API на FastAPI + SQLAlchemy (Python 3.12+, uv)
  app/catalog.py        чтение структуры базы, типы полей, приведение значений
  app/crud.py           список/запись/создание/правка/удаление по протоколу simple-rest
  app/auth.py           вход, токены, защита от перебора
  app/main.py           маршруты: /auth/*, /meta, /health, /{таблица}
  app/create_user.py    создание сотрудника
  app/demo_db.py        демо-база магазина (только для пустой базы!)
  tests/                pytest на «чужой» структуре базы
docs/USER_GUIDE.md      руководство пользователя — источник правды по установке
```

## Сценарий: пользователь просит установить или подключить базу

Не начинай с кода. Сначала **спроси**, как подключать данные, и предложи варианты:

1. **Своя база через наш сервер (рекомендуется).** PostgreSQL, MySQL/MariaDB или SQLite. Админка сама строит экраны по структуре базы. Нужно: строка подключения `DATABASE_URL`, список таблиц для показа.
2. **Любая другая база или готовый бэкенд через dataProvider.** Свой REST API, Supabase, Firebase, GraphQL и т. д. Меняется `src/dataProvider.ts` (и `src/authProvider.ts`), экраны — свои (см. `src/resources/`). Автоматические экраны в этом варианте не работают: им нужен `/meta` нашего сервера.
3. **Только посмотреть** — демо-режим, `npm run dev` без `VITE_API_URL`.

Дальше по варианту 1 — строго по [docs/USER_GUIDE.md](docs/USER_GUIDE.md), раздел 4:

1. `npm install` (или `pnpm install`) в корне.
2. `server/.env` из `server/.env.example`. **Строку подключения с паролем пользователь вписывает сам** — не проси прислать пароль в чат и не выводи `.env` в ответах.
3. Для рабочей базы **сначала `READ_ONLY=true`** и явный список `TABLES`. Предложи `HIDDEN_FIELDS` для хэшей паролей, токенов, персональных данных.
4. `uv sync --extra postgres` (или `mysql`, или без extra для SQLite).
5. Сотрудник: `uv run python -m app.create_user <логин> "<Имя>"` — пароль вводит пользователь сам в терминале.
6. `uv run python -m app`, проверить `/health` и строку `Таблицы в админке: …` в журнале.
7. `.env` в корне: `VITE_API_URL=http://localhost:8000`, перезапустить `npm run dev`.
8. Предложить подписи и иконки в `src/admin.config.ts` по реальным именам таблиц и полей.

## Жёсткие правила

### Безопасность данных пользователя
- **Никогда** не запускай `app.demo_db` на рабочей базе. Никогда не выполняй `DROP`, `TRUNCATE`, `DELETE`, `ALTER` в базе пользователя без явной просьбы.
- Сервер **не должен менять структуру** рабочей базы. Свои таблицы (`sloyka_admin_*`) — только в `AUTH_DATABASE_URL`.
- `.env`, `server/.env`, файлы `*.db` — **никогда** в git. Пароли и токены — никогда в коде, логах, коммитах и ответах.
- SQL только через SQLAlchemy (параметризованный). Никаких f-строк с вводом пользователя в запросах.

### Интерфейс: только Sloyka
- Экраны собираются **только из компонентов Sloyka** (`import { … } from "sloyka"`).
- **Нельзя:** свои теги (`<div>`, `<button>`, `<table>`, `<span>`…), `className`, `style`, `@emotion`/`styled-components`, CSS для классов `.sl-*`, импорт `sloyka/dist/…`, Material UI.
- **Можно:** свои функции-компоненты, которые возвращают только компоненты Sloyka; хуки ra-core; `Form` из ra-core (он сам рисует `<form>`).
- Справочник компонентов и props: `node_modules/sloyka/agents/components.md`, правила: `node_modules/sloyka/agents/sloyka.md`. Сверяй props по справочнику, а не по памяти.
- Нужного компонента нет — не собирай его из тегов, сообщи пользователю: компонент добавляют в библиотеку Sloyka.
- Кнопки внутри `<Form>`, которые не сохраняют, — с `type="button"`.
- Числовые props Sloyka — числа: `gap={4}`, `columns={2}`, не строки.

### ra-core
- Правка и удаление — `mutationMode="pessimistic"`: кнопки «Отменить» (undo) в этом интерфейсе нет.
- Ссылки в компонентах Sloyka — через `linkAs={RouterLink}` из `src/ui/shared.tsx` (Sloyka передаёт `href`, react-router ждёт `to`).
- Тексты ядра (ошибки, уведомления) — в `src/i18n.ts`, вложенным словарём `ra.validation.*`, `ra.notification.*`.

## Проверка перед сдачей (обязательно)

```bash
npm run check          # sloyka-check: 0 нарушений
npm run type-check     # TypeScript без ошибок
npm run build          # проверка + сборка
npm run server:test    # pytest сервера
npm run server:lint    # ruff
```

Изменил экраны — открой админку в браузере и проверь вживую: список, поиск, форма, сохранение, удаление с подтверждением.

## Команды

| Что | npm | pnpm |
|---|---|---|
| Установка | `npm install` | `pnpm install` |
| Админка (разработка) | `npm run dev` | `pnpm dev` |
| Сборка | `npm run build` | `pnpm build` |
| Проверка Sloyka | `npm run check` | `pnpm check` |
| Зависимости сервера | `npm run server:setup` | `pnpm server:setup` |
| Запуск сервера | `npm run server` | `pnpm server` |
| Сотрудник | `npm run server:user -- anna "Анна"` | `pnpm server:user anna "Анна"` |
| Тесты сервера | `npm run server:test` | `pnpm server:test` |

На Windows в PowerShell, если скрипты запрещены: `npm.cmd`, `npx.cmd`, `pnpm.cmd`. При передаче пароля через конвейер PowerShell добавляет BOM — `create_user --password-stdin` его убирает.
