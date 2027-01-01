# PRD — Axis: 2027 Goals Dashboard

| Field | Value |
|---|---|
| Product | **Axis** — single-user 2027 goals dashboard (PWA) |
| Version | v1.2 — D3 (dynamic versioned targets) + D7 (manual CSES sync) folded in |
| Date | 2026-12-27 |
| Owner | Divyanshu (sole user, sole developer) |
| Source | `docs/axis_info.md` |
| Status | Ready to build; 6 open decisions in §15 |

---

## 1. Problem

Five goal areas — Finance, Fitness, Habits, Competitive Programming, Engineering Skills — currently live in five disconnected places (spreadsheets, gym app, notes, memory). The failure modes are predictable:

- **No single answer to "what matters today".** The plan exists, but the daily view doesn't.
- **Tracking decays.** Anything that takes more than ~10 seconds per day stops happening by week 3.
- **Logging without output.** "Completed" gets ticked without proof, so the skill track becomes a reading list.
- **Tool fatigue.** Five apps and four logins for one person's goals is overhead with no payoff.

**Thesis:** one screen, one queue, one proof gate. Automate only the one thing that automates cleanly (Lyfta gym data); make everything else a 10-second manual tap, and make the *manual* modules enforce evidence so they produce output, not activity.

---

## 2. Goals

| # | Goal | Measure |
|---|---|---|
| G1 | Daily use is near-zero friction | Home screen actionable in < 10s; nightly check-in < 30s |
| G2 | All five areas visible in one scannable view | Home loads p95 < 1.5s on 4G; zero blocking third-party calls |
| G3 | Skill track produces shipped code, not ticks | 100% of `completed` tasks have proof_url + learning_note (DB-enforced) |
| G4 | Pipeline never starves | Refill banner fires at < 5 queued tasks per track; refill takes < 3 min |
| G5 | Zero recurring cost; all third-party credentials server-side | ≤ ₹0/month infra; 2 server-side credentials total (Lyfta key, CSES login); 0 in the client |
| G6 | Works as an installed app on phone and in a wide layout on laptop | Installable PWA (Android + iOS), lab-equivalent responsive layouts |

## 3. Non-goals (v1)

- Multi-user, sharing, social, or public profiles.
- Bank/broker integrations, AA (Account Aggregator), SMS parsing for spend.
- Strava integration (subscription-gated since 2026-06-01 — see §8.4).
- Automated Codeforces/contest-platform scraping.

> **Amended 2026-12-27:** CSES solved-state *read-sync* is now in scope (F4.6). Your `axis_info.md` said "no contest/platform API automation"; that is a design choice, not a technical limit. CSES exposes solved state on an authenticated HTML page for your own account, and I verified a full parse today (400 tasks, 18 sections, 47 solved). What stays manual is *how* you solved each problem — CSES does not record that.
- Native mobile app for anything except the Phase 3 Health Connect bridge (§8.3).
- Push notifications in v1 (async notification needs a scheduler + service worker; deferred, see §14 R11).
- Any LLM call at runtime, server or client.

---

## 4. User

**One user, two contexts.** Design for these two and nothing else.

| Context | When | Device | Intent | Constraint |
|---|---|---|---|---|
| **Nightly build** | 22:00–00:30 IST | Phone, one-handed | What's tonight's task? Tick habits. Log the build. | Dark room, thumb reach, 44px targets, no typing if avoidable |
| **Weekly review** | Sunday evening | Laptop | Plan next week's training, import the month's spend CSV, review pacing tiles | Wide tables, side-by-side planned vs actual, keyboard-friendly |
| **In-gym / post-run** | Any | Phone | Glance at today's slot; log a run in 10s | Outdoors, glare, sunlight readability |

Time zone is **IST (UTC+05:30)** and every date boundary in the product means *local* date. This is not cosmetic — it drives a real bug class (§14 R2).

---

## 5. Product principles

1. **Manual-first where intent matters.** Finance and CP are typed in by hand, on purpose. Ambiguity in a bank feed costs more than typing "Trek fuel — 800 — Trip".
2. **Two integrations, both read-only, neither clever.** Lyfta syncs itself daily on its documented API and is idempotent. CSES refreshes **only when you press a button** — authenticated scrape, never scheduled. Nothing else reaches the network.
3. **The queue holds one item.** A backlog you can see is a backlog you can avoid. One task is a decision you can only make one way.
4. **Completion is evidence.** No proof, no `completed`. Enforced in the DB, not the UI.
5. **Reads are local.** Every render reads Postgres. Third-party APIs are touched only by the sync job and the manual Sync button.
6. **Boring tech.** Postgres + Next.js. No queues, no state machine library, no ORM gymnastics, no event bus for one user.

---

## 6. Information architecture

```
Home (/)                     daily command center
├── /finance                 ledgers, holdings, CSV import
├── /fitness                 planned vs actual, SBD + run pacing
│   ├── /fitness/planner     Sunday week planner
│   └── /fitness/runs        manual run log
├── /habits                  registry, heatmap, streaks
├── /cp                      CSES sections + contest log
├── /skills                  tonight's task, tracks, archive
│   ├── /skills/queue        full queue per track, refill banner
│   └── /skills/archive      searchable completed builds
└── /settings                targets, integrations, CSV mappings, sync log
```

**Navigation**
- `≥ 1024px`: persistent collapsible sidebar (icon-only when collapsed), content max-width 1360px.
- `< 1024px`: bottom tab bar, 4 items — Home, Log (habits + run quick-add), Plans, More. Reachable one-handed; safe-area-inset respected.
- `/` is a single scroll: 4 blocks, no tabs, no carousel.

---

## 7. Functional requirements

### F0 — Home: Daily Command Center

Answers "what matters today?" in four blocks, top to bottom.

| ID | Requirement |
|---|---|
| F0.1 | **Today's Training Slot** — resolves today's planner entry → `Gym Upper` / `Gym Lower` / `Run Easy|Tempo|Long` / `Rest`. Shows ✅ synced match, ⏳ planned-not-done, ⚠️ unplanned-extra (a synced workout with no plan), or `—` if the week isn't planned yet, with a link to the planner. |
| F0.2 | **Tonight's Build Task** — the single `active` skill task for the night, with domain chip, tier, estimated minutes, and two actions: `Open` and `Swap (45 min)`. |
| F0.3 | **Habit Check-In Strip** — one row of habit chips per active habit, each cycling `unset → done → missed → skipped`, showing current streak inline. Writes immediately (optimistic, revert on failure). |
| F0.4 | **2027 Pulse Tiles** — four tiles, every denominator resolved from the live target registry (§9), never hardcoded: **SBD** (3 mini bars vs `squat_e1rm_kg` / `bench_e1rm_kg` / `deadlift_e1rm_kg`), **Running** (weekly km vs `weekly_run_km`, plus proximity to `run_10k_seconds` / `run_hm_seconds`), **Spend burn** (month-to-date vs `monthly_spend_inr`, with % of month elapsed as the pace line), **CSES** (% solved + sections vs `cses_solved_total` / `cses_sections_complete`). A tile with no target set renders a `Set target` CTA, never an empty bar — a bar without a denominator is a lie. |
| F0.5 | Blocks are independently rendered and cached; a slow or failing tile never blocks the page. |
| F0.6 | If local date ≠ a planned date and no plan exists for the current week, F0.1 degrades to a "Plan this week" CTA — the only place the home screen asks instead of tells. |

