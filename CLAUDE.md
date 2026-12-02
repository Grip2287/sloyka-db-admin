# CLAUDE.md

Все правила и порядок работы для этого проекта — в [AGENTS.md](AGENTS.md). Прочитай его перед любой правкой.

Коротко:
- Это npm-библиотека `sloyka-admin`: админка одним компонентом `<SloykaAdmin dataProvider config />`, которую ставят в готовый React-проект (маршрут `/admin/*`). Своего сервера нет — данные через `dataProvider` ra-core.
- Интерфейс — **только компоненты Sloyka**; проверка `npm run check` (0 нарушений).
- Подключение к проекту пользователя — по [docs/USER_GUIDE.md](docs/USER_GUIDE.md): маршрут + `basename`, `sloyka/styles.css`, подходящий `dataProvider`, `config.resources`.
- Перед сдачей: `npm run build`, проверка в браузере через `npm run dev` (playground, админка на /admin).
