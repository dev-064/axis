# Axis runbook

## Secrets

`.env.local` is mode 600 and gitignored. `.env.example` documents names only. Never commit values.

Rotate a secret by updating the source first, deploying/restarting second, then verifying:

| Secret | Verify |
|---|---|
| `LYFTA_API_KEY` | Settings → Integrations shows last 4 + last sync; press **Sync now**; new `sync_runs` row `ok` |
| `CSES_PASSWORD` | Press **Sync CSES**; inline result `N solved`; `sync_runs` `ok` |
| `CRON_SECRET` | `curl -H "Authorization: Bearer …" https://<app>/api/cron/lyfta` returns JSON |
| Supabase keys | Login works; pages render; `pnpm build` sees them |

Lyfta rotation warning: generating a new key revokes the previous one. Generate → update Vercel → redeploy → press **Sync now** → confirm a run. Never rotate and walk away.

## Auth lockout

No password exists. In Supabase → Authentication → Users, select `divyanshujha112@gmail.com` and generate a magic link. If the user is missing, run `node scripts/bootstrap.mjs`. Do not add a second auth identity.

## Supabase free-tier pause

The project pauses after roughly 7 days of low activity; the daily cron normally keeps it warm. If paused:

1. Supabase dashboard → project → Restore.
2. Open the app; the home sync dot will be stale until a sync runs.
3. Press **Sync now**; confirm a new `sync_runs` row.

Enable the project pause email alert in Supabase settings.

## Cron failure or drift

Check:

```sql
select jobname, schedule, active from cron.job;
select * from cron.job_run_details order by start_time desc limit 10;
select * from sync_runs where source = 'lyfta' order by started_at desc limit 10;
```

If the cron fired but the route failed, the sync log shows `status='error'` and the message. The route is idempotent on `(source, external_id)`; retrying is safe. Manual sync is always the fallback.

## CSES sync failure

The module is manual by contract and must not break when scraping fails.

- `login rejected`: credentials or markup changed. Manual tagging still works.
- `parse returned 0 tasks`: markup changed or the page was blocked. **No rows were written.**
- `A CSES sync is already running`: the 10-minute in-flight guard; wait.
- CSES timestamp age is plain metadata, never a warning.

Do not add a scheduler for CSES. D7 is manual-only.

## Data export / restore

`GET /api/export` returns one JSON object containing every table. It is a logical backup, not a `pg_dump`. To restore, apply migrations then insert from the export in dependency order (owner/settings first, then ledgers, targets, habits, tasks).

## Migration discipline

- Forward-only files in `supabase/migrations/`.
- Apply with `supabase db push`; never hand-edit production schema.
- After a schema change, regenerate types if you add typed clients and run `pnpm typecheck && pnpm build`.
- `supabase db reset` locally before a schema PR.

## Known limits

- Run sync is manual; Health Connect needs a native companion app (deferred).
- CSES solved-state is scraped; how you solved it is manual.
- Proof is trust-based: a pasted link satisfies the DB gate. The note is the real record.
- iOS is a read-mostly PWA; no background sync or offline write queue.
