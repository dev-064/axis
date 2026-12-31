# Axis — Backend Build Plan

| Field | Value |
|---|---|
| Product | Axis — single-user 2027 goals dashboard |
| Document | Backend build plan (v1) |
| Date | 2026-12-27 (revised 2026-12-28) |
| Source of truth | `docs/PRD.md` (v1.2) |
| Companion | `docs/FRONTEND_PLAN.md` |
| Stack | Next.js App Router + Supabase Postgres/Auth, deployed on Vercel |
| Status | Implemented 2026-12-28; see `README.md` and `docs/RUNBOOK.md` |

This plan turns the PRD into an ordered backend build. It does not restate the PRD; it adds the decisions, file layout, SQL objects, algorithms, guards, tests and inputs the PRD leaves implicit. Where this plan and the PRD disagree, the PRD wins and this file is corrected.

---

## 1. Scope and non-goals

**In scope**

- Postgres schema, migrations, views, functions, constraints, indexes, RLS and seed data for all six modules.
- Supabase Auth (single allow-listed email, magic link) and route protection.
- Server-rendered reads and server-action writes, with Zod at every boundary.
- Lyfta sync (daily cron + manual), CSES manual sync, CSV import commit, skills import, proof gate.
- Target registry, point-in-time target resolution, and one pace-math module.
- Observability through `sync_runs`, stale-data detection, and a full JSON export.
- Unit, DB-integration and critical-path end-to-end tests; CI that builds.

**Out of scope (v1)**

- Multi-user, sharing, public endpoints, webhooks, push, offline write queue.
- Any LLM/API call at request time other than Lyfta and CSES.
- ORM, queue, event bus, state-machine library, search service, Redis.
- Run sync (Health Connect), screenshots-as-proof storage, bank integrations.

---

## 2. Architecture

```
┌──────────────────────────────┐
│ Browser (PWA, see frontend)   │
│ RSC payload + client islands  │
└──────────────┬───────────────┘
               │ HTTPS, session cookie
┌──────────────▼───────────────────────────────────────────────┐
│ Next.js on Vercel (region dub1)                              │
│                                                              │
│ app/**/page.tsx      server components → typed query layer     │
│ app/**/actions.ts    server actions (Zod → SQL/RPC → revalidate)│
│ app/api/cron/lyfta   GET, Bearer CRON_SECRET, service role     │
│ app/api/sync/*       POST, session + in-flight guard           │
│ app/api/export       GET, session                              │
│ lib/**               domain logic, pure and unit-testable      │
└───────┬──────────────────────────────────────┬───────────────┘
        │ supabase-js (user JWT, RLS)          │ service role (routes only)
┌───────▼──────────────────────────────────────▼───────────────┐
│ Supabase (eu-west-1)                                          │
│ Postgres 17.12 · Auth · Vault · pg_cron + pg_net              │
│ tables · views · SQL functions · RLS · storage (unused v1)    │
└──────────────────────────────────────────────────────────────┘
        ▲                                      ▲
        │ HTTPS, server-side only              │ HTTPS, server-side only
   Lyfta API (Bearer key)                CSES HTML (login per press)
```

Rules that hold everywhere:

1. **The browser never holds a third-party credential** and never calls Lyfta or CSES.
2. **Reads are Postgres-only.** Every page render is a local query; no third-party call on a render path.
3. **Writes are server actions or the three guarded routes.** Nothing else mutates.
4. **Every pipeline is idempotent on a unique key** and records a `sync_runs` row.
5. **Service role exists only in `/api/cron/*` and `/api/sync/*`**, never in a component or client bundle.

---

## 3. Stack and decisions

| Concern | Choice | Why |
|---|---|---|
| Runtime | Node.js 22 LTS, Next.js App Router (current stable at scaffold, expected 16.x) | RSC removes client fetch waterfalls; one deploy target |
| Language | TypeScript, `strict: true`, `noUncheckedIndexedAccess: true` | Parser and date bugs are the main risk; the compiler helps |
| Database | Supabase Postgres 17.12, region `eu-west-1` | Free tier, RLS, Vault, pg_cron in one vendor; region chosen by owner |
| DB access | `@supabase/supabase-js` with generated `Database` types; SQL views/functions for analytics | No ORM; complex math lives in SQL or one TS module, never both |
| Auth | Supabase Auth magic link; one email in `app_owner` | No password to leak or forget |
| Validation | Zod schemas in `lib/schemas/*`, shared by actions and tests | One definition per payload |
| HTML parsing | `cheerio` (server only) | CSES is server-rendered HTML; no browser needed |
| CSV | PapaParse in a web worker (client); server receives JSON rows only | Raw file never leaves the device |
| Scheduling | Supabase `pg_cron` + `pg_net` → guarded route (D1) | Exact minute, one vendor; Vercel Hobby cron has ±59 min slop |
| Package manager | pnpm, lockfile committed | Fast, reproducible |
| Lint/format | ESLint (next config) + Prettier | Boring |
| Tests | Vitest (unit + DB), Playwright (critical flows) | Fits Next; no extra runner |
| CI | GitHub Actions: install, lint, typecheck, test, build | R14 mitigation |
| Hosting | Vercel Hobby, region `dub1` | Co-located with Supabase eu-west-1 (Dublin↔Ireland); ₹0 |

