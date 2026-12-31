import fs from 'node:fs'
import path from 'node:path'

const env = {}
for (const line of fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8').split(/\r?\n/)) {
  const t = line.trim()
  if (!t || t.startsWith('#') || !t.includes('=')) continue
  const i = t.indexOf('=')
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim()
}
const db = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

const owners = await (await fetch(`${db}/rest/v1/app_owner?select=email&limit=1`, { headers })).json()
const email = owners[0].email
const redirect = process.argv[2] || 'https://axis-snowy-nine.vercel.app/auth/callback?next=%2Ffinance'
const res = await fetch(`${db}/auth/v1/admin/generate_link`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ type: 'magiclink', email, redirect_to: redirect }),
})
const body = await res.json()
if (!res.ok || !body.action_link) {
  console.error('failed', res.status, JSON.stringify(body).slice(0, 300))
  process.exit(1)
}
console.log(body.action_link)
