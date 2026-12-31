import * as cheerio from 'cheerio'
import { createServiceClient } from '@/lib/supabase/service'
import { todayLocal } from '@/lib/domain/dates'

const BASE = 'https://cses.fi'
const UA = 'Axis/1.0 (personal dashboard; single user)'

type ParsedTask = { id: string; title: string; section: string; url: string; solved: boolean; order: number }

function cookiesFrom(headers: Headers): string {
  const values = headers.getSetCookie?.() ?? []
  return values.map((v) => v.split(';')[0]).filter(Boolean).join('; ')
}

async function fetchWithCookies(url: string, cookie: string, init: RequestInit = {}) {
  return fetch(url, {
    ...init,
    headers: {
      'User-Agent': UA,
      Cookie: cookie,
      ...(init.headers ?? {}),
    },
    redirect: init.redirect ?? 'manual',
    signal: AbortSignal.timeout(15_000),
  })
}

export async function parseProblemset(html: string): Promise<ParsedTask[]> {
  const $ = cheerio.load(html)
  const tasks: ParsedTask[] = []
  let currentSection = 'Unknown'
  let order = 0
  $('h2').each((_, h2) => {
    const name = $(h2).text().trim()
    if (!name || name.toLowerCase() === 'general') return
    currentSection = name
    let list = $(h2).nextAll('ul.task-list').first()
    if (!list.length) {
      const parent = $(h2).parent()
      list = parent.find('ul.task-list').first()
    }
    list.find('li.task').each((__, li) => {
      const link = $(li).find('a[href*="/problemset/task/"]').first()
      const href = link.attr('href') ?? ''
      const match = href.match(/\/problemset\/task\/(\d+)/)
      if (!match) return
      const id = match[1]!
      const title = link.text().trim()
      const scoreClass = $(li).find('.task-score').attr('class') ?? ''
      tasks.push({ id, title, section: currentSection, url: `${BASE}/problemset/task/${id}`, solved: /(^|\s)full(\s|$)/.test(scoreClass), order: order++ })
    })
  })
  return tasks
}

export async function syncCses() {
  const user = process.env.CSES_USERNAME
  const pass = process.env.CSES_PASSWORD
  if (!user || !pass) throw new Error('CSES credentials are missing')
  const service = createServiceClient()
  const { data: run } = await service.from('sync_runs').insert({ source: 'cses', trigger: 'manual', status: 'running' }).select('id').single()
  const runId = (run as { id: string } | null)?.id
  try {
    const login = await fetch(`${BASE}/login`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15_000) })
    if (!login.ok) throw new Error(`login rejected (${login.status})`)
    const jar = cookiesFrom(login.headers)
    const $ = cheerio.load(await login.text())
    const csrf = $('input[name="csrf_token"]').attr('value') ?? ''
    if (!csrf) throw new Error('login rejected (no csrf token)')
    const body = new URLSearchParams({ csrf_token: csrf, nick: user, pass })
    const auth = await fetchWithCookies(`${BASE}/login`, jar, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE, Referer: `${BASE}/login` },
      body,
    })
    const authCookie = cookiesFrom(auth.headers) || jar
    if (auth.status >= 400) throw new Error(`login rejected (${auth.status})`)
    const page = await fetchWithCookies(`${BASE}/problemset/`, authCookie)
    if (!page.ok) throw new Error(`problemset returned ${page.status}`)
    const html = await page.text()
    if (!html.includes('/logout') && !html.includes('problemset')) throw new Error('login rejected')
    const tasks = await parseProblemset(html)
    if (!tasks.length) throw new Error('parse returned 0 tasks')

    let inserted = 0; let updated = 0; let solved = 0
    const { data: existingRows } = await service.from('cses_problems').select('id,section,title,url,sort_order')
    const existing = new Map((existingRows ?? []).map((r: { id: string; section: string; title: string; url: string; sort_order: number }) => [r.id, r]))
    const rows = tasks.map((task) => {
      if (task.solved) solved += 1
      return { id: task.id, section: task.section, title: task.title, url: task.url, sort_order: task.order }
    })
    const changed = rows.filter((row) => {
      const old = existing.get(row.id)
      return !old || old.section !== row.section || old.title !== row.title || old.url !== row.url || old.sort_order !== row.sort_order
    })
    inserted = rows.filter((row) => !existing.has(row.id)).length
    updated = changed.length - inserted
    if (changed.length) {
      const upsert = await service.from('cses_problems').upsert(changed, { onConflict: 'id' })
      if (upsert.error) throw new Error(upsert.error.message)
    }

    const solvedIds = tasks.filter((t) => t.solved).map((t) => t.id)
    if (solvedIds.length) {
      const { data: attempts } = await service
        .from('cses_attempts')
        .select('problem_id,status,created_at')
        .in('problem_id', solvedIds)
        .order('created_at', { ascending: false })
      const latest = new Map<string, string>()
      for (const a of (attempts ?? []) as { problem_id: string; status: string }[]) {
        if (!latest.has(a.problem_id)) latest.set(a.problem_id, a.status)
      }
      const fresh = solvedIds.filter((id) => !latest.has(id) || latest.get(id) === 'unsolved')
      if (fresh.length) {
        const ins = await service.from('cses_attempts').insert(
          fresh.map((problem_id) => ({ problem_id, status: 'solved_independent', source: 'cses_sync', logged_at: todayLocal() })),
        )
        if (ins.error) throw new Error(ins.error.message)
      }
    }
    await service.from('sync_runs').update({ fetched: tasks.length, inserted, updated, status: 'ok', finished_at: new Date().toISOString() }).eq('id', runId)
    await service.from('settings').update({ cses_user: user }).eq('id', 1)
    return { solved, total: tasks.length, inserted, updated, lastSyncedAt: new Date().toISOString() }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CSES sync failed'
    await service.from('sync_runs').update({ status: 'error', error: message.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', runId)
    throw new Error(message)
  }
}