**Explicitly not installed:** Prisma/Drizzle, tRPC, Zustand/Redux, TanStack Query, Redis, BullMQ, XState, Elasticsearch, Sentry, any analytics SDK. For one user these are cost without benefit.

---

## 4. Repository layout

```
axis/
├── app/
│   ├── layout.tsx                     # shell, theme, fonts
│   ├── page.tsx                       # Home (4 blocks, parallel queries)
│   ├── login/page.tsx                 # magic-link form
│   ├── auth/callback/route.ts         # Supabase code exchange
│   ├── finance/page.tsx
│   ├── finance/import/page.tsx        # client wizard, server actions behind it
│   ├── fitness/page.tsx
│   ├── fitness/planner/page.tsx
│   ├── fitness/runs/page.tsx
│   ├── habits/page.tsx
│   ├── habits/[id]/page.tsx
│   ├── cp/page.tsx
│   ├── skills/page.tsx
│   ├── skills/queue/page.tsx
│   ├── skills/archive/page.tsx
│   ├── settings/page.tsx
│   ├── api/
│   │   ├── cron/lyfta/route.ts
│   │   ├── sync/lyfta/route.ts
│   │   ├── sync/cses/route.ts
│   │   └── export/route.ts
│   └── actions/
│       ├── habits.ts
│       ├── fitness.ts
│       ├── finance.ts
│       ├── cp.ts
│       ├── skills.ts
│       ├── targets.ts
│       └── settings.ts
├── components/                        # see frontend plan
├── lib/
│   ├── db/
│   │   ├── client.server.ts           # request-scoped, user JWT
│   │   ├── client.service.ts          # service role, imported only by routes
│   │   ├── queries/                   # one file per module, typed returns
│   │   └── types.ts                   # generated + hand-written DTOs
│   ├── domain/
│   │   ├── metrics.ts                 # METRICS registry
│   │   ├── pace.ts                    # floor | ceiling | threshold
│   │   ├── dates.ts                   # IST conversion, week bounds
│   │   ├── e1rm.ts
│   │   ├── row-hash.ts                # CSV duplicate hash
│   │   ├── slug.ts                    # skills slug normalizer
│   │   ├── riegel.ts                  # 10K/HM estimates
│   │   └── csv-map.ts                 # mapping + row classification
│   ├── integrations/
│   │   ├── lyfta.ts                   # fetch, coerce, upsert
│   │   ├── cses.ts                    # login, fetch, parse, reconcile
│   │   ├── skills-import.ts           # prompt builder + JSON extractor
│   │   └── sync-run.ts                # open/close a sync_runs row
│   ├── schemas/                       # Zod payloads
│   └── auth/                          # session helpers, middleware
├── supabase/
│   ├── migrations/
│   └── seed.sql
├── scripts/
│   ├── lyfta-backfill.ts              # local, long window
│   └── verify-rls.ts
├── tests/
│   ├── unit/
│   ├── db/
│   ├── fixtures/                      # sandbox payload, CSES HTML
│   └── e2e/
├── .env.example
└── package.json
```

---

## 5. Migrations

Use `supabase migration new <name>` from commit 1. Every file is forward-only; corrections are new migrations. Run `supabase db reset` locally before every PR that changes schema.

| # | File | Contents |
|---|---|---|
| 0001 | `extensions_and_owner` | `pgcrypto`, `pg_cron`, `pg_net`; `app_owner` (single row: email); `is_owner()`; `settings` |
| 0002 | `targets` | `targets` table, unique `(metric_key, effective_from)`, index, `current_targets` view (`security_invoker`), `target_at(text,date)` |
| 0003 | `sync_runs` | table + index `(source, started_at desc)` + `status` check |
| 0004 | `finance` | `finance_accounts`, `finance_balance_snapshots`, `finance_holdings`, `finance_import_batches`, `finance_transactions`; unique `(account_id,row_hash)`; indexes |
| 0005 | `fitness` | `exercises`, `gym_workouts`, `gym_sets`, `runs`, `plan_slots`; unique keys per PRD |
| 0006 | `habits` | `habits`, `habit_logs`; PK `(habit_id, local_date)` |
| 0007 | `cses` | `cses_problems`, `cses_attempts` (+ index), `contest_log` |
| 0008 | `skills` | `skill_tasks` + proof gate + `one_active_task` partial unique index + GIN FTS index |
| 0009 | `functions` | `fn_commit_finance_import`, `fn_promote_task`, `fn_swap_task`, `fn_habit_streak`, `fn_habit_streaks_all` |
| 0010 | `rls` | enable RLS on every table; `select/insert/update/delete` policies via `is_owner()`; revoke anon |
| 0011 | `seed` | `app_owner` (from env at setup, not committed), 3 finance accounts, `settings` row. No invented targets or habits |

**Non-negotiables in DDL**

- `local_date date` columns are written by application code, never generated from `now()::date`.
- All timestamps `timestamptz`; no `timestamp`.
- `unique (source, external_id)` on `gym_workouts` and `runs`; `unique (account_id, row_hash)` on transactions.
- `skill_tasks.proof_gate` exactly as PRD §9.
- `finance_balance_snapshots.unique (account_id, as_of_date)` — one snapshot per day, edits replace that day.
- Every FK has an index if it is used in a join/filter; add `gym_sets(workout_id)`, `cses_attempts(problem_id, logged_at desc)`, `targets(metric_key, effective_from desc)`, `finance_transactions(local_date, category)`, `habit_logs(local_date)`.

