import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const file = path.join(root, '.env.local')
if (!fs.existsSync(file)) {
  console.error('Missing .env.local')
  process.exit(1)
}

const env = {}
for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue
  const i = trimmed.indexOf('=')
  env[trimmed.slice(0, i).trim()] = trimmed.slice(i + 1).trim()
}

const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '')
const key = env.SUPABASE_SERVICE_ROLE_KEY
const email = 'divyanshujha112@gmail.com'
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  process.exit(1)
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

async function request(method, pathname, body) {
  const res = await fetch(`${url}${pathname}`, {
    method,
    headers: { ...headers, Prefer: 'return=representation,resolution=merge-duplicates' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${pathname} → ${res.status}: ${text.slice(0, 200)}`)
  return text ? JSON.parse(text) : null
}

console.log('Upserting owner row…')
await request('POST', '/rest/v1/app_owner', { id: 1, email })

console.log('Checking auth user…')
const users = await request('GET', '/auth/v1/admin/users')
const list = users?.users ?? []
if (!list.some((u) => u.email?.toLowerCase() === email)) {
  await request('POST', '/auth/v1/admin/users', { email, email_confirm: true })
  console.log('Created auth user.')
} else {
  console.log('Auth user already exists.')
}

console.log('')
console.log('Owner:', email)
console.log('Next: in Supabase → Authentication → Providers → Email, turn off “Allow new users to sign up”.')
console.log('Then set the Site URL and add /auth/callback to Redirect URLs.')