**Acceptance:** with all data present, the page renders in one request, no client-side fetch waterfall, and every block is tappable to its detail view. With the DB empty (day 1), it renders with empty states and no errors.

---

### F1 — Finance (manual + CSV)

**F1.1 Ledger cards.** Three fixed ledgers: `Spends`, `Trip`, `Investments`.
- Each card: current balance, delta vs last month, last-updated timestamp, and `Update balance` (writes a `balance_snapshots` row, never mutates history).
- Balance is *reconciled*, not derived: it is the source of truth for "how much is in this account", with transaction sums shown alongside as a cross-check. Where they diverge, the UI flags `drift` (opening_balance + Σtransactions ≠ latest snapshot) so a missed CSV shows up instead of hiding.

**F1.2 Categorized investments.** Holdings under `Investments`, each with asset class ∈ {Equity & MF, Fixed Income & FD, Gold, Liquid & Cash}, value, and share of total. UI shows a horizontal 100% stacked bar plus a table with balance + % allocation, sorted desc. Asset-class subtotals roll up. Allocation is computed, never stored.

**F1.3 End-of-month CSV importer.**
1. File is parsed **client-side** (PapaParse, in a web worker); the server never receives the raw file.
2. First import for a given bank profile: column mapping UI, saved once per profile (`date`, `amount`, `category`?, `account`, optional `note`).
3. Preview table: parsed rows + computed impact, with each row classified `New` / `Duplicate` / `Invalid`, and a summary (`+₹42,180 across 63 txns → Spends`).
4. Commit is **atomic**: one Postgres function inserts the batch, transactions, and the balance snapshot in a single transaction. Partial imports do not exist.
5. Duplicate detection is a deterministic row hash: `sha256(local_date | amount | account | normalized_description)` with an occurrence index for repeats of the same tuple within a batch (two identical ₹50 chai rows are both kept; re-importing the same file adds nothing).
6. Re-importing an already-imported file yields `0 new, N duplicate`. That is the expected, tested behavior.

**Acceptance:** a re-import of the same file inserts zero rows. A mis-mapped amount column is caught in preview (all rows `Invalid` or wildly negative) before commit.

**F1.5 Ledger targets.** Each ledger carries targets from the shared registry: `monthly_spend_inr` (ceiling, on `Spends`), `trip_fund_inr` (floor, on `Trip`), `investments_inr` and `liquid_cash_inr` (floors, on `Investments`). Cards show `₹68,000 of ₹1,50,000` with a thin bar and months-to-target at the current run rate. Direction is a property of the metric, not of the chart — a ceiling inverts the bar (overspend turns red instead of reading as "more progress"), which is the whole reason `direction` is data.

**F1.4 Monthly category totals.** Derived by query over transactions for the calendar month; displayed as a table plus top-5 bar. No materialized totals table to keep out of sync.

---

### F2 — Fitness (Lyfta sync + Sunday planner + manual runs)

**F2.1 Lyfta sync.**
- `GET https://my.lyfta.app/api/v1/workouts?from&to&limit&page` with `Authorization: Bearer <LYFTA_API_KEY>`; 100/page max, paginate until `total_pages`.
- Ingestion is **idempotent** on `(source='lyfta', external_id)` — upsert, never duplicate. Re-running over the same window must be a no-op (verified by a test that runs the same payload twice).
- Every run writes a `sync_runs` row: trigger, window, fetched/inserted/updated, duration, error. This is how silent sync death is detected (§14 R5).
- Triggers: (a) daily scheduled job, (b) manual **Sync Now** button, (c) CSV backfill import in the same preview→commit shape as F1.3.
- **Window rule:** the API filters on UTC dates while the product thinks in IST. Every sync requests `from = local_today − 3 days` and derives `local_date` from `workout_perform_date` converted to IST. Workouts before 05:30 IST would otherwise fall on the previous UTC day and be invisible or double-counted on a boundary day.

**F2.2 Data captured per workout:** workout id, title, performed_at (UTC) + local_date, body_weight, total_volume, and per exercise: `exercise_id`, name, and per set: weight, reps, RIR, distance, duration, `set_type_id`, `is_completed`. Numeric fields arrive as **strings** and may be empty — the parser must coerce or null, never `parseInt('')`.

**F2.3 Derived metrics.** e1RM is computed locally (Epley: `w × (1 + reps/30)`), because the workouts payload carries no 1RM field.
- Per-workout: best e1RM per lift key.
- Lift key mapping is a small editable table (`exercises.lift_key ∈ squat|bench|deadlift|null`) so "Back Squat", "High-Bar Squat" etc. map to one target. Unmapped exercises are kept but excluded from SBD pacing.
- Sets with `reps > 12` are excluded from e1RM (formula error grows); warmup/drop sets excluded by `set_type_id` once its value domain is confirmed.

**F2.4 Running tracker (MVP).** 10-second form: date (defaults today), distance_km, duration, computed avg pace. Optional note. Editable and deletable. Sync is explicitly Phase 3.

**F2.5 Sunday planner.** A week grid: 7 columns (Mon–Sun) × slots. Each cell is one of `Gym Upper`, `Gym Lower`, `Run Easy`, `Run Tempo`, `Run Long`, `Rest`. Bulk actions: `Copy last week`, `Clear week`. The planner opens by default on the Sunday of the current week; `Plan next week` is the primary CTA at any point.

**F2.6 Planned vs Actual.** Week view joins plan slots to (a) synced gym workouts matched by local_date and inferred upper/lower from lift composition, (b) logged runs matched by local_date and inferred type from distance. Result per day: `Match`, `Missed`, `Unplanned`, `Rest`. Week summary: planned N / done M, adherence %.

**F2.7 2027 pacing.** Every denominator comes from the target registry (§9), so a new training cycle is a target edit, not a deploy.
- Strength: three bars (Squat / Bench / Deadlift): best e1RM vs `*_e1rm_kg`, `% of target`, `remaining kg`, 12-week sparkline.
- Running: weekly km vs `weekly_run_km` (target band per week), pace trend, and proximity to `run_10k_seconds` / `run_hm_seconds` computed from best recent effort — not a single lucky run.
- **History rule:** today's tiles read `current_targets`; every historical bucket reads `target_at(metric, week_end)`, the target that was in force *then*. Raising the squat target in March does not retroactively turn January into a failure, and lowering it does not manufacture a win.

---

### F3 — Habits (nightly manual check-in)

- **F3.1 Registry:** create/edit/pause/archive. Fields: name, icon/emoji, cadence (`daily` only in v1), sort order, active|paused|archived. Archived habits keep their history and disappear from the strip.
- **F3.2 Nightly log:** three states per habit per local date — `done`, `missed`, `skipped` (skipped = intentional, excluded from streak and from adherence denominator). Unset is a valid state (no row). Single tap; optimistic write; the strip is the only surface needed.
- **F3.3 Heatmap:** GitHub-style, 53 weeks × 7 days, 4 intensity buckets (`unset`, `missed`, `skipped`, `done`) with tooltips. Per-habit heatmap on detail view.
- **F3.4 Streaks:** current and longest, computed from `habit_logs`. `missed` and `unset` both break the streak; `skipped` is neutral (does not break, does not extend).
- **F3.5 Backfill:** any past date editable from the habit detail view (last 365 days). Home strip is today-only to keep the nightly path one tap.