**Generated types**

```bash
supabase gen types typescript --local > lib/db/types.generated.ts
```

Regenerate after every migration; CI fails if the file is stale (`supabase gen types ... | diff -`).

---

## 6. Data access, RLS and auth

**Two clients, one rule each.**

```ts
// lib/db/client.server.ts — per request, carries the user's JWT, RLS applies
createServerClient(url, anonKey, { cookies })

// lib/db/client.service.ts — no user, bypasses RLS, imported ONLY by route handlers
createClient(url, serviceRoleKey, { auth: { persistSession: false } })
```

Enforce the import rule with an ESLint `no-restricted-imports` zone: `lib/db/client.service` may only be imported from `app/api/**`.

**`is_owner()`**

```sql
create or replace function is_owner() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') =
         (select email from app_owner limit 1)
$$;
```

Every table gets:

```sql
alter table <t> enable row level security;
create policy owner_all on <t> for all to authenticated
  using (is_owner()) with check (is_owner());
```

Views are created `with (security_invoker = true)` so they do not become an RLS bypass. SQL functions are `security invoker` except the import/promote functions, which are `security definer` **and** begin with `if not is_owner() then raise exception 'forbidden'; end if;`.

**Auth flow**

0. **Bootstrap once (B0):** create the single auth user for `divyanshujha112@gmail.com` with the admin API (`email_confirm: true`), then disable new signups in Supabase → Authentication → Providers → Email. The `app_owner` row carries the same email; RLS is the second gate. The project currently has 0 auth users, which is expected before bootstrap.
1. `/login` posts an email to a server action that calls `signInWithOtp` only if the email equals `app_owner.email`; otherwise it returns the same "check your email" message (no account enumeration, even for one user).
2. `/auth/callback` exchanges the code, sets cookies, redirects `/`.
3. `middleware.ts` refreshes the session and redirects unauthenticated page requests to `/login`, preserving `next`.
4. `/api/cron/*` skips session auth and checks `Authorization: Bearer <CRON_SECRET>` with a constant-time compare.
5. `/api/sync/*` and `/api/export` require a session **and** `is_owner()` server-side check.

**Lockout path (R13):** documented in `docs/RUNBOOK.md` — generate a magic link from the Supabase dashboard for the allow-listed email. No password exists.

---

## 7. Domain modules

### 7.1 Dates (`lib/domain/dates.ts`)

```ts
localDateOf(instant: Date): string        // 'en-CA' formatter, timeZone 'Asia/Kolkata' → YYYY-MM-DD
weekStartOf(localDate: string): string    // Monday
todayLocal(): string
isValidLocalDate(s: string): boolean
```

- One `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })` instance, module-scoped.
- No `date-fns-tz`, no manual `+05:30` arithmetic, no `toISOString().slice(0,10)` anywhere.
- Unit tests: `2026-08-20T23:30Z`, `2026-08-21T00:30Z`, `2026-08-20T05:00Z` → all resolve to the expected IST date; week boundaries around Sunday 23:59 IST.

### 7.2 Metrics registry (`lib/domain/metrics.ts`)

Code-side, typed, the only place a metric key is defined:

```ts
type PaceMode = 'floor' | 'ceiling' | 'threshold';
type Metric = {
  key: MetricKey; label: string; module: 'fitness'|'finance'|'cp'|'skills'|'habits';
  unit: 'kg'|'km'|'seconds'|'count'|'inr'|'pct';
  mode: PaceMode; precision: number;
  live: (db, ctx) => Promise<number | null>;   // one query per metric, batched by module
};
export const METRICS: Record<MetricKey, Metric>;
```

- `targetValue = null` means retired → tile renders "Set target".
- The registry is exhaustive; `MISSING_METRIC` is a compile error via a `Record<MetricKey, Metric>`.
- Adding a metric = code change + migration-free; changing a target = data row.

### 7.3 Pace (`lib/domain/pace.ts`)

One pure function used by every tile, bar and chart:

```ts
computePace({ mode, value, target, periodStart, periodEnd, now }): {
  pct: number;            // 0..n, uncapped for ceilings
  remaining: number;      // in unit; negative = overshoot
  expectedPct: number;    // elapsed share of period
  deltaLabel: string;     // 'ahead 3 days' | 'behind ₹4,200' | 'on pace'
  state: 'empty'|'on'|'ahead'|'behind'|'over';
}
```

- `floor`: `pct = value/target`; remaining `target-value`.
- `ceiling`: `pct = value/target`; rendered inverted; `>1` is `over`, styled danger, never success.
- `threshold`: `pct = target/value` when `value>0` (times: lower is better); remaining in seconds.
- `expectedPct` from elapsed days in the period (week, month, or target horizon).
- `target <= 0` or `value == null` → `empty`, no bar.
- Tests: 0/0, target 0, overspend, threshold where current is slower, exactly on target at period end.

### 7.4 e1RM (`lib/domain/e1rm.ts`)

`epley(weightKg, reps) = weightKg * (1 + reps/30)`.

