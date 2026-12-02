# AGENTS.md — инструкция для ИИ-агентов

Этот файл читают Codex, Cursor, GitHub Copilot, Gemini CLI, Claude Code и другие агенты.
Отвечай пользователю на его языке (по умолчанию — русский).

## Что это за проект

**sloyka-admin** — npm-библиотека: админка одним React-компонентом `<SloykaAdmin>`. Пользователь ставит пакет в **свой готовый проект** и добавляет маршрут `/admin/*` — как подключают саму Sloyka. Логика — **ra-core** (ядро react-admin без Material UI), внешний вид — **Sloyka**. Своего сервера нет: данные приходят через `dataProvider` ra-core, который выбирает пользователь.

```
src/                      библиотека (собирается в dist/, наружу — src/index.ts)
  SloykaAdmin.tsx         компонент: CoreAdmin + разделы из config + провайдеры Sloyka
  config.ts               типы настроек AdminConfig, defineConfig, контекст настроек
  schema.ts               поля раздела: из config.fields + угаданные по 25 последним записям
  stats.ts                подсчёт виджетов главной в браузере (до statsLimit записей)
  generic/                автоматические экраны: список, форма, главная с виджетами
  layout/                 каркас (Shell, Topbar, Nav, Footer) и страница входа
  inputs.tsx              поля форм: useInput из ra-core + компоненты Sloyka
  ui/shared.tsx           ссылки с basename, уведомления, пагинация, фильтры
  i18n.ts                 русские тексты ядра ra-core
playground/               «готовый проект пользователя»: свой сайт + админка на /admin
  src/admin.tsx           пример dataProvider (fakerest), authProvider и config
  src/resources/          пример своих экранов (заказы, клиенты)
docs/USER_GUIDE.md        руководство пользователя — источник правды по подключению
```

`react`, `ra-core`, `sloyka`, `react-router(-dom)`, `@tanstack/react-query` — **peerDependencies**: в сборку библиотеки не вшиваются (см. `external` в `vite.config.ts`).

## Сценарий: пользователь просит подключить админку к своему проекту

1. Посмотри проект пользователя: `package.json` (React, роутер, Next.js), где точка входа и маршруты.
2. `npm install sloyka-admin sloyka ra-core @tanstack/react-query react-router-dom`.
3. Спроси, откуда данные (его API, Supabase, Firebase, GraphQL…), и подбери `dataProvider` — [docs/USER_GUIDE.md](docs/USER_GUIDE.md), раздел 3. Ключи и пароли пользователь вписывает в `.env` сам — не проси их в чат.
4. Добавь маршрут по разделу 2 руководства (`path="/admin/*"` + `basename="/admin"`, Next.js — `app/admin/[[...slug]]/page.tsx`), подключи `sloyka/styles.css`.
5. Составь `config.resources` по реальным разделам API; для рабочих данных предложи начать с `readOnly: true`.
6. Нужен вход — `authProvider` (раздел 6). Без него админка открыта всем, кто знает адрес: скажи об этом пользователю.
7. Запусти проект пользователя и проверь `/admin` в браузере.

## Жёсткие правила

### Безопасность
- Секреты (`.env*`, токены, пароли) — никогда в коде, git и ответах.
- Не удаляй и не меняй записи в рабочих данных пользователя при проверке без его просьбы.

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
- Ссылки в компонентах Sloyka — через `linkAs={RouterLink}` из `src/ui/shared.tsx` (в playground — из `sloyka-admin`) (Sloyka передаёт `href`, react-router ждёт `to`).
- Тексты ядра (ошибки, уведомления) — в `src/i18n.ts`, вложенным словарём `ra.validation.*`, `ra.notification.*`.

## Проверка перед сдачей (обязательно)

```bash
npm run check          # sloyka-check: 0 нарушений
npm run type-check     # TypeScript без ошибок
npm run lint
npm run build          # проверка + сборка dist/ и типов
```

Изменил экраны — `npm run dev` (playground на http://localhost:5173, админка на /admin, вход janedoe / password) и проверь вживую: список, поиск, форма, сохранение, удаление с подтверждением, переходы по меню.

## Команды

| Что | npm | pnpm |
|---|---|---|
| Установка | `npm install` | `pnpm install` |
| Демо-проект с админкой | `npm run dev` | `pnpm dev` |
| Сборка библиотеки | `npm run build` | `pnpm build` |
| Проверка Sloyka | `npm run check` | `pnpm check` |

На Windows в PowerShell, если скрипты запрещены: `npm.cmd`, `npx.cmd`, `pnpm.cmd`.
