# CustomStudy

A personal, local-only, AI-powered spaced-repetition study tool. Paste in source material (text or PDF), get auto-generated flashcards / MCQs / free-response questions tied to the topics Claude identifies, then study with the AI grading, explaining, and scheduling along the way.

> **Status:** single-user, single-machine app. There is no hosted version — you run it locally against your own Anthropic API key. No multi-user, no auth, no cloud sync.

---

## What it is

Most spaced-repetition apps make you write the cards. CustomStudy generates them.

You start by dumping source material into a new study set — paste any text, drop in a PDF — and Claude turns it into a structured bank of questions split across topics it auto-identifies. From there you pick a study mode (flashcards, multiple choice, free-response, or adaptive SM-2) and run a session. Free-response answers are graded by Claude against a rubric and broken down per criterion; any answer (right or wrong, any mode) can be expanded with a one-click **Explain why** that calls Claude for a tutor-style explanation cached on the question. SM-2 schedules each question's next review, and a cross-set **Daily Review** queue on the home page surfaces everything that's due across your whole library.

Every AI call is preceded by a cost-preview confirm dialog and followed by an actual-cost toast — billing is your own Anthropic key, so the price is always visible before and after the spend.

---

## Features

### Capture & generation
- **Text + PDF input** when creating or expanding a set. PDF text is extracted via `pdf-parse`.
- **Topic-aware generation** — Claude auto-identifies major topics and subtopics from the source, then ties every question to one of them.
- **Three question types per set**: flashcards, 4-option MCQs (one correct answer), free-response with a multi-point model answer.
- **No-duplicate top-up loop** — if the model returns a duplicate (against existing fronts or itself), `generateQuestions` re-asks for the per-type shortfall up to 3 rounds. The user-requested count is honored exactly, or the result returns `incomplete: true` with a clear "material exhausted" toast.
- **Add Material** — append new source text to an existing set without duplicating questions you already have.

### Study modes
- **Flashcards** — flip, self-rate Easy / Okay / Hard.
- **Multiple Choice** — 4 options, auto-graded.
- **Free Response** — typed answer, graded by Claude against a per-criterion rubric (Accuracy / Completeness / Terminology / Depth).
- **Adaptive** — pulls the SM-2 due queue for one set.
- **Daily Review** (home page) — cross-set queue across every set you own. Drills in flashcard mode regardless of each question's original type; completion fans out into per-set mini-sessions so each set's SM-2 progress + stats are updated.

### Scoring & feedback
- **Per-criterion rubric breakdown** for free-response answers, with color-coded bars (green ≥ 0.85, blue ≥ 0.6, amber ≥ 0.35, red below). The breakdown always sums to the displayed total — the AI returns one integer per criterion and the server sums them.
- **AI "Explain why"** button on any answered question in the score screen. First click checks the cache; if missing, opens a cost-confirm dialog and stores the result on the question (`questions.explanation`) for free re-renders.
- **Reading Guide** per study set — Claude turns the source material into a sectioned, plain-language explainer (overview, per-topic sections with key terms + worked example, key takeaways). Persisted on `study_sets.reading_guide` so it re-renders for free; flags itself stale if the source's character count has changed.

