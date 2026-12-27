# 2027 Goals Dashboard

A minimalist, zero-bloat, responsive **Progressive Web App (PWA)** designed to track 2027 personal goals across **Finance**, **Fitness**, **Habits**, **Competitive Programming**, and **Engineering Skills**—accessible from both phone (installable home-screen app) and laptop.

---

## Core Design Principles

* **Manual-first where intent matters:** Finance and Competitive Programming have zero external API integrations.
* **Targeted automation:** Only clean, reliable sources (Lyfta gym workouts) are synced automatically.
* **Enforced output:** Technical skill tasks require proof of local implementation and a short learning reflection before completion.
* **Zero LLM API keys:** Skill-queue replenishment uses a clipboard prompt + validated JSON import workflow instead of paid/managed background AI calls.
* **Fast reads:** The UI reads cached database rows; third-party APIs are never queried inline during page render.

---

## Tech Stack & Architecture

* **Frontend:** React / Next.js + Tailwind CSS (configured as a PWA)
  * Mobile (`360px+`): bottom navigation bar, thumb-friendly check-ins
  * Desktop (`1280px+`): compact collapsible sidebar, wide tables/charts
* **Backend / Database:** PostgreSQL (e.g., Supabase) + scheduled daily serverless sync job + manual **Sync Now** button
* **Auth & Secrets:** Single-user authentication; third-party keys (e.g., Lyfta API key) stored strictly in server-side environment variables

---

## Home Screen (Daily Command Center)

A single scannable view answering *"What matters today?"*:

1. **Today's Training Slot** — Planned session from the Sunday scheduler vs. synced status
2. **Tonight's Build Task** — Single active implementation chunk from the Skills queue
3. **Habit Check-In Strip** — Quick daily completion status and active streak
4. **2027 Pulse Tiles** — SBD & 10K/Half-Marathon pacing, monthly spend burn, CSES completion %

---

## Modules & Requirements

### 1. Finance (Zero Automation — Manual + CSV)
* **Accounts:** Three distinct ledger cards: `Spends`, `Trip`, and `Investments`, with manual balance updates and history.
* **Categorized Investments:** Holdings grouped by asset class (e.g., Equity / MF, Fixed Income / FD, Gold, Liquid / Cash) displaying balance and **% allocation**.
* **End-of-Month CSV Importer:**
  * Client-side CSV parser (browser-based, e.g., `PapaParse`)
  * One-time column mapping (`date`, `amount`, `category`, `account`)
  * Diff preview before commit to catch duplicates or mis-mapped rows
  * Atomic update of monthly category totals and account balances

### 2. Fitness (Lyfta Sync + Sunday Planner + Deferred Run Sync)
* **Lyfta Automated Sync:**
  * Pulls workouts, exercises, sets, reps, loads, and estimated 1RMs via Lyfta Personal REST API (`GET https://my.lyfta.app/api/v1/workouts`, `GET /api/v1/exercises/progress`) using a Bearer API key
  * Scheduled daily sync + manual **Sync Now** trigger + optional CSV backfill
  * Idempotent ingestion so re-syncing never double-counts sessions
* **Running Tracker (Sync Deferred):**
  * *MVP:* 10-second manual run logger (`date`, `distance_km`, `duration`, `avg_pace`)
  * *Phase 3 Spike:* Evaluate reading Samsung Health running workouts via **Android Health Connect** (Strava API is excluded from v1 due to subscription requirement for new API apps as of June 2026)
* **Sunday Weekly Planner:**
  * Every Sunday, assign Mon–Sun as `Gym (Upper/Lower)`, `Run (Easy/Tempo/Long)`, or `Rest`
  * Compare **Planned vs. Actual** synced sessions throughout the week
* **2027 Target Pacing:**
  * **Strength (SBD):** Current working-set / e1RM vs. 2027 Squat, Bench Press, and Deadlift targets (% bar + remaining kg)
  * **Running:** Weekly mileage, pace trends, and proximity to **Sub-55 10K** and **Half Marathon**

### 3. Habits (Manual Nightly Check-In)
* **Registry:** Create, edit, pause, or archive daily habits
* **Nightly Logging:** Single-tap `Done`, `Missed`, or `Skipped` states
* **Visuals:** GitHub-style contribution heatmap and current/longest streak counters

### 4. Competitive Programming (Manual — Two-Stage Tracker)
* **No contest/platform API automation**
* **Stage 1 — CSES Problem Set Tracker:**
  * Progress bars across CSES sections (Introductory, Sorting & Searching, DP, Graphs, Range Queries, Trees, etc.)
  * Per-problem outcome tags: `Solved Independently`, `Needed Hint`, `Read Editorial (Must Upsolve)`
* **Stage 2 — Contest Transition Log:**
  * Manual log table once core CSES sections are done: `date`, `contest_name`, `solved_in_contest`, `upsolved`, `primary_bottleneck`, `rating_delta`

### 5. Skills — Nightly Build & Proof Engine (Zero-API-Key Workflow)
* **Tracks:**
  1. **HLD & Real Systems** (implementation-first patterns)
  2. **Linux Internals** (processes, syscalls, namespaces/cgroups, networking)
  3. **AI Agentic Systems (From Scratch)** (tool calling loops, ReAct, mini-RAG, multi-agent flows)
* **Single-Topic Queue:** Surfaces **one** uncompleted task per night (with a quick swap option for shorter 45-min builds)
* **Mandatory Proof Gate:** A task cannot be marked `completed` without:
  1. **Proof of Implementation:** Local commit hash, repo link, or terminal/output screenshot
  2. **Learning Note:** Short 2–3 sentence summary of what worked, failed, or surprised you
  3. *(Optional)* `go_deeper_tag` flagging a concept/bottleneck for future tasks
* **Zero-API-Key Refill Workflow (Manual Batching):**
  1. When a track drops below **5 queued tasks**, a **Refill Queue** banner appears.
  2. Clicking **Copy Refill Prompt** generates a clipboard prompt containing the target domain, current tier ceiling, all completed/queued `topic_slug` values and titles (hard negative list), recent `go_deeper_tag` notes, and strict JSON output rules.
  3. Paste into any web LLM chat (Gemini, ChatGPT, etc.) and copy the returned JSON array.
  4. Paste into the dashboard's **Import Tasks** modal, which strips code fences, extracts the JSON array, validates required fields, normalizes `topic_slug` to catch duplicates, and previews `New / Duplicate / Invalid` rows before inserting.
* **Searchable Archive:** Past completed builds and notes for fast revision

---

## Core Database Schema (`skill_tasks`)

```sql
CREATE TABLE skill_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_slug TEXT UNIQUE NOT NULL,        -- normalized slug prevents duplicates
  domain TEXT NOT NULL,                   -- 'hld' | 'linux' | 'ai_agents'
  tier INT NOT NULL DEFAULT 1,            -- 1 (core) -> 3 (advanced)
  estimated_minutes INT DEFAULT 90,
  title TEXT NOT NULL,
  implementation_goal TEXT NOT NULL,      -- exact local build requirement
  reference_url TEXT,
  status TEXT DEFAULT 'queued',           -- 'queued' | 'active' | 'completed' | 'skipped'
  proof_url TEXT,                         -- git commit / repo / screenshot
  learning_note TEXT,                     -- mandatory before 'completed'
  go_deeper_tag TEXT,                     -- feeds next refill prompt
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);