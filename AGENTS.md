# Календарь звонков

Учебный проект Хекслета: сервис для бронирования календаря (аналог cal.com).

## Быстрый старт

```bash
mise run setup         # Установка зависимостей (backend + frontend)
mise run dev-backend   # Backend на :3000 (tsx watch src/server.ts)
mise run dev-frontend  # Frontend на :5173 (vite, проксирует /api → localhost:3000)
```

## Команды проверки

```bash
mise run check      # lint + typecheck + test (последовательно: backend → frontend)
mise run lint       # только ESLint
mise run typecheck  # только tsc --noEmit --strict
mise run test       # только vitest (backend + frontend)
mise run build      # сборка обоих пакетов
mise run e2e        # E2E-тесты (Playwright): поднимает backend + frontend и гоняет браузерные сценарии
mise run generate   # генерация OpenAPI и TypeScript SDK из TypeSpec-контракта (backend/spec → frontend/src/api)
```

**Важно**: команды `mise run *` идут в порядке backend → frontend. CI (`.github/workflows/check.yml`) запускает на каждый push: install → `mise run check`.

## Архитектура

**Backend**: Fastify, точка входа `backend/src/server.ts`, экспорт `{ fastify }` для тестов через `fastify.inject()`. CORS включён для всех origins (`origin: true`).

**Frontend**: Vite + React, точка входа `frontend/src/main.tsx`, компонент `App.tsx`. Прокси `/api/*` → `http://localhost:3000/*` настроен в `vite.config.ts`.

**Тесты**: backend использует `fastify.inject()` для изолированных HTTP-тестов без запуска сервера. Frontend использует `@testing-library/react` + `vitest` (jsdom) для UI-тестов компонентов.

## Конфигурация

- **Node**: 26 (через mise.toml)
- **TypeScript**: strict mode включён в обоих пакетах
- **ESLint**: v9 с TypeScript parser; frontend добавляет react-hooks и react-refresh plugins
- **Vitest**: v2, тесты ищутся автоматически в `src/__tests__/*.test.ts`

## Правила

### Коммиты
Conventional Commits: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`

Каждый коммит ссылается на тикет в issue tracker'е (`dimbuch/ai-for-developers-project-387`): номер issue добавляется в заголовок через `(#<номер>)`, например `feat: бронирование слотов (#42)`.

### Ветки
- `main` — стабильная версия
- `feature/<описание>`, `fix/<описание>` — рабочие ветки

### Проверки
Перед коммитом: `mise run check` (линтеры должны проходить без ошибок). TypeScript strict mode обязателен.

### Типизация (обязательно)

Никогда не отключай типизацию и не подавляй ошибки типов:

- **Запрещены** все TypeScript-директивы: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error` (и любые их варианты в комментариях).
- **Запрещено** ослаблять типы: `any`, `as any`, `as unknown as X`, `!` (non-null assertion) без явной необходимости и комментария-обоснования.
- **Strict mode** во всех tsconfig включён и не отключается.
- ESLint-правило `@typescript-eslint/ban-ts-comment` настроено как `error` — директивы вызовут ошибку линтера.
- Проверка типов (`npx tsc --noEmit`) запускается с флагом `--strict`, чтобы исключить регрессию.

### CI
Не удалять и не переименовывать `.github/workflows/hexlet-check.yml` — это автоматические тесты Хекслета. Файл `check.yml` отвечает за обычные проверки. Файл `opencode.yml` — запуск агента OpenCode по команде `/oc` / `/opencode` в комментариях к issue и PR.

### Агент OpenCode

Агент вызывается комментарием `/opencode <запрос>` или `/oc <запрос>` к issue или PR (только от владельца репозитория). Работает в GitHub Actions, модель — `opencode/deepseek-v4.1-flash-free`, таймаут — 15 минут. По итогам отвечает комментарием в тот же issue/PR через `gh`. More: README → «Агент OpenCode в GitHub Actions».

## Agent skills

### Issue tracker

Issues tracked in GitHub Issues (`dimbuch/ai-for-developers-project-387`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` at repo root + `docs/adr/` for architectural decisions. See `docs/agents/domain.md`.