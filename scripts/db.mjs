import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const envFile = path.join(root, '.env.local')
const env = {}
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const t = line.trim()
  if (!t || t.startsWith('#') || !t.includes('=')) continue
  const i = t.indexOf('=')
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim()
}

const url = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('missing supabase env')
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

const TABLES = [
  'app_owner', 'settings', 'targets', 'sync_runs',
  'finance_accounts', 'finance_balance_snapshots', 'finance_holdings', 'finance_import_batches', 'finance_transactions',
  'finman_transactions',
  'exercises', 'gym_workouts', 'gym_sets', 'runs', 'plan_slots',
  'habits', 'habit_logs',
  'cses_problems', 'cses_attempts', 'contest_log',
  'skill_tasks',
]

const mode = process.argv[2] || 'backup'

if (mode === 'backup') {
  const dump = { taken_at: new Date().toISOString(), project: url, tables: {} }
  let total = 0
  for (const t of TABLES) {
    const res = await fetch(`${url}/rest/v1/${t}?select=*`, { headers })
    if (!res.ok) { console.log(t.padEnd(28), `ERR ${res.status}`); continue }
    const rows = await res.json()
    dump.tables[t] = rows
    total += rows.length
    console.log(t.padEnd(28), String(rows.length).padStart(5))
  }
  const dir = path.join(root, 'backups')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `axis-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  fs.writeFileSync(file, JSON.stringify(dump, null, 2))
  console.log(`\ntotal rows: ${total}\nbackup: ${file} (${(fs.statSync(file).size / 1024).toFixed(1)} kB)`)
}

if (mode === 'wipe') {
  const keep = new Set(['app_owner', 'settings', 'cses_problems', 'exercises', 'finance_accounts'])
  for (const t of TABLES) {
    if (keep.has(t)) { console.log(t.padEnd(28), 'kept (config or catalogue)'); continue }
    // PostgREST refuses an unfiltered DELETE, so use the first column of a real
    // row (a primary key in practice) with a "not null" filter to match all rows.
    const peek = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, { headers })
    const sample = peek.ok ? (await peek.json())[0] : null
    if (!sample) { console.log(t.padEnd(28), 'already empty'); continue }
    const anchor = Object.keys(sample)[0]
    const res = await fetch(`${url}/rest/v1/${t}?${encodeURIComponent(anchor)}=not.is.null`, {
      method: 'DELETE',
      headers: { ...headers, Prefer: 'return=minimal' },
    })
    console.log(t.padEnd(28), res.ok ? `cleared via ${anchor} (${res.status})` : `ERR ${res.status} ${(await res.text()).slice(0, 120)}`)
  }
}

if (mode === 'verify') {
  for (const t of TABLES) {
    const res = await fetch(`${url}/rest/v1/${t}?select=*`, { headers: { ...headers, Prefer: 'count=exact' } })
    const n = res.headers.get('content-range')?.split('/')[1] ?? '?'
    console.log(t.padEnd(28), String(n).padStart(5))
  }
}