**Acceptance:** tapping a chip twice does not create two rows (`PRIMARY KEY (habit_id, local_date)`); the streak recomputes on backfill.

---

### F4 — Competitive Programming (sync-assisted, two stages)

**F4.1 CSES tracker.** Seeded problem registry: section → problems (slug, title, URL). Sections: Introductory, Sorting & Searching, Dynamic Programming, Graph Algorithms, Range Queries, Trees, Mathematics, String Algorithms, Geometry, Advanced Techniques. Registry is data, not code — new problems are inserts, not deploys.

**F4.2 Per-problem outcome tag:** `solved_independent` | `needed_hint` | `editorial_upsolve` | `unsolved`. A problem can hold one current tag plus a change log (`cses_attempts`) so an upsolve flips the tag to `solved_independent` without erasing that it was once editorial'd.

**F4.3 Section progress:** solved / total per section, % bar, badge when a section hits 100%. Overall % on the pulse tile.

**F4.4 Stage 2 contest log:** table with `date`, `contest_name`, `solved_in_contest`, `upsolved`, `primary_bottleneck` (free text + optional tag), `rating_delta`. Free-form entry; no API. Bottleneck tags roll up into a "top bottlenecks" list.

**F4.5 Stage gating:** Stage 2 is visible but shows a "core CSES sections not complete" notice until the user marks it started. Soft gate — never blocks data entry (blocking a log you actually have is worse than a nudge).

**F4.6 CSES sync — manual trigger only, read-only, best-effort.** A **Sync CSES** button refreshes *solved* state so the 47/400 number stays honest without 400 checkboxes.

> **Decision D7 (2026-12-27): on-demand only.** No scheduled job, no cron route, no background trigger, no "sync on page load", no retry-in-background. The scrape runs **if and only if** you press the button. Rationale: scraping a volunteer-run academic site should be a deliberate, visible act with a human watching it — and CP progress is not a number that needs to be true at 06:00.

- **Trigger:** `Sync CSES` on the `/cp` header, mirrored in Settings → Integrations. One press = re-login + one page fetch (~2 requests). The button shows a spinner while running, inline result on completion (`47 solved · 2 new since last sync`), and an inline error on failure. A 10-minute in-flight guard rejects double-taps; a run is never queued.
- **Auth:** `GET /login` → capture `PHPSESSID` + hidden `csrf_token`; `POST /login` with `csrf_token`,`nick`,`pass` → authenticated `PHPSESSID`. Credentials are server-side env vars (`CSES_USER`, `CSES_PASS`) and nothing else. The session cookie is **not** persisted between presses — each press re-authenticates, so the server holds no standing session token.
- **Fetch:** **one** `GET /problemset/` per run. Parse `h2` → `ul.task-list` → `li.task` in document order; extract `task/{id}`, title, and the `task-score icon {state}` class. Solved = `full`.
- Reconcile: match on `cses_problems.id = task id`. `unsolved → solved` sets the problem's outcome tag **only if no tag exists yet**, as `solved_independent` with a `source='cses_sync'` marker so you can re-tag later. Sync **never** downgrades a tag you set by hand, and never touches `needed_hint`/`editorial_upsolve`.
- Registry seeding falls out of the same parse: the first sync inserts all ~400 problems + 18 sections, so there is no separate seed task.
- **Failure policy:** one retry, then `sync_runs.status='error'` with the reason shown inline (`login rejected` / `parse returned 0 tasks`). A parse that yields 0 tasks is a **failure, not a reset** — it must never wipe existing tags or progress. Manual tagging keeps working with zero network; the module is fully usable if you never press the button.
- **Staleness is information, not an alarm:** the CP header shows `Last synced 6 days ago`. No warning colour, no home-screen nag — this module is manual by contract, and a three-week-old timestamp is a legitimate state.
- **Etiquette:** one login + one page fetch per press, identifiable User-Agent, no parallel crawling, no other users' stats pages.

---

### F5 — Skills: Nightly Build & Proof Engine

The most opinionated module, and the one with a hard invariant.

**F5.1 Tracks:** `hld` (HLD & real systems), `linux` (Linux internals), `ai_agents` (agentic systems from scratch). Each task has tier 1–3, estimated minutes, title, `implementation_goal` (the exact local build requirement), optional `reference_url`.

**F5.2 Single-topic queue.** Home surfaces exactly one `active` task. Selecting tonight's task promotes it `queued → active`. Only one `active` row can exist globally — enforced by a partial unique index (`UNIQUE (status) WHERE status = 'active'` on a constant expression, or a single-row `active_task` table; prefer the former via a partial unique index on a computed column).

**F5.3 Swap (45 min).** Swap demotes the current task back to `queued`, increments `swap_count`, and promotes the next task with `estimated_minutes ≤ 60`. Three swaps in one night is allowed; the count is visible (`swapped 2×`) because repeated swapping is itself data.

**F5.4 Mandatory proof gate.** `status → completed` requires **both**:
1. `proof_url` — non-empty, and passes a shape check (git SHA-ish, `http(s)://` repo/commit link, or uploaded screenshot path).
2. `learning_note` — ≥ 20 words / ~120 chars, enforced in DB (`CHECK (status <> 'completed' OR (proof_url IS NOT NULL AND length(learning_note) >= 120))`) and mirrored in the UI with inline validation.

Plus optional `go_deeper_tag` — one line naming the concept to revisit; it feeds the next refill prompt.

**Acceptance:** an `UPDATE ... SET status='completed'` without proof fails at the DB level, not just in the form.