Only computed when `is_completed`, `weight > 0`, `1 <= reps <= 12`, `set_type_id` not in the warmup domain (v1: no exclusion until the domain is confirmed; store raw). Persist on `gym_sets.e1rm` at ingest so pacing queries do not recompute.

### 7.5 CSV row hash (`lib/domain/row-hash.ts`)

```
normalized = description.trim().toLowerCase().replace(/\s+/g,' ')
occurrence = index among rows in this batch with the same (local_date, amount, account_id, normalized)
row_hash   = sha256(`${local_date}|${amount.toFixed(2)}|${account_id}|${normalized}|${occurrence}`)
```

- Server recomputes; client-supplied hashes are ignored.
- Occurrence is assigned in file order, so a stable file re-imports to the same hashes → `0 new`.
- Two identical ₹50 rows survive because their occurrence indexes differ.

### 7.6 Skills slug and import (`lib/domain/slug.ts`, `lib/integrations/skills-import.ts`)

`normalizeSlug`: lowercase → replace non-alphanumeric runs with `-` → collapse `-` → trim edges.
Extractor: strip code fences, find outermost `[` … matching `]`, `JSON.parse`, Zod each row.
Validation order per row: required keys → enum values → `estimated_minutes` 15–180 → slug shape → batch collision → DB collision. Invalid rows are returned with a reason, never silently dropped.
Preview and commit are two calls to the same action with `mode`; both revalidate the full payload. Commit inserts in one transaction and skips conflicts (`ON CONFLICT (topic_slug) DO NOTHING`).

### 7.7 Streaks (`fn_habit_streak`)

Definition, written down because it is not obvious:

- Walk backwards from `as_of` (today, local).
- `done` extends the streak.
- `skipped` is transparent: neither extends nor breaks.
- `missed` or no row breaks.
- If today is unset, start the walk at yesterday (an unfinished day is not a miss).
- Longest streak is computed over the whole history with the same rule; skipped days are ignored.

Return `(current int, longest int, done_days int, window_days int)` for the detail view; `fn_habit_streaks_all(as_of)` returns one row per habit for the home strip.

### 7.8 Riegel estimates (`lib/domain/riegel.ts`)

`t2 = t1 * (d2/d1)^1.06`. Candidate runs: last 8 weeks, `distance_km >= 5`, best pace first; take the median of the top 3 estimates to avoid one lucky run. Store nothing; compute for the tile.

### 7.9 Finance drift

```
expected = opening_balance + sum(transactions.amount)
drift    = expected - latest_snapshot.balance
```

Drift is shown when `abs(drift) > 1` INR and no snapshot exists for today. Never auto-correct; a snapshot is the user's reconciliation.

---

## 8. Mutations and route handlers

All server actions follow the same shape: parse → authorize (session check; RLS is the second gate) → mutate in one RPC/transaction → `revalidateTag` + `revalidatePath` → return `ActionResult`.

```ts
type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; code: 'invalid'|'conflict'|'forbidden'|'failed'; message: string; fields?: Record<string,string> };
```

| Action | Payload (Zod) | Writes | Revalidates |
|---|---|---|---|
| `setHabitLog` | `habitId, localDate, status` | upsert `habit_logs` | `home`, `habits`, `habit:<id>` |
| `createHabit` / `updateHabit` / `archiveHabit` | fields per F3.1 | `habits` | `home`, `habits` |
| `createRun` / `updateRun` / `deleteRun` | `localDate, distanceKm, durationS, kind?, note?` | `runs` | `home`, `fitness`, `runs` |
| `upsertPlanSlot` | `weekStart, dayOfWeek, slot` | `plan_slots` upsert | `fitness`, `planner`, `home` |
| `copyLastWeek` / `clearWeek` | `weekStart` | `plan_slots` in one RPC | same |
| `addBalanceSnapshot` | `accountId, asOfDate, balance, note?` | `finance_balance_snapshots` upsert | `home`, `finance` |
| `upsertHolding` / `archiveHolding` | per F1.2 | `finance_holdings` | `finance` |
| `commitFinanceImport` | `profile, filename, mapping, rows[]` | `fn_commit_finance_import` | `finance`, `home` |
| `previewFinanceImport` | same, no insert | read-only duplicate classification | — |
| `setTarget` | `metricKey, value|null, effectiveFrom, note?` | `targets` insert | `home`, all modules, `settings` |
| `selectTask` | `taskId` | `fn_promote_task` | `home`, `skills` |
| `swapTask` | — | `fn_swap_task` | `home`, `skills` |
| `completeTask` | `taskId, proofUrl, learningNote, goDeeperTag?` | `skill_tasks` update (DB gate may reject) | `home`, `skills`, `archive` |
| `skipTask` | `taskId` | `skill_tasks` status | `home`, `skills` |
| `importSkillTasks` | `domain, mode, rows` | transaction, skip conflicts | `skills`, `home` |
| `setProblemAttempt` | `problemId, status, note?, loggedAt?` | `cses_attempts` insert | `cp`, `home` |
| `createContestLog` / `updateContestLog` | per F4.4 | `contest_log` | `cp` |
| `updateSettings` | timezone, CSV profiles | `settings` | `settings` |

**Promotion and swap concurrency.** `fn_promote_task` takes `pg_advisory_xact_lock(42)`, demotes any current active row in the same transaction, then promotes the target. `fn_swap_task` does the same and picks the next `queued` task in the same domain with `estimated_minutes <= 60`, ordered by `created_at`, incrementing `swap_count` on the demoted task. The partial unique index is the final backstop.

