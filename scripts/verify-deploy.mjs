import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const env = {}
for (const line of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
  const t = line.trim()
  if (!t || t.startsWith('#') || !t.includes('=')) continue
  const i = t.indexOf('=')
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim()
}

const db = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const site = 'https://axis-snowy-nine.vercel.app'
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

// 1. Point the Lyfta cron at production.
const cron = await fetch(`${db}/rest/v1/rpc/fn_configure_lyfta_cron`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ p_url: site, p_secret: env.CRON_SECRET }),
})
console.log('configure cron:', cron.status, cron.status === 204 ? 'ok' : (await cron.text()).slice(0, 200))

// 2. Hit the deployed cron endpoint with the real secret.
const run = await fetch(`${site}/api/cron/lyfta`, {
  headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
})
console.log('deployed cron endpoint:', run.status, (await run.text()).slice(0, 300))

// 3. Unauthorised call must be refused.
const denied = await fetch(`${site}/api/cron/lyfta`)
console.log('unauthenticated call:', denied.status)

// 4. What the sync recorded.
await new Promise((r) => setTimeout(r, 2000))
const rows = await fetch(`${db}/rest/v1/sync_runs?select=source,status,fetched,inserted,updated,error,started_at&order=started_at.desc&limit=3`, { headers })
console.log('sync_runs:', JSON.stringify(await rows.json(), null, 2))