**F5.5 Refill workflow (zero API keys).**
- Banner appears when any track has `< 5` tasks in `queued`. Shows per-track counts.
- **Copy Refill Prompt** builds a clipboard prompt containing: target domain, current tier ceiling, hard negative list (all `topic_slug` + titles for that domain, any status), last 5 `go_deeper_tag` notes, `estimated_minutes` target, and strict output rules (JSON array only, exact keys, no prose, no fence).
- The user pastes that into any web LLM, then pastes the returned array back.
- **Import modal** validates: strips ``` fences, extracts the outermost JSON array, drops invalid rows with per-row reasons, normalizes `topic_slug` (`lowercase → non-alnum to hyphen → collapse → trim`) and rejects collisions both **within the batch** and **against the DB**, then previews `N new / M duplicate / K invalid` before insert. Insert is one transaction.
- Import never overwrites an existing task; duplicates are skipped, not merged.

**F5.6 Searchable archive.** Full-text search over `title`, `implementation_goal`, `learning_note`, `go_deeper_tag` for `completed` tasks; filter by domain/tier; card shows proof link + note + completion date. Search is Postgres `tsvector` — no search service.

---

### F6 — Settings & Targets

- **Targets (the primary section).** One table listing every registered metric: current target, unit, direction, last changed, live value, and inline edit. Saving writes a **new `targets` row** dated `effective_from` (default today; backdating allowed behind a confirm that says plainly it rewrites past pacing). Under the editor, a per-metric history (`₹40,000 from 2027-01-01 → ₹60,000 from 2027-04-01`) so the target's own trajectory is auditable. Retiring a metric = a row with `target_value = null`; nothing is deleted.
- **Deep link from the metric.** Every pulse tile, ledger bar and pacing chart has a pen that opens the editor focused on that metric. "Why is this bar empty?" must be one tap, not a settings hunt.
- Also: timezone, Lyfta key status (last 4 + last sync), CSES credential status (username + last sync age), CSV profiles and mappings, sync log, export-everything (JSON), `Danger: reset demo data`.

---

## 8. Feasibility assessment

Verified against the live API and current vendor docs on 2026-12-27. "Verified" means I hit the endpoint or read the primary doc today, not that it is documented somewhere.

### 8.1 Capability matrix

| Capability | Verdict | Evidence / notes | Confidence |
|---|---|---|---|
| Lyfta workout sync | **Feasible, low risk** | `https://my.lyfta.app/developers` documents free personal keys, 60 req/min, 5000 req/day, `GET /api/v1/workouts` with `from`/`to`/`limit`/`page`. OpenAPI at `/openapi.json` confirms `/api/v1/workouts`, `/api/v1/workouts/summary`, `/api/v1/exercises/progress`, `/api/v1/exercises`, `/api/v1/me` | High |
| Parser built before key exists | **Feasible** | No-auth sandbox `GET /api/sandbox/v1/workouts` returns the *same shape*; I fetched it and got a full "Upper Strength" workout with sets | High — verified by live call |
| e1RM / personal records from API | **Partial** | Workout payload has no 1RM field; `/api/v1/exercises/progress` returns 401 unauthenticated and carries **no schema in OpenAPI** (`{}`). Plan: compute e1RM locally; treat `progress` as a nice-to-have behind a spike | Medium |
| Lyfta → browser direct call | **Possible but unused** | Sandbox returns `access-control-allow-origin: *`. Still call it server-side only: keeps the key out of the client and keeps render fast | High |
| Supabase Postgres + RLS + Auth | **Feasible** | Standard. Free tier: 2 active projects, pauses after 7 days of low activity | High |
| Daily scheduled sync | **Feasible with caveat** | Vercel Hobby cron = **once per day, fired anywhere inside the scheduled hour** (±59 min), and "Cron Jobs" is now legacy in favour of Vercel Schedules. Alternative: Supabase `pg_cron` + `pg_net` for exact timing | High |
| Manual **Sync Now** | **Feasible** | Plain authed server action; no scheduler dependency | High |
| Client-side CSV import (PapaParse) | **Feasible** | Standard; worker keeps the main thread free. Server receives parsed rows only | High |
| PWA install (Android/iOS) | **Feasible, iOS is second-class** | Android: full install + service worker. iOS: Add-to-Home-Screen, no Background Sync / Periodic Sync APIs, push only via Safari 16.4+; clipboard write requires a user gesture (satisfied by the Copy button) | High |
| Habit heatmap + streaks | **Trivial** | 365 cells DOM, computed streak query | High |
| CSES solved-state read-sync | **Feasible — verified live** | No public API, but `GET /problemset/` with a logged-in `PHPSESSID` returns every task as `<li class="task">` with `<span class="task-score icon full">` on solved ones. Real parse of your account today: **400 tasks, 18 sections, 47 solved** (Introductory 24/24, Sorting 23/35). Login is a plain form: `GET /login` sets `PHPSESSID` + hidden `csrf_token`; `POST /login` with `csrf_token`,`nick`,`pass`. No JS, no token signing. Triggered by a button only, never scheduled (D7) | High |
| CSES *how you solved it* (hint / editorial / independent) | **Not automatable** | The page records solved/unsolved only. The three-state outcome tag is genuinely yours to set | Certain |
| CSES scrape robustness | **Fragile by nature** | Unofficial HTML scraping: markup can change without notice, and the site is a volunteer-run academic service — treat as best-effort with a manual fallback, never as a dependency the app breaks on | Medium |
| Skills refill without API key | **Feasible** | Clipboard + JSON import; the only real risks are LLM output shape drift and slug collisions, both handled by the validator | High |
| Proof gate enforced | **Feasible in DB** | `CHECK` constraint + partial unique index for single active task | High |
| Strava run sync | **Not viable in v1** | Confirmed: as of **2026-06-01** new Standard-Tier Strava API apps require a Strava subscription (existing Standard devs from 2026-06-30); 1 athlete by default, self-upgrade to 10 | High |
| Run sync via Health Connect | **Not viable from a PWA** | Health Connect is on-device only: data lives on the handset, permission is granted to an *installed* app, and `ExerciseSessionRecord`/`DistanceRecord` reads require an Android runtime permission. A web app cannot reach it. Needs a Kotlin companion app that reads and relays | High |
| Run sync via Google Fit REST | **Closed off** | No new signups since 2024-05-01; Google's FAQ says there is **no alternative to the Fit REST API** and deprecation comes during 2027 | High |
| Run sync via Google Health API | **Technically exists, practically no** | Server-reachable cloud API, but OAuth 2.0 with restricted scopes + verification; not worth it for one user | Medium |

### 8.2 What this means for scope

Three things move from "just build it" to "deliberately deferred", and the PRD's structure follows:

1. **Run sync is a Phase 3 spike, not a Phase 2 feature** — because the only working path is an Android companion app, which is a separate deliverable (Kotlin, permissions, Play internal testing, or a sideloaded debug APK). MVP stays manual.
2. **e1RM is our computation, not Lyfta's** — so the SBD tiles depend on our parser correctness, and we should test e1RM math with fixture data rather than expecting the API to hand us a number.
3. **The daily cron is best-effort within the hour** — so "synced today" must never be assumed. Any place that says "synced" reads actual rows, and a stale `sync_runs` surfaces as a warning.

### 8.3 Residual unknowns (small, bounded)

- `set_type_id` value domain (which id is warmup/drop/failure). Mitigation: store raw, exclude only by `is_completed` in v1, refine later.
- `/api/v1/exercises/progress` payload. Mitigation: build behind a flag, log and inspect on first real call.
- Personal key rotation semantics: generating a new key **revokes the previous one**, and the key is shown once. Mitigation: documented rotation runbook — generate new key, update env var, redeploy, then confirm `sync_runs` success; never rotate and walk away.
- Exercise-name variants (`Back Squat` vs `Barbell Back Squat`) collapse to SBD targets only through the manual `lift_key` mapping.
- CSES `task-score` class vocabulary (`full` observed, and whether `zero`/`partial` appear for attempted-but-unsolved). Mitigation: treat anything that isn't `full` as unsolved; store the raw class string so a new value is data, not a crash.

### 8.4 Explicitly rejected alternatives