**CSV commit** (`fn_commit_finance_import(payload jsonb) returns jsonb`):
inserts batch → recomputes each hash server-side → inserts only non-conflicting rows → optionally inserts the balance snapshot if the payload carries one → returns `{batchId, inserted, duplicates, invalid}`. One transaction; any exception rolls back everything.

**Route handlers**

| Route | Guard | Behaviour |
|---|---|---|
| `GET /api/cron/lyfta` | `Bearer CRON_SECRET`, constant-time | No-op 200 if a `running` lyfta run started < 10 min ago; else sync with `trigger='cron'` |
| `POST /api/sync/lyfta` | Session + owner | Same code path, `trigger='manual'`, returns counts |
| `POST /api/sync/cses` | Session + owner + 10-min in-flight guard | Login, one fetch, parse, reconcile, return `{solved, newSinceLast, lastSyncedAt}` or an error code |
| `GET /api/export` | Session + owner | Streams one JSON object with every table, `Content-Disposition: attachment` |

**Server action hygiene:** `'use server'` at file top; every action re-checks the session (actions are callable by a stale tab); no action accepts a `user_id`; no action trusts a client-computed total, hash or status.

---

## 9. Integration runbooks

### 9.1 Lyfta sync (`lib/integrations/lyfta.ts`)

1. Open `sync_runs(source='lyfta', trigger, window_from, window_to, status='running')`.
2. `from = localToday − 3d`, `to = localToday` as UTC date strings; `limit=100`; page until `total_pages`.
3. Sleep 1.1 s between pages; on 429/5xx retry up to 3 times with 2/4/8 s backoff, then fail the run.
4. Per workout, one transaction:
   - coerce numerics with `toNum()` → `number | null` (`''`, `null`, `NaN` → `null`; never `parseInt`);
   - read `excercise_name ?? exercise_name` (the live field is misspelled);
   - `local_date = localDateOf(new Date(workout_perform_date))`;
   - upsert `gym_workouts` on `(source, external_id)`, keep `raw jsonb`;
   - upsert `exercises` (id, name; never overwrite a manual `lift_key`);
   - replace sets for that workout: `delete from gym_sets where workout_id=...` then insert, all inside the transaction (simplest idempotent set sync);
   - compute `e1rm` per rule 7.4.
5. Close `sync_runs`: counts, `status`, `error`, `finished_at`. Failure leaves prior data untouched.
6. On success, revalidate `home`, `fitness`, `settings`.

**Response shape guard:** if `status !== true` or `workouts` is not an array, fail the run rather than treating it as empty.

**Manual Sync Now** is rejected while a run is in flight (< 10 min), not by the vendor rate limit.

### 9.2 CSES sync (`lib/integrations/cses.ts`)

Trigger only `POST /api/sync/cses`. Steps:

1. Guard: latest `sync_runs(source='cses')` with `status='running'` and `started_at > now() - interval '10 minutes'` → 409 `in_flight`.
2. `GET https://cses.fi/login` (10 s timeout) → parse hidden `csrf_token`, keep `PHPSESSID`.
3. `POST https://cses.fi/login` form `csrf_token,nick,pass` with the cookie, `redirect: 'manual'` → capture authenticated `PHPSESSID`.
4. `GET https://cses.fi/problemset/` with the cookie, identifiable UA `Axis/1.0 (personal dashboard; single user)`.
5. Parse fully **in memory**: `h2` section → following `ul.task-list` → `li.task`; skip `li.text`/`li.link`; extract task id, title, and `task-score icon <state>`; solved iff `full`.
6. If `tasks.length === 0`, abort with `parse returned 0 tasks` — **no writes**.
7. One transaction: upsert all problems (id, section, title, url, sort_order); for each solved problem whose latest attempt is not solved, insert `solved_independent` with `source='cses_sync'`; never touch `needed_hint`/`editorial_upsolve`; never downgrade.
8. Close `sync_runs` with `fetched/inserted/updated`; return `{solved, newSinceLast, lastSyncedAt}`.
9. Revalidate `cp`, `home`, `settings`.

**Failure policy:** one retry on network/5xx only. Login rejection and zero-task parses are final errors with plain messages (`login rejected`, `parse returned 0 tasks`). Credentials are read from env at call time and never logged, persisted or included in errors. No cron equivalent exists.

### 9.3 CSV import

Client parses with PapaParse in a worker, detects delimiter/encoding, maps columns per saved profile, previews, then sends rows as JSON.

Server:
- max 5,000 rows and 5 MB payload; reject future dates > 1 day and dates older than 10 years;
- amount parsing handles `1,50,000.00`, `₹`, parentheses negatives, leading `+`;
- classify `Invalid` (missing date/amount/account, bad date), `Duplicate` (hash exists), `New`;
- preview returns counts + first 50 classified rows;
- commit runs `fn_commit_finance_import`, which is atomic.

`sync_runs(source='finance_csv')` records the batch summary; `finance_import_batches` keeps the mapping for audit.

### 9.4 Skills refill import

Copy prompt (client, built from server data): the track's own curriculum, its current unit, the unit's decomposition steps, the reader baseline, tier ceiling, hard negative list (all `topic_slug` + title for the domain), last 5 `go_deeper_tag`, target minutes, a per-domain reference-host allowlist, and JSON-only rules.

