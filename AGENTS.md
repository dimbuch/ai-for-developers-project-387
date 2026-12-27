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
Conventional Commits — обязательны для каждого коммита. Разрешённые типы: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`.

Заголовок коммита обязан содержать:
1. Тип из списка выше (строчными, через двоеточие): `feat:`, `fix:` и т.д.
2. Ссылку на тикет в issue tracker'е (`dimbuch/ai-for-developers-project-387`): номер issue добавляется в заголовок через `(#<номер>)`.

Пример корректного заголовка: `feat: бронирование слотов (#42)`.

Коммиты без типа или без ссылки на тикет не проходят ревью (агент авторевью
отмечает это как замечание). Если тикета нет — укажи `(#N/A)` и объясни причину
в теле коммита.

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
Не удалять и не переименовывать `.github/workflows/hexlet-check.yml` — это автоматические тесты Хекслета. Файл `check.yml` отвечает за обычные проверки (lint + typecheck + test) и отдельный job `e2e` — браузерный сценарий Playwright на точном `github.event.pull_request.head.sha` с trace и артефактами. Файл `opencode.yml` — запуск агента OpenCode по команде `/oc` / `/opencode` в комментариях к issue и PR. Файл `opencode-review.yml` — авторевью PR агентом OpenCode (критерии в `REVIEW.md`). Файл `opencode-triage.yml` — первичный триаж новых issue.

### Лимит запусков агента на PR

Workflow `opencode.yml` ограничивает число запусков агента на один pull request:
**максимум 3 запуска**. Считаются команды `/oc` и `/opencode` на PR (обычные и
inline-комментарии) от владельца: команда определяется точно — regex
`\A/(oc|opencode)( |\z)` (`\A` — абсолютное начало, `\z` — абсолютный конец),
поэтому `/octopus ...` командой не считается. Обычные и inline-комментарии
объединяются в один массив и сортируются хронологически по `created_at`
(при равенстве — по `id`). Каждая команда — один запуск; даже упавший
или отменённый запуск увеличивает счётчик. Re-run новой команды не создаёт.
Счётчик читает `GITHUB_TOKEN` по истории комментариев PR (запуски по комментариям
исполняются на дефолтной ветке и не привязаны к PR в записи run, поэтому история
runs для per-PR подсчёта непригодна), а не PAT агента — агент не может сбросить
счётчик. Право `actions: read` не выдаётся: счётчик использует только
`issues`/`pulls` API.

**Защита от удаления команд**: чтобы удаление или редактирование ранней команды
`/oc` не уменьшало порядковый номер `seq` и не позволяло обойти лимит,
учитываются также все уже опубликованные ботом ответы/отчёты OpenCode в этом PR.
Эффективный счётчик — максимум из (число сохранившихся команд владельца до
текущей, число bot-отчётов в PR) + 1. Бот-отчёты начинаются с `**OpenCode:**`,
`**[limit_exhausted]` или `**[fork_pr]` — их агент или пользователь случайно не
затрёт, а если предыдущая команда была удалена после запуска, факт её запуска
остаётся в истории.

**Параллельность и burst-команды**: `concurrency` с `cancel-in-progress: false`
удерживает 1 активный и 1 ожидающий запуск на группу (issue/PR). При
burst-серии 4+ команд промежуточные pending-запуски отменяются платформой
GitHub Actions, поэтому не все 3 запуска выполнятся сразу. Лимит в 3 запуска
защищает от превышения бюджета по PR.

Проверка лимита выполняется **до** установки агента и вызова модели. При
исчерпании лимита job публикует комментарий `limit_exhausted` с последним SHA,
ссылкой на лог и статусом «нужен человек», затем завершается без вызова модели.
Если id текущей команды не найден в истории (команда удалена/отредактирована
до обработки — `CMD_SEQ == -1`) — лимит считается исчерпанным, чтобы исключить
обход. Хронологическая сортировка (по `created_at`, затем `id`) объединённого
массива обычных и inline-комментариев обеспечивает корректный `seq` для
расчёта лимита.

Команда к PR исполняется на ветке/коммите PR: для `issue_comment` checkout по
умолчанию даёт дефолтную ветку, поэтому workflow берёт актуальные ветку и
head-коммит PR через `gh pr view` с явным `--repo` и переключается на них до
запуска агента (`Checkout PR branch`).

Причины остановки/ошибки job'а классифицируются для отчёта:
- `timeout` — шаг агента упёрся в `timeout-minutes` (outcome cancelled);
- `infra` — сбой любого предшествующего шага (checkout, setup-node, CLI, лимит, checkout PR-ветки);
- `agent_failed` — упал именно шаг запуска OpenCode (`steps.run_opencode.outcome == 'failure'`).
Лог текущего ещё не завершённого run не читается; таймаут определяется по outcome шага агента.
`timeout-minutes` задан на шаге агента (`Run OpenCode`) с `continue-on-error: true`, а не на всём job:
job-level таймаут отменял бы job целиком, и шаг отчёта `Report stop reason` с `if: always()` не
выполнялся бы. Дополнительно у job есть `timeout-minutes: 40` — страховка от зависших не-агентских
шагов (checkout, gh api, npm): она больше суммы таймаутов шагов, поэтому не отменяет job раньше
шагов и не мешает шагу отчёта.

### Агент OpenCode

Агент вызывается комментарием `/opencode <запрос>` или `/oc <запрос>` к issue или PR (только от владельца репозитория). Работает в GitHub Actions, модель — `opencode/deepseek-v4.1-flash-free`, таймаут — 15 минут. По итогам отвечает комментарием в тот же issue/PR через `gh`. More: README → «Агент OpenCode в GitHub Actions».

### Авторевью PR

Workflow `opencode-review.yml` запускает агента-ревьюера на `pull_request`
(opened/synchronize/labeled/reopened/ready_for_review) от доверенных авторов
(OWNER/COLLABORATOR/MEMBER), а также от `github-actions[bot]` (автоматические
PR этого же репозитория — PR, созданные агентом OpenCode); по
`workflow_dispatch` — только от владельца репозитория
(`github.actor == github.repository_owner`). Workflow разделён на
две job: `review` (read-only, формирует текст ревью) и `publish` (только
`pull-requests: write`, публикует готовый комментарий) — write-доступа к PR
у агента-ревьюера нет вовсе, изоляция на уровне токена. Ревьюер читает
`REVIEW.md` из **базового коммита** (чтобы PR не мог подменить правила своего
ревью), diff PR и результаты CI на head.sha (ожидание появления **обоих**
check/e2e в `completed` с `conclusion != skipped` — от PR-прогона, поллинг
check-runs, чтобы видеть реальные conclusions, а не `in_progress`/`skipped`
от push-прогона). Ревьюер стартует с `OPENCODE_DISABLE_PROJECT_CONFIG=1` и
`OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1`: head-дерево не должно диктовать
агенту инструкции и конфигурацию — иначе PR мог бы подменить правила ревью
через собственный `AGENTS.md`/`CLAUDE.md`. Конфигурация агента берётся из
base-коммита (`opencode.json`) и дополняется политиками ревью через
`OPENCODE_CONFIG_CONTENT`. Права
ревьюера ограничены через `OPENCODE_CONFIG_CONTENT`: правка файлов
и вопросы запрещены, в shell разрешены только команды чтения
(`gh pr view/diff/checks`, `gh issue view`, `gh run view`,
`git diff/log/show/status`). Составные команды (`;`, `&&`, `|`) scanner
OpenCode проверяет целиком по allowlist — каждая часть должна проходить.
`gh api` агенту запрещён (даже с read-токеном дал бы доступ к произвольным
эндпоинтам).

### Шаблон PR

`.github/pull_request_template.md` задаёт обязательные разделы PR: ссылки на
исходное обращение/спецификацию/согласование, результаты проверок (команды,
ссылки на прогоны, проверенный SHA), оценка риска и способ отката
(`git revert`, проверка восстановления, затрагиваются ли данные).

## Agent skills

### Issue tracker

Issues tracked in GitHub Issues (`dimbuch/ai-for-developers-project-387`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` at repo root + `docs/adr/` for architectural decisions. See `docs/agents/domain.md`.