| Option | Why rejected |
|---|---|
| Strava API | Subscription required for new apps since 2026-06-01 |
| Google Fit REST | Closed to new signups; API dies during 2027; no replacement for server-side reads |
| Samsung Health direct | No public web/desktop export API; partner-only access |
| Bank API / AA / SMS parsing | Verification burden, credential custodianship, and cost for a zero-budget single user |
| Hobby LLM API key for refills | Contradicts the zero-key principle; quota anxiety for a weekly job; clipboard flow is 90 seconds |
| Firebase / Firestore | Relational queries for pacing/streaks/joins are the whole product; Postgres wins |

---

## 9. Data model

Postgres 15+. All timestamps `timestamptz`; every user-facing date is a stored `local_date date` computed in IST at write time, never recomputed from UTC at read time.

```sql
-- ============ shared ============
create table settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Kolkata',
  lyfta_key_last4 text,
  cses_user text,
  updated_at timestamptz default now()
);

-- ============ targets: one versioned registry for every module ============
-- Changing a target INSERTS a row. Nothing is ever updated in place or deleted.
create table targets (
  id uuid primary key default gen_random_uuid(),
  metric_key text not null,          -- must exist in the code-side METRICS registry
  target_value numeric(14,2),        -- null = target retired from this date onward
  effective_from date not null,      -- defaults to local_today; backdating allowed
  note text,                         -- why it moved: "new SBD cycle", "trip budget raised"
  created_at timestamptz default now(),
  unique (metric_key, effective_from)
);
create index on targets (metric_key, effective_from desc);

-- the target in force today (what every tile reads)
create view current_targets as
select distinct on (metric_key) metric_key, target_value, effective_from
from targets
order by metric_key, effective_from desc;

-- the target in force on any past day (what every historical chart reads)
create function target_at(p_metric text, p_date date) returns numeric
language sql stable as $$
  select target_value from targets
   where metric_key = p_metric and effective_from <= p_date
   order by effective_from desc limit 1
$$;

create table sync_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null,                 -- 'lyfta' | 'finance_csv' | 'skills_import'
  trigger text not null,                -- 'cron' | 'manual'
  window_from date, window_to date,
  fetched int default 0, inserted int default 0, updated int default 0,
  status text not null default 'running',  -- 'running'|'ok'|'error'
  error text,
  started_at timestamptz default now(),
  finished_at timestamptz
);

-- ============ finance ============
create table finance_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,            -- 'Spends' | 'Trip' | 'Investments'
  kind text not null check (kind in ('spends','trip','investments')),
  currency text not null default 'INR',
  opening_balance numeric(12,2) not null default 0,
  archived boolean default false,
  created_at timestamptz default now()
);

create table finance_balance_snapshots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id) on delete cascade,
  as_of_date date not null,
  balance numeric(12,2) not null,
  note text,
  created_at timestamptz default now(),
  unique (account_id, as_of_date)
);

create table finance_holdings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id) on delete cascade,
  name text not null,
  asset_class text not null check (asset_class in ('equity_mf','fixed_income','gold','liquid')),
  value numeric(12,2) not null,
  units numeric(16,4),
  as_of_date date not null default current_date,
  archived boolean default false
);

create table finance_import_batches (
  id uuid primary key default gen_random_uuid(),
  filename text, profile text, row_count int, skipped int,
  mapping jsonb, committed_at timestamptz default now()
);

create table finance_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id),
  local_date date not null,
  amount numeric(12,2) not null,        -- negative = outflow
  category text,
  description text,
  row_hash text not null,               -- sha256(date|amount|account|desc|occurrence)
  source text not null default 'manual' check (source in ('manual','csv')),
  batch_id uuid references finance_import_batches(id),
  created_at timestamptz default now(),
  unique (account_id, row_hash)
);
create index on finance_transactions (local_date, category);

-- ============ fitness ============
create table exercises (
  exercise_id int primary key,          -- Lyfta id
  name text not null,
  lift_key text check (lift_key in ('squat','bench','deadlift')),  -- null = unmapped
  updated_at timestamptz default now()
);

create table gym_workouts (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'lyfta',
  external_id bigint not null,
  performed_at timestamptz not null,
  local_date date not null,
  title text,
  body_weight numeric(5,2),
  total_volume numeric(12,2),
  raw jsonb,
  created_at timestamptz default now(),
  unique (source, external_id)
);
create index on gym_workouts (local_date);

create table gym_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references gym_workouts(id) on delete cascade,
  exercise_id int references exercises(exercise_id),
  exercise_name text not null,
  set_index int not null,
  weight numeric(7,2), reps int, rir numeric(3,1),
  distance_m numeric(9,2), duration_s int,
  set_type_id text,
  is_completed boolean default true,
  e1rm numeric(7,2),                    -- Epley, computed at ingest
  unique (workout_id, exercise_id, set_index)
);

create table runs (
  id uuid primary key default gen_random_uuid(),
  local_date date not null,
  distance_km numeric(5,2) not null,
  duration_s int not null,
  avg_pace_s_per_km int generated always as (case when distance_km > 0 then round(duration_s / distance_km)::int end) stored,
  kind text check (kind in ('easy','tempo','long','race','other')),
  source text not null default 'manual' check (source in ('manual','health_connect','csv')),
  external_id text,
  note text,
  created_at timestamptz default now(),
  unique (source, external_id)
);

create table plan_slots (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,             -- Monday of the week, IST
  day_of_week int not null check (day_of_week between 1 and 7),
  slot text not null check (slot in ('gym_upper','gym_lower','run_easy','run_tempo','run_long','rest')),
  note text,
  updated_at timestamptz default now(),
  unique (week_start, day_of_week)
);

-- ============ habits ============
create table habits (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text,
  cadence text not null default 'daily',
  sort_order int default 0,
  state text not null default 'active' check (state in ('active','paused','archived')),
  created_at timestamptz default now()
);

create table habit_logs (
  habit_id uuid not null references habits(id) on delete cascade,
  local_date date not null,
  status text not null check (status in ('done','missed','skipped')),
  updated_at timestamptz default now(),
  primary key (habit_id, local_date)
);

-- ============ competitive programming ============
create table cses_problems (
  id text primary key,                  -- slug, e.g. '1621-distinct-numbers'
  section text not null,
  title text not null,
  url text not null,
  sort_order int default 0
);

create table cses_attempts (
  id uuid primary key default gen_random_uuid(),
  problem_id text not null references cses_problems(id) on delete cascade,
  status text not null check (status in ('solved_independent','needed_hint','editorial_upsolve','unsolved')),
  logged_at date not null default current_date,
  note text,
  source text not null default 'manual' check (source in ('manual','cses_sync'))
);
create index on cses_attempts (problem_id, logged_at desc);

create table contest_log (
  id uuid primary key default gen_random_uuid(),
  local_date date not null,
  contest_name text not null,
  solved_in_contest int default 0,
  upsolved int default 0,
  primary_bottleneck text,
  bottleneck_tag text,
  rating_delta int,
  notes text
);

-- ============ skills ============
create table skill_tasks (
  id uuid primary key default gen_random_uuid(),
  topic_slug text unique not null,
  domain text not null check (domain in ('hld','linux','ai_agents')),
  tier int not null default 1 check (tier between 1 and 3),
  estimated_minutes int default 90,
  title text not null,
  implementation_goal text not null,
  reference_url text,
  status text not null default 'queued' check (status in ('queued','active','completed','skipped')),
  proof_url text,
  learning_note text,
  go_deeper_tag text,
  swap_count int default 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now(),
  constraint proof_gate check (
    status <> 'completed'
    or (proof_url is not null and length(btrim(proof_url)) > 0
        and learning_note is not null and length(btrim(learning_note)) >= 120)
  )
);

-- only one active task, globally
create unique index one_active_task on skill_tasks ((status = 'active')) where status = 'active';
create index on skill_tasks (domain, status, tier);
create index on skill_tasks using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(implementation_goal,'') || ' ' || coalesce(learning_note,'')));
```