Three tracks, three separate shapes — no shared content, and the prompt says so explicitly:

| Track | Shape | One refill covers | Units |
| --- | --- | --- | --- |
| `hld` | top-down decomposition | one design problem, one task per component | WhatsApp, Instagram feed, Uber dispatch, payments ledger, file sync, video streaming, distributed cache, flash sales |
| `linux` | one goal, cut into milestones | the next milestone of a container runtime | processes → shell → descriptors → memory → IPC → namespaces → cgroups → `mydocker run` |
| `ai_agents` | ladder from zero | the next rung | model basics → embeddings → attention → API calls → evals → tools → retrieval → agent loop |

Unit index = `floor((completed + active) / 8) + 1` per track, capped at 8. Slugs are prefixed `design-<n>-`, `linux-<n>-`, `agent-<n>-` so a batch is identifiable in the queue. HLD assumes prior vocabulary; Linux and Agentic systems state "zero prior knowledge, define every term".

`reference_url` is mandatory — rows without an absolute http(s) URL are invalid, and unvetted hosts are accepted with a warning. Preview also probes each fresh link (`lib/integrations/links.ts`, 4 s timeout, 6 at a time) and labels it ok / unreachable / blocks checks; a probe never invalidates a row.

Paste-back flow: extract → Zod → slug normalize → collide → preview (`N new / M duplicate / K invalid` + reasons) → commit. A failed or empty import never changes the existing queue.

### 9.5 Cron setup (D1)

```sql
-- Vault: store the deployed URL and the cron secret once
select vault.create_secret('https://axis.example.com', 'axis_url');
select vault.create_secret('<CRON_SECRET>', 'axis_cron_secret');

select cron.schedule('lyfta-daily', '0 1 * * *', $$   -- 01:00 UTC = 06:30 IST
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='axis_url') || '/api/cron/lyfta',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='axis_cron_secret'),
      'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
```

Verify with `select * from cron.job_run_details order by start_time desc limit 5;` and with `sync_runs`. pg_net is fire-and-forget: the route must be fast to accept and the work must fit the function's `maxDuration` (set 60 s; backfill is a local script, not the route).

### 9.6 Key rotation runbook (R4)

Generate new Lyfta key → update `LYFTA_API_KEY` in Vercel → redeploy → press **Sync Now** → confirm a new `sync_runs` row with `status='ok'` → record the new last 4 in `settings`. Never rotate and walk away.

---

## 10. Security and privacy

| Control | Implementation |
|---|---|
| Secrets | Live in `.env.local` (mode 600, gitignored); `.env.example` is the only committed env file. `.gitignore` blocks `.env` and `.env.*` except the example. Never commit values. |
| Secrets (server-only) | `SUPABASE_SERVICE_ROLE_KEY`, `LYFTA_API_KEY`, `CSES_USERNAME`, `CSES_PASSWORD`, `CRON_SECRET` are server-only. No `NEXT_PUBLIC_` prefix except Supabase URL + anon key. |
| Credential display | Settings shows username, key last 4, last sync; never the value |
| CSES password | Env only; never in DB, never logged, never returned; not retained as a session between presses |
| RLS | Enabled on every table; `is_owner()`; views `security_invoker`; anon role has no grants |
| Service role | Only route handlers; lint-enforced import boundary |
| CSRF | Server actions same-origin; `Origin`/`Host` check in middleware for non-GET |
| Input bounds | Zod everywhere; row/size caps on CSV; slug/length caps on import; numeric bounds on sets/runs/targets |
| SQL injection | Parameterized queries / RPC args only; no string-built SQL with user input |
| Logging | Structured logs with `sync_run_id`; redact `Authorization`, cookies, passwords, full transaction descriptions |
| Rate guards | 10-min in-flight guard for Lyfta and CSES; no queuing |
| Dependency surface | Only the packages in §3; `pnpm audit` in CI (non-blocking for dev, reviewed monthly) |
| Privacy | No analytics, no error SaaS, no third-party scripts; Vercel/Supabase logs only |

---

## 11. Performance and caching

- Home = 4 parallel queries via `Promise.all`: (training slot), (active task), (habits + streaks), (pulse metrics). Each is one round trip; no N+1.
- Analytics that would fan out (SBD best e1RM, monthly spend by category, CSES section progress) are SQL views/functions in one query.
- Cache reads with `unstable_cache` (or `'use cache'` if the pinned Next version supports it) keyed by `('home', localDate)`, tags: `home`, `fitness`, `habits`, `finance`, `cp`, `skills`. Writes call `revalidateTag` for the affected tags only.
- Target TTFB < 400 ms; DB queries < 20 ms each at this data size.
- Region reality: Supabase `eu-west-1` + Vercel `dub1` gives single-digit-ms DB round trips, but the India→Dublin hop is roughly 200 ms including connection setup (measured from this machine to Supabase Auth: median 212 ms over six requests). Four parallel queries therefore cost about one WAN round trip, leaving the 400 ms budget tight but workable. Static assets are CDN-served from India. If Hobby will not pin `dub1`, use the closest EU region (`lhr1` / `cdg1`); if p95 still exceeds the budget, recreate the Supabase project in `ap-south-1` rather than papering over it with caching.
- No third-party call on any render path; integrations run only in routes/actions.
- `next/image` unused (no content images). Fonts self-hosted, `display: swap`, subset latin.
- Export streams; do not load every table into one string.