### Cost transparency
- **Pre-call confirm dialog** ([`CostConfirmDialog`](src/components/ai/CostConfirmDialog.tsx)) before every AI spend, with a `cost` estimate plus `low` / `high` range that accounts for whether the prompt cache is warm.
- **Post-call cost toast** showing the exact `costUsd` derived from `response.usage` (Anthropic's reported tokens × Sonnet 4.6 prices).
- **Persistent cost ledger** in `logs/app-YYYY-MM-DD.log` and in the `logs` SQLite table — every AI call writes a `costUsd:` field.

### Library management
- **Dashboard** with text search, **★ Favorites** filter chip, and one chip per tag in use across the library.
- **Tag editor** on each study-set card (`Tags` button → comma-separated input). Tags persist in the `study_set_tags` table.
- **Question Bank** browser per set — star to bookmark, hide to drop from study queues, inline edit, manual question entry.
- **Progress page** per set — score trend chart, topic-mastery breakdown, current/best streak.

### Ops & safety
- **SQLite backup / restore** — one-click download of a hot-snapshot via `db.backup()`; restore uploads a `.db` file that's staged and atomically swapped in at the next server start, with a `*-pre-restore-<ts>.db` safety copy of the previous DB.
- **Daily-rotated file logs** in `logs/app-YYYY-MM-DD.log`. The logger fans out to console, file, and DB on every call; each sink is `try/catch`'d so a DB failure can't take down the file write and vice versa.
- **In-app log viewer** at `/logs` backed by the indexed `logs` table — date dropdown, level chips, scope filter, debounced text search, expandable details, paginate-by-100, purge older than N days.
- **Eastern-time UI** — every displayed timestamp is in `America/New_York` (EST/EDT) with DST handled automatically. Dropdown date keys and "today" windows bucket by EST. On-disk log files keep UTC for editor/grep compatibility.

### UX guards
- **Empty-mode gate** — a study mode with 0 questions in the pool is rendered disabled in the mode selector, and the Start button is disabled (with an inline explanation) in the session config. You can't click into a session that has nothing to study.
- **Cost confirmation** — every AI action is opt-in; the user always sees ≈ $X before they spend.

---

## The stack

| Layer | Tech |
|---|---|
| Framework | **Next.js 16.2.6** App Router + Turbopack |
| UI | **React 19**, **Tailwind v4**, **shadcn/ui** (New York style) on Radix primitives, **Framer Motion**, **lucide-react**, **sonner** toasts, **Geist** font |
| Server | Node runtime — `serverExternalPackages: ["better-sqlite3", "pdf-parse", "@anthropic-ai/sdk"]` keeps Node-only deps out of the edge bundle |
| Database | **SQLite** via `better-sqlite3@12` (synchronous, WAL, FK enforcement) |
| AI | **Anthropic SDK 0.98** (model: `claude-sonnet-4-6`); ephemeral prompt cache on every system prompt |
| PDF | `pdf-parse@2` |
| State | Local component state + `zustand` (installed; lightly used) |
| Ids | `nanoid` (10-char keys) |
| Tests | **Vitest** + `jsdom` + `@testing-library/react` for unit/component; **Playwright** for E2E |

See [`package.json`](package.json) for exact versions and [`next.config.ts`](next.config.ts) for the runtime-package config.

> **Heads up on Next 16:** APIs and conventions diverge from Next 15 and earlier. When editing route handlers, instrumentation, or anything Next-specific, consult `node_modules/next/dist/docs/` for the current contract. This is called out in [AGENTS.md](AGENTS.md).

---

## Repository layout

```
.
├── data/                              # runtime DB (gitignored): customstudy.db
├── logs/                              # daily-rotated log files: app-YYYY-MM-DD.log
├── e2e/                               # Playwright specs + global setup/teardown
├── src/
│   ├── app/                           # App Router pages + route handlers
│   │   ├── page.tsx                   # dashboard (library, due-today, recent activity, data)
│   │   ├── logs/                      # in-app log viewer
│   │   ├── review/                    # cross-set Daily Review session
│   │   ├── study-sets/[id]/           # detail, study, expand, progress, questions, read
│   │   └── api/                       # all server routes (see below)
│   ├── components/
│   │   ├── ai/                        # CostConfirmDialog, CostNotice
│   │   ├── create/                    # CreateWizard + steps (input, generating, preview)
│   │   ├── dashboard/                 # StudySetCard, Filters, DueTodayCard, RecentActivity, Data
│   │   ├── logs/                      # LogViewer
│   │   ├── questions/                 # Question Bank table + edit dialog
│   │   ├── reading/                   # Study guide renderer
│   │   ├── rubric/                    # RubricSummary / RubricDialog
│   │   ├── score/                     # ScoreScreen, AnswerReview, CriteriaBreakdown, AnswerExplainBlock
│   │   ├── study/                     # mode selector, session config, mode components (flashcard/quiz/test/adaptive)
│   │   └── ui/                        # shadcn/ui primitives
│   ├── hooks/                         # useStudySession, useKeyboardShortcuts
│   ├── lib/
│   │   ├── ai/                        # generate, grade, explain, readingGuide, parse, prompts, client
│   │   ├── db/                        # schema.ts + getDb()
│   │   ├── repositories/              # Sqlite*Repository implementations + interfaces.ts
│   │   ├── services/                  # composition-friendly services (one per domain)
│   │   ├── container.ts               # DI composition root
│   │   ├── logger.ts                  # console + file + DB sinks, EST-aware
│   │   ├── pricing.ts                 # Sonnet 4.6 prices, AIUsage, estimators
│   │   ├── rubrics.ts                 # FREE_RESPONSE_CRITERIA + per-mode rubrics
│   │   ├── sm2.ts                     # spaced-repetition scheduler
│   │   └── utils.ts                   # cn(), formatters, timezone helpers
│   ├── test/                          # createTestDb, fixtures, factories, setup
│   ├── types/index.ts                 # shared domain types
│   └── instrumentation.ts             # startup banner + staged-restore swap-in
├── AGENTS.md                          # project agent rules (Next 16 reminder)
├── CLAUDE.md                          # alias for AGENTS.md
├── next.config.ts
├── playwright.config.ts
├── vitest.config.ts
└── tsconfig.json
```

---

## Architecture

```
   ┌─────────────────────────────────────────────────────────────┐
   │              UI (React components, App-Router pages)         │
   └────────────────────┬────────────────────────────────────────┘
                        │ fetch
                        ▼
   ┌─────────────────────────────────────────────────────────────┐
   │     Route handlers in src/app/api/**/*  (thin, log + json)   │
   └────────────────────┬────────────────────────────────────────┘
                        │ container.<service>.<method>
                        ▼
   ┌─────────────────────────────────────────────────────────────┐
   │   Services (src/lib/services/*) — business logic, no SQL     │
   └────────────────────┬────────────────────────────────────────┘
                        │ depends on ILogRepository, IQuestionRepository, …
                        ▼
   ┌─────────────────────────────────────────────────────────────┐
   │   Repositories (src/lib/repositories/Sqlite*Repository.ts)   │
   └────────────────────┬────────────────────────────────────────┘
                        │ better-sqlite3 prepared statements
                        ▼
                ┌──────────────┐
                │  SQLite DB   │   data/customstudy.db
                └──────────────┘
```

### Key engineering concepts

- **Layered, container-composed.** Pages and route handlers never touch repositories or the database directly. They call `container.<service>.<method>` ([`src/lib/container.ts`](src/lib/container.ts)) and the service uses the repository interfaces. The container is the single composition root.
- **SOLID, deliberately.**
  - *SRP* — one service per domain (`StudySetService`, `SessionService`, `QuestionService`, `GenerationService`, `GradingService`, `StatsService`, `ReadingGuideService`, `LogReaderService`, `ExplanationService`).
  - *ISP* — each repo speaks through a small `I…Repository` interface in [`src/lib/repositories/interfaces.ts`](src/lib/repositories/interfaces.ts).
  - *OCP* — new study mode = one entry in [`src/components/study/registry.ts`](src/components/study/registry.ts); the session page picks the component by `mode` from the URL.
- **Prompt caching.** Every AI system prompt is intentionally sized over Sonnet 4.6's ~1,024-token cache minimum and passed with `cache_control: { type: "ephemeral" }`. First call writes; subsequent calls within ~5 minutes read at 0.1× input cost. Estimators reflect this with a `cost` (cache-write path) and `low` (cache-read path) range.
- **Top-up generation loop.** `generateQuestions` orchestrates up to `MAX_ATTEMPTS = 3` rounds against the inner `generateOnce`, with **per-type caps** so a request of `{flashcard: 15, mcq: 15, freeResponse: 0}` can never return more than 30, and a **cumulative avoid set** so round 2 won't repeat what round 1 already kept. Returns `incomplete: true` if material is exhausted; never silently short-changes the user.
- **SM-2 spaced repetition.** [`src/lib/sm2.ts`](src/lib/sm2.ts) implements the standard algorithm against the `ease_factor`, `interval`, `repetitions`, `next_review` columns. `SessionService.completeSession` calls it per question on every session completion. The cross-set Daily Review uses `SessionService.completeCrossSetReview` to fan answers out into per-set mini-sessions so each set gets credit + its own SM-2 update — no schema break.
- **Dual log sinks.** Every `logger.info / warn / error / raw` call emits to (1) console, (2) the dated `logs/app-YYYY-MM-DD.log` file, and (3) the `logs` SQLite table. The file is the on-disk archive (grep / editor stays viable); the DB is the canonical source for the in-app `/logs` viewer's filters and pagination.
- **Cost path.** AI functions (`generateQuestions`, `gradeAnswers`, `explainAnswer`, `generateReadingGuide`) accept an `onUsage?: (AIUsage) => void` callback. Services forward it to the AI fn; routes capture the usage into a ref and include it as `cost` in the JSON response. Clients toast `formatUsd(cost.costUsd)` after every success.
- **Eastern-time UI.** [`src/lib/utils.ts`](src/lib/utils.ts) exports `APP_TIME_ZONE = "America/New_York"`, plus `formatTimeOfDay`, `formatDateTime`, `formatDayKey`, `dayKeyToWindow`, and `startOfTodayInZone`. All UI timestamps go through these — DST is handled automatically via `Intl` shortOffset, not hard-coded.
- **Instrumentation.** [`src/instrumentation.ts`](src/instrumentation.ts) runs once at server start. It (1) checks for a staged DB restore (`data/customstudy.db.staging`), validates the SQLite magic, takes a `*-pre-restore-<ts>.db` safety copy, and renames the staging file into place — *before* anything opens the DB connection; (2) emits the startup banner to console + file + DB; (3) registers `onRequestError` to capture unhandled server errors.

---

## Database

Schema lives in [`src/lib/db/schema.ts`](src/lib/db/schema.ts) and is applied on every `getDb()` call. New columns are added through the idempotent `ensureColumn(table, column, definition)` helper.

| Table | Purpose |
|---|---|
| `study_sets` | name, description, `source_text`, `reading_guide` (JSON), `is_favorite`, timestamps |
| `topics` | `(study_set_id, name)` unique; AI-identified topics with a `proficiency` 0.0–1.0 |
| `subtopics` | child of `topics` |
| `questions` | `front`, `back`, `options` (JSON), `difficulty`, SM-2 fields, `starred`, `hidden`, `explanation` (cached AI explanation) |
| `study_sessions` | one per completed session: `type`, `score`, started/completed timestamps |
| `answers` | one per question per session: `is_correct`, `score`, `feedback`, `criteria` (JSON), `time_spent` |
| `logs` | every log call: `ts`, `level`, `scope`, `message`, `fields` (JSON), `stack`. Indexed on `ts`, `(level, ts)`, `(scope, ts)` |
| `study_set_tags` | many-to-many `(study_set_id, name)`; indexed on `name` |

---

## Running locally

```bash
# 1. install
npm install

# 2. set your Anthropic key (only required when you want to call the AI)
echo 'ANTHROPIC_API_KEY=sk-ant-...' >> .env.local

# 3. run
npm run dev
# → http://localhost:3000
```

First load creates `data/customstudy.db` and `logs/app-YYYY-MM-DD.log` next to the project. The DB is gitignored.

> **Note:** the Anthropic key is sometimes intentionally left empty in `.env.local` between runs as a manual cost-safety guard. Code paths that hit Claude throw a clear `ANTHROPIC_API_KEY environment variable is not set.` error when that's the case — this is expected behavior, not a bug to "fix" by hard-coding a key.

---

## Testing

| Command | What it does |
|---|---|
| `npm test` | Runs every Vitest unit + component spec (~250 tests). Live AI specs are auto-skipped. |
| `npm run test:watch` | Same, watch mode. |
| `npm run test:coverage` | Adds V8 coverage. |
| `npm run test:e2e` | Playwright. Boots `next dev` against `data/test-e2e.db` (see [`playwright.config.ts`](playwright.config.ts)) and runs the specs in `e2e/`. |
| `npm run test:ai` | Opt-in live Anthropic calls — `RUN_LIVE_AI_TESTS=1 vitest run src/lib/ai`. Only the `*.live.test.ts` files exercise the real API; they're skipped under the default `npm test`. Requires a real key in `.env.local`. |

Unit tests use an in-memory SQLite per spec via [`src/test/createTestDb.ts`](src/test/createTestDb.ts); fixtures live in [`src/test/fixtures.ts`](src/test/fixtures.ts). The logger's file + DB sinks short-circuit when `process.env.VITEST` is set so tests stay clean on disk.

---

## Operations

- **Logs.** Daily-rotated at `logs/app-YYYY-MM-DD.log` (UTC date in the filename). Same data is in the `logs` SQLite table. The in-app **`/logs`** viewer is the canonical filter UI — date dropdown, level chips, scope dropdown, debounced search, expandable detail panels, purge older than 7/30/90 days or all.
- **Backup.** Dashboard → **Data** card → **Download backup** streams a consistent SQLite snapshot via `db.backup()`. Files land in your browser's download folder. The `Last downloaded` hint on the card is stored in `localStorage`.
- **Restore.** Same card → **Restore from backup** → file picker → confirm dialog. The uploaded file is validated (`SQLite format 3\0` header) and staged at `data/customstudy.db.staging`. The next time the server starts, [`src/instrumentation.ts`](src/instrumentation.ts) atomically swaps it in and saves the prior DB as `customstudy-pre-restore-<ts>.db`. **A server restart is required by design.**
- **Cost ledger.** Every AI call writes a `costUsd:` field to both sinks. To audit a day's spend: `grep costUsd logs/app-YYYY-MM-DD.log` or filter the `/logs` viewer by `scope = generate / grade / explain / readingGuide` and sum the `cost` field shown in the expanded detail.

---

## Environment variables

| Variable | Required | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | for AI calls | Your Anthropic key. Missing → AI routes throw a clear error; non-AI features (study, browse, logs viewer, backup/restore) still work. |
| `CUSTOMSTUDY_DB_PATH` | no | Override the SQLite file path (default `data/customstudy.db`). Used by Playwright to isolate `data/test-e2e.db`. |
| `CUSTOMSTUDY_LOG_DIR` | no | Override the log directory (default `logs/`). |
| `RUN_LIVE_AI_TESTS` | no | When `=1`, `npm run test:ai` runs the `*.live.test.ts` specs that hit the real Anthropic API. |
| `VITEST` | auto | Set by Vitest; logger uses it to skip file + DB sinks so tests don't pollute real state. Don't set this yourself. |

---

## Known limitations & outstanding tradeoffs

- **Single-user, single-machine.** No auth, no accounts, no cloud sync. Two laptops = two libraries unless you copy the `.db` file.
- **Restore needs a restart.** The DB is held by an open connection; rather than reopen mid-request, restore stages and applies at next boot. A `*-pre-restore-<ts>.db` safety copy is always kept.
- **Log file names + ISO timestamps inside them are UTC.** Only the in-app `/logs` UI is pinned to Eastern. This matches standard log-file convention (every external tool — `tail`, `grep`, your editor — expects UTC ISO 8601) but the dropdown's date label may differ by a few hours from the filename for an entry near midnight EDT.
- **Daily Review uses flashcard mode** for every question regardless of its native type — intentional for spaced-repetition drilling; MCQs become recall flashcards in that flow.
- **Edge-runtime warnings** about `fs` / `path` / `process` from [`src/lib/logger.ts`](src/lib/logger.ts) and [`src/lib/db/index.ts`](src/lib/db/index.ts) appear during `npm run build`. Every consumer of these is a Node-runtime route or server component; the warnings are informational and don't break the build.
- **No retention on the `logs` table.** It grows until you click **Purge** on `/logs`. The on-disk files grow until you delete them manually.

---

## Working in this codebase

A few non-obvious house rules learned the hard way:

1. **Read `node_modules/next/dist/docs/` before touching anything Next-specific.** Next 16 is materially different from Next 15. Heed deprecation notices.
2. **Always go through the container.** A route handler that imports a repo or `better-sqlite3` directly is a smell — it'll break tests and tangles layers. See how `src/app/api/*` handlers all call `container.<service>.<method>`.
3. **Cache every AI system prompt.** It must exceed ~1,024 tokens to qualify and must be passed with `cache_control: { type: "ephemeral" }` in the `system` block. Look at any of the existing prompts in [`src/lib/ai/prompts.ts`](src/lib/ai/prompts.ts) for the shape.
4. **Surface every new AI spend through the cost flow.** If you add an AI call, it must (a) thread `onUsage` from the AI fn through the service into the route, (b) include `cost` in the route's JSON response, and (c) trigger the post-call `formatUsd` toast. Anything user-initiated needs a `CostConfirmDialog` ahead of it.
5. **Test in the same layer.** Repo changes get repo tests against an in-memory DB; service changes get service tests; component changes get jsdom tests. Keep coverage layered, not stacked.
6. **The Anthropic key may be deliberately empty.** Don't add fallback behavior that silently uses a different model or hard-codes a key — that defeats the manual cost-safety pattern.

---

Built for one person to study one thing at a time. Everything else follows from that.