### 9.1 Metric registry (code, not data)

`targets.metric_key` must resolve in a code-side `METRICS` map — label, unit, direction, how to compute the live value, which pace mode to use. Adding a metric is a code change; changing a target is a data change. Seeded set (no values — you set them in-app; the PRD deliberately invents no numbers):

| `metric_key` | Module | Unit | Pace mode | Live value comes from |
|---|---|---|---|---|
| `squat_e1rm_kg` / `bench_e1rm_kg` / `deadlift_e1rm_kg` | Fitness | kg | floor | max `gym_sets.e1rm` where `exercises.lift_key` matches, trailing 12 weeks |
| `weekly_run_km` | Fitness | km | floor | Σ `runs.distance_km` in the current Mon–Sun week |
| `run_10k_seconds` / `run_hm_seconds` | Fitness | seconds | threshold | best pace-derived estimate (Riegel from best recent run, not a single sample) |
| `gym_sessions_per_week` | Fitness | count | floor | distinct `gym_workouts.local_date` in the week |
| `monthly_spend_inr` | Finance | ₹ | ceiling | Σ `finman_transactions` debits for the IST calendar month, read from the `finman_monthly_spend` view |
| `trip_fund_inr` | Finance | ₹ | floor | latest `finance_balance_snapshots` on `Trip` |
| `investments_inr` | Finance | ₹ | floor | Σ `finance_holdings.value` on `Investments` |
| `liquid_cash_inr` | Finance | ₹ | floor | Σ holdings where `asset_class = 'liquid'` |
| `cses_solved_total` | CP | count | floor | count of problems whose latest attempt is a solved state |
| `cses_sections_complete` | CP | count | floor | sections at 100% |
| `skills_tasks_completed` | Skills | count | floor | `skill_tasks` where `status='completed'` |
| `habit_adherence_pct` | Habits | % | floor | `done / (done + missed)` over the last 30 days |

**Pace math** (one function, four modes, so no chart re-implements it):
- `floor` — higher is better: `pct = value / target`, remaining = `target − value`.
- `ceiling` — lower is better but bounded (spend, screen time): `pct = value / target` drawn inverted, over-100% turns red rather than reading as success.
- `threshold` — lower is better and unbounded (5K/10K/HM times): `pct = target / value` (target 3300 s, current 3600 s → 91.7%), remaining expressed in seconds, not percent.
- Every mode also computes an **expected** progress from elapsed period (month, week, or target horizon) and shows `ahead by 3 days` / `behind ₹4,200` — a percentage with no pace anchor is unreadable at a glance.

**Notes on the schema decisions**
- `unique (source, external_id)` is the idempotency contract for Lyfta, runs and CSV — one mechanism, all pipelines.
- `local_date` is stored, not derived: timezone math happens once, at ingest, and is unit-testable.
- Finance reconciliation is snapshots + transactions, not a mutable balance column. Drift becomes visible instead of silently wrong.
- Streaks are queried, not stored. At 365 rows/habit/year there is no performance argument for caching, and cached streaks go stale on backfill.
- Targets are **append-only and effective-dated**, because targets change and history must not. A mutable `settings.target_squat_kg` column would silently rewrite last quarter's charts every time you edited it; a row per change keeps "was I on pace in March?" answerable. Metrics themselves (label, unit, direction, how to compute the current value) live in a code registry — adding a metric is code, changing a target is data.

---

## 10. API surface

Next.js App Router. Reads happen in server components (direct DB). Writes are server actions. Only three route handlers exist:

| Route | Method | Purpose | Guard |
|---|---|---|---|
| `/api/cron/lyfta` | `GET` | Daily sync | `Authorization: Bearer ${CRON_SECRET}`; idempotent; no-ops if a run started < 10 min ago |
| `/api/sync/lyfta` | `POST` | Manual sync | Session + single-user check; same code path as cron, `trigger='manual'` |
| `/api/sync/cses` | `POST` | Manual CSES re-sync (button handler) | Session + 10-min in-flight guard. **No cron equivalent — deliberately absent** |
| `/api/export` | `GET` | Full JSON dump | Session |

Everything else (habit taps, run log, task transitions, CSV commit, skills import) is a server action with Zod validation and `revalidatePath`. No public API, no webhooks, no third-party callbacks.

**Lyfta sync algorithm (shared by cron and manual):**

1. Insert `sync_runs(status='running')`.
2. `from = local_today − 3d`, `to = local_today` (UTC date strings); page while `page <= total_pages`, `limit = 100`.
3. For each workout: upsert `gym_workouts` on `(source, external_id)`; `local_date = (performed_at at time zone 'Asia/Kolkata')::date`; upsert sets; ensure `exercises` rows exist; compute `e1rm` for completed sets with `1 ≤ reps ≤ 12` and `weight > 0`.
4. Update `sync_runs` counts + `status`. On error: `status='error'`, message stored, previous data untouched (transaction per workout).
5. Surface result in the UI as a toast (`12 fetched / 1 new`)
 and in `/settings` sync log.

**Rate-limit safety:** a full backfill of 3 years ≈ 30–40 pages ≈ 4k workouts — well inside 5000/day, and the job sleeps 1.1s between pages to stay under 60/min. A manual Sync Now during a cron run is rejected by the 10-minute in-flight guard, not the API.

---

## 11. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Home TTFB < 400ms (cached DB read), LCP < 1.5s on 4G mid-range Android. No N+1: home = 4 parallel queries, single round trip each. |
| Offline | Service worker precaches shell + last home snapshot; reads work offline (stale), writes queue a toast error (no offline write queue in v1 — silent divergence is worse than a visible failure). |
| Responsive | Verified at 360, 390, 414, 768, 1024, 1280, 1536. Bottom nav < 1024px; sidebar ≥ 1024px. No horizontal scroll at any width. |
| Touch | All targets ≥ 44×44px; habit chips spaced ≥ 8px; bottom nav respects `env(safe-area-inset-bottom)`. |
| A11y | Keyboard-complete on desktop; visible focus rings; `aria-pressed` on habit chips; heatmap cells have accessible labels; contrast ≥ 4.5:1 in both themes. |
| Dark mode | Follows system; all tokens defined once. Phone use is at night — dark is the default expectation. |
| Auth | Single user. Supabase Auth magic link on a single allow-listed email; `auth.uid()` checked in RLS. No public signup, no third-party login. |
| Security | Lyfta key and `CRON_SECRET` server-only env vars, never `NEXT_PUBLIC_*`. RLS on every table. No service-role key in client bundle. Uploaded screenshots (if used) go to a private bucket with signed URLs. |
| Cost | ₹0/month: Vercel Hobby + Supabase Free. Documented upgrade trigger: if Supabase pauses or 500MB is approached. |
| Reliability | Every sync is observable via `sync_runs`. Fitness: home warns when `max(finished_at) > 48h`, because that sync is supposed to be automatic. CSES: last-synced age is shown as plain text, never a warning — an on-demand module cannot be stale. |
| Privacy | Single-user personal finance data. No analytics SDK, no third-party scripts, no error-reporting SaaS. Vercel/Supabase logs only. |