---

## 12. Observability and failure policy

| Signal | Where | Behaviour |
|---|---|---|
| `sync_runs` | `/settings` sync log | Every run: trigger, window, counts, duration, status, error |
| Lyfta staleness | Home fitness block | Warning only when latest `ok` finished > 48 h ago; text + icon, not color alone |
| CSES staleness | `/cp` header | `Last synced 6 days ago` plain text; never a warning |
| Cron health | `cron.job_run_details` + `sync_runs` | Missing daily rows are visible as a gap |
| Supabase pause | Project setting → email alert | Documented 1-click restore |
| Errors | Route returns `{ok:false, code, message}`; action returns same | UI shows the message inline; never a silent catch |
| Parse failures | `sync_runs.error` | Must never write zeros or wipe data |

Add a `/api/health` (session-guarded) that returns DB latency and last run per source — optional, but cheap and useful when debugging from the phone.

---

## 13. Tests

**Unit (Vitest, no DB)**

- IST bucketing: 23:30Z, 00:30Z, 05:00Z, 05:30Z boundary, week start across month/year.
- e1RM: reps 0/1/12/13, weight 0/null, string inputs.
- CSV: number formats, occurrence hash for duplicate rows, re-import stability, invalid mapping.
- Pace: all four modes, zero and null targets, overshoot, elapsed-period expectation.
- Slug: case, punctuation, unicode, collision.
- Skills extractor: prose around JSON, fences, extra keys, malformed rows.
- Riegel: known run → estimate; median-of-top-3.
- Lyfta parser: fixture payload with `excercise_name`, empty strings, missing fields, pagination metadata.

**DB (local Supabase)**

- RLS: anon sees 0 rows; non-owner email sees 0; owner sees all; service role bypass documented.
- `proof_gate`: completing without proof or with 119 chars fails.
- `one_active_task`: two active inserts → second fails.
- `fn_commit_finance_import`: same payload twice → second inserts 0; failure mid-batch → 0 rows.
- `fn_swap_task`: demotes, increments, picks ≤60 min, never leaves two active.
- `target_at`: historical value correct after a later change; `current_targets` matches.
- Habit streak: done/skipped/missed/unset sequences, backfill recompute.
- CSES reconcile: solved sync does not overwrite `needed_hint` or downgrade; zero-task parse writes nothing.

**E2E (Playwright, seeded local DB)**

1. Habit chip tap → row exists; tap cycle → status changes; double-submit → one row.
2. Complete a skill task without proof → inline error and DB unchanged; with proof → archive shows it.
3. Import a CSV, then re-import the same file → `0 new, N duplicate`.
4. Force CSES parse failure via fixture → inline error, manual tag still works.
5. Magic-link login redirects and keeps the session.

**Fixtures:** commit the no-auth Lyfta sandbox payload and a sanitized CSES `problemset` HTML page. Never commit real credentials, real transaction descriptions or a real CSES session cookie.

---

## 14. Build order

Backend follows the PRD phases but with explicit exit tests.

| Step | Deliverable | Exit criteria |
|---|---|---|
| B0 (0.5 d) | Repo, Next app, Supabase project, migrations 0001–0003, auth, middleware, CI | Login works on phone and laptop; anon is blocked; CI green |
| B1 (1 d) | Targets + settings + habit tables/actions + streak function | Target edit creates a dated row; streak tests pass |
| B2 (1 d) | Skill tasks, proof gate, promote/swap RPC, archive search | DB rejects proof-less completion; one active task enforced |
| B3 (1.5 d) | Fitness: Lyfta client, parser, sync route, cron, runs, plan slots | Same payload twice = 0 duplicates; 05:00 IST workout lands on the right date |
| B4 (1.5 d) | Finance: ledgers, snapshots, holdings, CSV preview/commit | Re-import = 0 rows; atomic rollback test passes |
| B5 (1 d) | CP: CSES sync, reconcile, attempts, contest log | Real account parse; forced failure leaves tags intact |
| B6 (0.5 d) | Skills refill import + archive FTS | A real LLM JSON imports; duplicates and invalid rows reported |
| B7 (0.5 d) | Export, sync log, health, polish, runbook | JSON export works; 48 h stale warning reads real data |

Hard sequencing per PRD: B1/B2 before B3. The nightly loop is the product.

**Definition of done (backend)**

- Every route/action in §8 exists, is authorized and validated.
- Every phase exit test passes against a real local Supabase.
- `supabase db reset && pnpm test && pnpm build` is green from a clean clone.
- No secret in git, client bundle or logs; `.env.example` complete.
- A failed sync never deletes or zeroes existing data.
- One documented restore path for auth lockout and one for Supabase pause.

---

## 15. Backend risks beyond the PRD

