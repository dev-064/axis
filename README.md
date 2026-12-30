# Axis

Single-user 2027 goals dashboard. One screen, one queue, one proof gate.

Built from `docs/PRD.md` with the plans in `docs/BACKEND_PLAN.md` and `docs/FRONTEND_PLAN.md`.

## What exists

- Home: today's training slot, one active build, habit check-in, 2027 pulse rail.
- Finance: three ledgers, snapshots, holdings and allocation, category totals, client-side CSV wizard with server-side preview and atomic commit.
- Fitness: Lyfta sync (daily/manual), SBD pacing with e1RM, runs, Sunday planner, planned vs actual.
- Habits: custom registry, one-tap nightly log, streaks, 53-week heatmap, backfill.
- CP: CSES manual sync, 400-problem registry, per-problem outcome tags, contest log.
- Skills: single active task, swap, proof gate, refill prompt import, archive search.
- Settings: versioned targets, integrations, sync log, JSON export, appearance.

Stack: Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4 tokens, Supabase Postgres 17/Auth, self-hosted fonts, no chart or UI kit.

Design direction: `docs/DESIGN.md` (Datum).

## Local setup

```bash
pnpm install
cp .env.example .env.local   # fill values; never commit
```

Required env:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET` (32+ random bytes)
- `LYFTA_API_KEY`
- `CSES_USERNAME`, `CSES_PASSWORD`
- `NEXT_PUBLIC_SITE_URL` (e.g. `http://localhost:3000`)

Link and apply the database:

```bash
supabase link --project-ref <ref>
supabase db push
```

Create the single owner and auth user:

```bash
pnpm bootstrap
```

This inserts `divyanshujha112@gmail.com` into `app_owner`, creates the auth user if missing, and prints the remaining Supabase Auth settings. In Supabase → Authentication → Providers → Email, turn off **Allow new users to sign up** after the owner exists. Run it after migrations.

Start:

```bash
pnpm dev
```

Open `http://localhost:3000`, enter the allow-listed email, and use the magic link. For local testing without email delivery, generate a link from the Supabase dashboard or admin API.

## Auth redirect URLs

In Supabase → Authentication → URL Configuration:

- Site URL: `http://localhost:3000` in development, your Vercel URL in production.
- Redirect URLs: `http://localhost:3000/auth/callback`, `https://<your-app>/auth/callback`.

The app also accepts the implicit `#access_token` link on `/login` for local/admin-generated links.

## Daily Lyfta cron

The migration creates `pg_cron`/`pg_net` and `fn_configure_lyfta_cron`. After the first deploy, call it once in the Supabase SQL editor:

```sql
select fn_configure_lyfta_cron('https://<your-app>', '<CRON_SECRET>');
```

It writes Vault secrets and schedules `0 1 * * *` UTC = 06:30 IST. Verify:

```sql
select * from cron.job_run_details order by start_time desc limit 5;
select source, status, fetched, inserted, updated, started_at from sync_runs order by started_at desc limit 10;
```

## Commands

```bash
pnpm dev
pnpm build
pnpm typecheck
pnpm test
pnpm lint
```

`pnpm build` must pass before deploy. Tests cover IST bucketing, pace modes, e1RM, Riegel, CSV hashing, and skills import parsing.

## Deploy

1. Create a Vercel project from the repo; set all env vars in Production and Preview.
2. Set the function region to `dub1` (closest to Supabase `eu-west-1`).
3. Set `NEXT_PUBLIC_SITE_URL` to the deployed URL.
4. Add the callback URL in Supabase Auth.
5. Run `fn_configure_lyfta_cron` with the deployed URL.
6. Press **Sync now** once and confirm a `sync_runs` row with `status='ok'`.

## Security

- Secrets only in `.env.local` / Vercel / Supabase Vault. `.env.example` is the only committed env file.
- RLS on every table via `is_owner()`; anon has no rows.
- Service role is imported only by server routes and the login server action.
- No analytics, no third-party scripts, no error SaaS.

See `docs/RUNBOOK.md` for rotation, lockout, pause recovery, and CSES failure handling.