---

## 12. Phasing

Assumes ~10 focused hours/week. "MVP" = the thing that must exist before 2027-01-01 for the tracker to mean anything.

| Phase | Scope | Exit criteria | Est. |
|---|---|---|---|
| **P0 — Skeleton** | Next.js + Tailwind + Supabase, auth, RLS, shell (bottom nav + sidebar), design tokens, deploy | Logged in on phone (installed) and laptop; empty home renders | 1 day |
| **P1 — MVP (habits + home + skills)** | F3 habits, F0.2/F0.3 blocks, F5 task queue + proof gate + archive, settings targets | Nightly loop works end to end on the phone | 2–3 days |
| **P2 — Fitness** | Lyfta sync (cron + manual), SBD pacing, plan slots, planned-vs-actual, manual runs | Same payload ingested twice = 0 duplicates; pacing tiles correct on fixture data | 3–4 days |
| **P3 — Finance** | Ledgers, snapshots, holdings + allocation, CSV importer with mapping + diff + atomic commit | Re-importing a file inserts 0 rows | 3 days |
| **P4 — CP** | CSES sync (F4.6) — which *is* the registry seed, attempt logging, section progress, contest log, stage gate | Real account shows 47/400 correctly; a forced parse failure leaves manual tagging working | 1–2 days |
| **P5 — Refill engine** | Prompt builder, import validator + preview, banner | A real Gemini/ChatGPT response imports cleanly, duplicates caught | 1–2 days |
| **P6 — Polish** | Heatmap, sparklines, empty states, offline shell, a11y pass, export | Lighthouse PWA installable; keyboard nav complete | 2 days |
| **P7 — Spike (deferred)** | Health Connect: Kotlin companion or Google Health API | A real Samsung Health run lands in `runs` unattended, or the spike is closed with a written verdict | 2–5 days, not v1 |

**Hard sequencing rule:** P1 before P2. The habit + task loop is the product; a beautiful fitness dashboard with a dead nightly loop is the failure mode this PRD exists to prevent.

---

## 13. Success metrics (self-assessed, no telemetry)

| Metric | Target by Mar 2027 |
|---|---|
| Habit check-in days / 90 | ≥ 75 |
| Skill tasks completed with proof / 12 weeks | ≥ 10 |
| Lyfta sync success rate | ≥ 95% of days, 0 silent failures > 48h |
| Weeks with a plan set before Monday | ≥ 10 of 13 |
| CSES solved | ≥ 120 problems, ≥ 4 sections complete |
| Monthly spend CSV imported | 3 of 3 months, 0 double-count incidents |
| Manual re-entry / corrections of synced data | ~0 (a high number means the parser is wrong) |

---

## 14. Risks & bottlenecks (ranked)

| # | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| **R1** | **Health Connect is impossible from a PWA.** On-device permissions mean an installed Android app is mandatory; there is no server-side path to that same data (Google Fit REST is closed to new signups and dies during 2027; the Google Health API is server-reachable but needs restricted-scope OAuth verification). | Kills "deferred run sync" dream; adds a whole second codebase | **High** (certain, if attempted) | MVP = manual run log (10s). Treat P7 as a spike with a written go/no-go. Acceptable fallback: keep manual forever — 3 runs/week is 30 seconds. |
| **R2** | **UTC vs IST date bucketing.** `from`/`to` are UTC dates; `workout_perform_date` is a UTC timestamp. A 05:00 IST run/gym session belongs to the previous UTC day. Naive `date_trunc` produces ghost workouts, double-counted sessions, and a "today" tile that says Rest on a training day. | Wrong data in the one automation you trust; erodes the product | **High** | Store `local_date` at ingest, always convert with `at time zone 'Asia/Kolkata'`, always fetch a `−3 day` overlap window, unit-test 23:30/00:30/05:00 IST cases. |
| **R3** | **Lyfta payload fragility.** `excercise_name` is misspelled in the live API; all numerics are strings and can be `""`; `set_type_id` domain is undocumented; no e1RM field; `/exercises/progress` has no schema in OpenAPI and 401s. | Sync crashes on an empty weight; SBD tiles show wrong numbers | **High** | Coerce-with-null parser (never `parseInt`), keep `raw jsonb` for reprocessing, `lift_key` mapping table, e1RM computed locally with rep cap. |
| **R4** | **Key rotation footgun.** Lyfta shows a key once and **revokes the previous key** when you generate a new one. Rotating before updating the env var = silent sync death. | Days of missing workouts, discovered weeks later | Medium | Runbook in `/docs`: generate → update env → redeploy → verify `sync_runs`. Plus the 48h stale warning on home. |
| **R5** | **Silent sync death / Supabase free-tier pause.** Free projects pause after ~7 days of inactivity, and a paused project looks like a broken app. Conversely, a cron that fails still "looks fine" unless recorded. | App appears down; data quietly stale | Medium | Daily cron keeps the project warm; `sync_runs` + home banner at > 48h; email alert on project pause (Supabase setting); documented 1-click restore. |
| **R6** | **Cron imprecision.** Vercel Hobby fires anywhere inside the scheduled hour, and Cron Jobs are now legacy (Schedules is the successor). | "Synced this morning" is false at 07:00 if the job fired at 07:55 | Medium | Never label a day synced unless rows exist; if precision matters, move the job to Supabase `pg_cron` + `pg_net` (exact minute, no extra vendor). |
| **R7** | **CSV importer duplicate detection.** Identical same-day amounts (two ₹50 coffees) must both survive; re-imports must add nothing. A naive hash either drops real rows or duplicates the file. | Corrupted month totals; false confidence | Medium | Occurrence-indexed row hash; preview shows `New/Duplicate/Invalid`; commit is atomic; re-import = 0 rows is a written test. |
| **R8** | **Skills import quality.** LLM output shape drifts (prose around JSON, fences, extra keys), and slugs collide ("React Hooks 101" vs "react-hooks"). | Import fails at 23:00 and the night's task disappears | Medium | Tolerant extractor (outermost `[...]`), Zod per row, slug normalizer, collision check against batch **and** DB, per-row reject reasons, preview before insert, and a "queue not empty" guard so a failed import never leaves zero tasks. |
| **R9** | **Proof gate becomes theater.** A pasted link satisfies the constraint without proving anything. | The invariant this module exists for is void | Medium | Accept trust-based proof (it's your own repo), but make the note the *first* field (2–3 sentences before you paste a URL), show proof in the archive so old builds are auditable, and count `go_deeper_tag` → next task so the loop visibly closes. |
| **R10** | **Scope creep into a five-app product.** Five modules is five mini-products; finance CSV and CP registry alone are days. | Nothing ships before 2027, habits never start | **High** | Hard sequencing (P1 before P2), MVP = 3 blocks + habits + skills, defer P3–P5 behind a working nightly loop, and build the CP registry as seed data (one SQL file), not features. |
| **R11** | **iOS PWA limits.** No Background Sync/Periodic Sync; push only Safari 16.4+; install is buried in Share → Add to Home Screen; storage can be evicted. | Partner-device experience degrades silently | Medium | Reads must come from the server (they do); no offline write queue; SW caches shell only, versioned with a "new version available" prompt; treat iOS as read-mostly. |
| **R12** | **Timezone/`local_date` drift on retroactive edits.** Editing yesterday's habit or a run from last week must write the *target* date, not today. | Streaks and planned-vs-actual quietly wrong | Low-Med | Every write action takes an explicit `local_date`; no `current_date` defaults in mutation paths (only in DDL defaults). |
| **R13** | **Single-user auth lockout.** Magic link to a typo'd/expired email, or a Supabase auth config change. | You can't get into your own dashboard | Low | Allow-list one email; keep a documented admin path (Supabase dashboard → generate link); no password to forget. |
| **R15** | **CSES scrape drift + credential custody.** Unofficial HTML scraping on a volunteer-run academic site; markup or rate policy can change without notice, and the app would then hold a password capable of acting as you. | CP progress drifts from the site, or the app becomes a credential liability | Low | Trigger is manual-only (F4.6), so there are no unattended requests and no drift you can act on without noticing it — you press the button because you want the number; sync is optional and additive (manual tagging is the source of truth); credentials in server env only, never client-side and never logged; session cookie encrypted at rest; parse failure = loud `sync_runs.error`, never a silent zero; a manual "mark section solved" path keeps the module alive if scraping dies permanently. |
| **R14** | **Repository/branch hygiene.** `main` has zero commits today; no CI, no migrations discipline. | Schema drift, unreproducible state | Low | Supabase migrations from commit 1 (`supabase migration new`), CI = `next build` + typecheck, `.env.example` committed. |

---

## 15. Open decisions

These change real work; they're listed with my recommendation so you can just say "yes" or override.

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | Hosting for the daily cron: Vercel Hobby cron vs Supabase `pg_cron` | **Supabase `pg_cron` + `pg_net`** | Exact-minute timing, no ±1h slop, one vendor, and the job lives next to the data |
| D2 | Auth: magic link vs passkey vs simple password | **Supabase magic link, allow-listed email** | Zero secrets to manage; passkeys are nicer but more code for one user |
| **D3 — DECIDED 2026-12-27** | **Are 2027 targets fixed values or editable?** → **Fully dynamic, versioned, and shared across every module** (SBD, runs, spend cap, trip fund, investments, CSES, skills). Edited in Settings → Targets; each change is a dated row (F6, §9). | **As decided** | A year is long enough that a fixed target is either sandbagged in January or abandoned in July. Values start empty and are set in-app — no numbers are invented here. |
| D8 | When a target changes, should past charts recompute against the new target, or keep the target in force at the time? | **Keep point-in-time** (`target_at`) for history, current for today's tiles | Otherwise every edit rewrites the past and the trend line stops meaning anything. Override is one word if you'd rather see everything against today's target. |
| D4 | Which CSES sections count as "core" for the Stage 2 gate | **Introductory, Sorting & Searching, DP, Graphs, Range Queries, Trees** | Matches the doc; gate is soft anyway |
| D5 | Screenshots as proof: upload to Supabase Storage, or paste a link only | **Link only in v1** | Storage = bucket policies + signed URLs + cleanup; a repo link is stronger proof anyway |
| D6 | Do you actually want the run logger at all, or is a weekly km input enough? | **Manual run log (10s)** | Weekly totals can't produce pace trend or a 10K estimate |
| **D7 — DECIDED 2026-12-27** | **CSES: sync solved-state, or keep CP fully manual?** → **Sync solved-state, manual button only, no scheduler** | **As decided** | Verified working today. Sync removes the 400-checkbox chore; the hint/editorial tag — the part that actually predicts contest readiness — can't be scraped anyway, so it stays yours. Zero-blocking: works with sync off. |

---

## 16. Appendix

### A. Verified API evidence (2026-12-27)

```
GET https://my.lyfta.app/api/sandbox/v1/workouts        → 200, CORS *
{ "status": true, "count": 2, "workouts": [ {
    "id": 1001, "title": "Upper Strength", "body_weight": 82,
    "workout_perform_date": "2026-08-20T17:05:00.000Z",   ← UTC timestamp, not a date
    "total_volume": 12400,
    "exercises": [ { "exercise_id": 2, "excercise_name": "Bench Press",   ← typo is the live field
                     "exercise_type": "weight_reps",
                     "sets": [ { "weight": "80", "reps": "5", "rir": "2",  ← strings
                                 "set_type_id": "1", "is_completed": true } ] } ] } ] }

GET https://my.lyfta.app/openapi.json                   → paths:
  /api/v1/workouts            (limit≤100, page, from, to, client_id)
  /api/v1/workouts/summary    /api/v1/exercises
  /api/v1/exercises/library   /api/v1/exercises/progress  (401 unauth, no schema)
  /api/v1/collections /templates /schedule /me /profile /feed /clients

Rate limits (vendor docs): 60 req/min, 5000 req/day. Key shown once;
generating a new key revokes the old one.
```

### B. CSES evidence (2026-12-27)

```
GET /login                      → 200, Set-Cookie: PHPSESSID=..., form fields [csrf_token, nick, pass], action="" method="post"
GET /problemset/ (logged in)    → 200, 62,693 bytes, contains /logout

<div class="content">
<h2>Introductory Problems</h2><ul class="task-list">
<li class="task"><a href="/problemset/task/1068">Weird Algorithm</a>
  <span class="detail">187928 / 196104</span> <span class="task-score icon full"></span>

parsed: 400 li.task across 18 sections; 47 with class "full"
  Introductory Problems 24/24   Sorting and Searching 23/35
  Dynamic Programming 0/23      Graph Algorithms 0/36      ... (16 sections @ 0)
  TOTAL 47/400
```

Notes: `li.text` (Introduction) and `li.link` (Create new account, Statistics) appear inside the first `ul` under "General" and must be skipped — they are not tasks. Section names on the live site differ slightly from `axis_info.md` ("Tree Algorithms" not "Trees"; "Sorting and Searching" not "Sorting & Searching"; 8 additional sections exist: Sliding Window, Interactive, Bitwise Operations, Construction, Advanced Graph, Counting, Additional I & II).

### C. Glossary

- **e1RM** — estimated one-rep max; Epley: `w × (1 + reps/30)`.
- **SBD** — Squat / Bench / Deadlift.
- **local_date** — the calendar date in `Asia/Kolkata` that a user-facing event belongs to.
- **Pulse tile** — one of the four 2027-pacing indicators on home.
- **Refill** — refilling a skill track's queue via clipboard prompt → LLM → validated JSON import.
- **Proof gate** — the DB constraint blocking `completed` without `proof_url` + `learning_note`.