| Risk | Trigger | Mitigation |
|---|---|---|
| Service-role leak into client | A component imports `client.service` | ESLint boundary + bundle check in CI (`grep` for service key name) |
| pg_net silently drops the cron call | Vercel cold start / timeout | Route returns fast, logs to `sync_runs`; missing daily row is visible; manual Sync Now fallback |
| Postgres free-tier connection limits | Many concurrent RSC queries | Supabase pooler (transaction mode) for serverless; 4 parallel queries max per page |
| Migration drift | Hand-edited prod schema | Forward-only migrations; `db diff` check; no dashboard DDL |
| CSV memory blowup | 20k-row file | 5k row cap + client worker + server streaming parse limit |
| Auth email typo | Magic link to wrong address | `app_owner` fixed; dashboard link runbook (R13) |
| Target edits rewrite history | Query uses `current_targets` for past buckets | Enforce `target_at` in every historical query; test |
| Double-submit habit tap | Network retry | PK `(habit_id, local_date)` + upsert |

---

## 16. Decisions to confirm

These were the PRD's open decisions. On 2026-12-28 you said **use the recommendations**, so all rows below are settled. D9 is added as an implementation decision and is also settled.

**Resolution record**

| # | Decision | Settled value |
|---|---|---|
| D1 | Cron host | Supabase `pg_cron` + `pg_net`, 06:30 IST |
| D2 | Auth | Supabase magic link, allow-listed `divyanshujha112@gmail.com` |
| D4 | Core CSES sections | Introductory, Sorting & Searching, DP, Graphs, Range Queries, Trees |
| D5 | Proof screenshots | Link only, no storage bucket |
| D6 | Manual run log | Yes, 10-second form |
| D8 | Historical targets | Point-in-time via `target_at` |
| D9 | Same-day target correction | Update today's row if created today; otherwise insert a new dated row |



---

## 17. Inputs — status

Last updated 2026-12-28.

### 17.1 Supplied and verified

| Input | Status | Notes |
|---|---|---|
| Supabase project | Created and **verified** | Region `eu-west-1`; URL + publishable key + secret key present in `.env.local`; `/auth/v1/health` → 200; `/rest/v1/` with the secret key → 200; Postgres 17.12. |
| Supabase CLI | Authenticated | CLI v3.8.0; `supabase projects list` shows `axis` as `ACTIVE_HEALTHY`, region `eu-west-1`. Project ref is derivable from the URL. |
| Supabase auth user | Not created yet | 0 users, as expected. Bootstrap creates the allow-listed user once, then disables signups (§6). |
| Allow-listed email | Supplied | `divyanshujha112@gmail.com` is the only auth identity. |
| Lyfta key | Supplied and **verified live** | `GET /api/v1/me` → 200; `GET /api/v1/workouts?limit=1` → 200; account reports 350 workouts. |
| CSES credentials | Supplied | `CSES_USERNAME` + `CSES_PASSWORD` present in `.env.local`; not exercised yet (one manual sync during B5 will verify). |
| `CRON_SECRET` | Supplied | 32+ bytes in `.env.local`; reuse as the Vercel env var and Supabase Vault secret. |
| Decisions | Resolved | See §16. |
| Targets, opening balances, holdings | Deferred to the app | No values seeded; the UI and Settings → Targets own them. The three ledger accounts are seeded with ₹0. |
| Habit registry | Start empty | No preset habits; full custom CRUD in the app. |
| Skill tasks | Start empty | Refill banner appears from day one. |
| Design direction | Approved | Night Instrument retained; reference translated, not copied (§1 of the frontend plan). |

### 17.2 Still needed (does not block scaffolding)

| # | Input | Why | How to supply |
|---|---|---|---|
| 1 | Database password for remote migrations (only if `db push` prompts; the CLI token may already carry `database_write`) | Apply migrations and install `pg_cron` schedules | Enter it once at `supabase link`, or add `DATABASE_URL=<session-pooler URI>` to `.env.local` |
| 2 | Vercel account/project | Deploy + cron URL | Invite me or create the project and tell me the name; needed at deploy, not at scaffold |
| 3 | Custom domain (optional) | Stable cron/install URL | Say "use vercel.app" if none |

The project ref is derived from `NEXT_PUBLIC_SUPABASE_URL`; no separate value is needed. Nothing blocks writing code and local UI against fixtures. DB migrations need item 1, deploy needs item 2.

### 17.3 Deliberately not seeding

- No target values, opening balances, holdings, habits or skill tasks. First run is genuinely empty, and every empty state is a real screen, not a demo.
- Seed only: `app_owner` (the email above), the three finance accounts (`Spends`, `Trip`, `Investments`, opening ₹0), and the `settings` row.
- The first CSES sync seeds the ~400-problem registry; there is no separate seed file.
- Exercise rows appear on the first Lyfta sync; `lift_key` mapping is then edited in Settings.

### 17.4 What I will not ask for

- Your CSES password in chat, your Lyfta key in chat, the Supabase service key in chat, card numbers, bank credentials, or any secret in a screenshot. Set them in `.env.local` / Vercel.
- A production database dump before the schema exists. Migrations create the shape; data arrives after.

---

## 18. Frontend contract

The frontend plan consumes these shapes; keep them stable:

- Every page receives plain serializable DTOs (`string` dates in `YYYY-MM-DD`, numbers already formatted by unit on the client).
- Every action returns `ActionResult<T>` from §8.
- Empty states are data, not errors: `null` target, no plan, no active task, no runs.
- Date-bearing writes always take an explicit `localDate`; the client sends the date it is displaying, not "today".
- Sync status is read from `sync_runs`, never inferred.
