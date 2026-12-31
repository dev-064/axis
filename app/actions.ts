'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { METRICS, METRIC_KEYS, type MetricKey } from '@/lib/domain/metrics'
import { parseGoalInput } from '@/lib/domain/goals'
import { planNoteFor, planSlotsOf } from '@/lib/domain/plan'
import { isValidLocalDate, todayLocal, weekStartOf, addDays } from '@/lib/domain/dates'
import { parseAmount, parseLocalDate, rowHash } from '@/lib/domain/row-hash'
import { parseSkillRows, type ImportRow } from '@/lib/domain/skills'
import { probeLinks, type LinkStatus } from '@/lib/integrations/links'

type ActionCode = 'invalid' | 'conflict' | 'forbidden' | 'failed'

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; message: string; code?: ActionCode }

function bad(message: string, code: ActionCode = 'invalid'): ActionResult<never> {
  return { ok: false, message, code }
}

async function db() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  return supabase
}

function refresh(...paths: string[]) {
  for (const p of paths) revalidatePath(p)
}

export async function setHabitLog(input: { habitId: string; localDate: string; status: 'done' | 'missed' | 'skipped' | null }): Promise<ActionResult> {
  const parsed = z.object({
    habitId: z.string().uuid(),
    localDate: z.string().refine(isValidLocalDate),
    status: z.enum(['done', 'missed', 'skipped']).nullable(),
  }).safeParse(input)
  if (!parsed.success) return bad('That habit update was not valid.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  if (parsed.data.status === null) {
    const { error } = await supabase.from('habit_logs').delete().eq('habit_id', parsed.data.habitId).eq('local_date', parsed.data.localDate)
    if (error) return bad('Not saved — try again.', 'failed')
  } else {
    const { error } = await supabase.from('habit_logs').upsert({
      habit_id: parsed.data.habitId, local_date: parsed.data.localDate, status: parsed.data.status,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'habit_id,local_date' })
    if (error) return bad('Not saved — try again.', 'failed')
  }
  refresh('/', '/habits', `/habits/${parsed.data.habitId}`)
  return { ok: true }
}

export async function createHabit(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    name: z.string().trim().min(2).max(40),
    emoji: z.string().trim().max(16).optional().default(''),
    sort_order: z.coerce.number().int().min(0).max(999).optional().default(0),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return bad('Name must be 2–40 characters.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('habits').insert({
    name: parsed.data.name, emoji: parsed.data.emoji || null, sort_order: parsed.data.sort_order,
  })
  if (error) return bad('The habit could not be saved.', 'failed')
  refresh('/', '/habits')
  return { ok: true, message: 'Habit added.' }
}

export async function updateHabit(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(40),
    emoji: z.string().trim().max(16).optional().default(''),
    sort_order: z.coerce.number().int().min(0).max(999),
    state: z.enum(['active', 'paused', 'archived']),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return bad('Check the habit fields.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('habits').update({
    name: parsed.data.name, emoji: parsed.data.emoji || null, sort_order: parsed.data.sort_order, state: parsed.data.state,
  }).eq('id', parsed.data.id)
  if (error) return bad('The habit could not be saved.', 'failed')
  refresh('/', '/habits', `/habits/${parsed.data.id}`)
  return { ok: true, message: 'Habit saved.' }
}

export async function setHabitState(id: string, state: 'active' | 'paused' | 'archived'): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('habits').update({ state }).eq('id', id)
  if (error) return bad('The habit could not be updated.', 'failed')
  refresh('/', '/habits')
  return { ok: true }
}

function parseDuration(value: FormDataEntryValue | null): number | null {
  const s = String(value ?? '').trim()
  if (!s) return null
  if (/^\d+$/.test(s)) return Number(s)
  const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!m) return null
  const a = Number(m[1]); const b = Number(m[2]); const c = m[3] ? Number(m[3]) : null
  return c === null ? a * 60 + b : a * 3600 + b * 60 + c
}

export async function createRun(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    local_date: z.string().refine(isValidLocalDate),
    distance_km: z.coerce.number().positive().max(300),
    duration_s: z.coerce.number().int().positive().max(86_400),
    kind: z.enum(['easy', 'tempo', 'long', 'race', 'other']).optional().nullable(),
    note: z.string().max(500).optional().nullable(),
  })
  const parsed = schema.safeParse({
    local_date: formData.get('local_date'), distance_km: formData.get('distance_km'),
    duration_s: parseDuration(formData.get('duration')), kind: formData.get('kind') || null,
    note: formData.get('note') || null,
  })
  if (!parsed.success) return bad('Check the distance, duration and date.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('runs').insert({
    local_date: parsed.data.local_date,
    distance_km: parsed.data.distance_km,
    duration_s: parsed.data.duration_s,
    kind: parsed.data.kind || null,
    note: parsed.data.note || null,
  })
  if (error) return bad('The run could not be saved.', 'failed')
  refresh('/', '/fitness', '/fitness/runs')
  return { ok: true, message: 'Run logged.' }
}

export async function deleteRun(id: string): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('runs').delete().eq('id', id)
  if (error) return bad('The run could not be deleted.', 'failed')
  refresh('/', '/fitness', '/fitness/runs')
  return { ok: true }
}

export async function togglePlanSlot(input: { weekStart: string; dayOfWeek: number; slot: string; enabled: boolean }): Promise<ActionResult> {
  if (!isValidLocalDate(input.weekStart) || input.dayOfWeek < 1 || input.dayOfWeek > 7) return bad('That planner cell is not valid.')
  if (!['gym_upper','gym_lower','run_easy','run_tempo','run_long','rest'].includes(input.slot)) return bad('Unknown slot.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { data: beforeRows } = await supabase.from('plan_slots').select('slot,note').eq('week_start', input.weekStart).eq('day_of_week', input.dayOfWeek)
  const current = [...new Set((beforeRows ?? []).flatMap((r: { slot: string; note: string | null }) => planSlotsOf(r)))]
  let next = input.enabled
    ? input.slot === 'rest' ? ['rest'] : [...current.filter((s) => s !== 'rest' && s !== input.slot), input.slot]
    : current.filter((s) => s !== input.slot)
  if (next.includes('rest') && next.length > 1) next = ['rest']
  if (next.length > 1 && next.every((s) => s.startsWith('gym'))) next = next.slice(0, 1)
  await supabase.from('plan_slots').delete().eq('week_start', input.weekStart).eq('day_of_week', input.dayOfWeek)
  if (!next.length) {
    refresh('/', '/fitness', '/fitness/planner')
    return { ok: true }
  }
  const rows = next.map((slot) => ({ week_start: input.weekStart, day_of_week: input.dayOfWeek, slot, note: null, updated_at: new Date().toISOString() }))
  const insert = await supabase.from('plan_slots').insert(rows)
  if (insert.error) {
    // Until the multi-slot migration is applied the table has one row per day.
    // Keep every chosen slot in note so both sessions survive.
    const primary = next.includes('gym_upper') ? 'gym_upper' : next.includes('gym_lower') ? 'gym_lower' : next[0]!
    const fallback = await supabase.from('plan_slots').insert({
      week_start: input.weekStart, day_of_week: input.dayOfWeek, slot: primary,
      note: planNoteFor(next), updated_at: new Date().toISOString(),
    })
    if (fallback.error) return bad('The plan could not be saved.', 'failed')
  }
  refresh('/', '/fitness', '/fitness/planner')
  return { ok: true }
}

export async function upsertPlanSlot(input: { weekStart: string; dayOfWeek: number; slot: string | null }): Promise<ActionResult> {
  if (!isValidLocalDate(input.weekStart) || input.dayOfWeek < 1 || input.dayOfWeek > 7) return bad('That planner cell is not valid.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  if (input.slot === null) {
    await supabase.from('plan_slots').delete().eq('week_start', input.weekStart).eq('day_of_week', input.dayOfWeek)
  } else {
    if (!['gym_upper','gym_lower','run_easy','run_tempo','run_long','rest'].includes(input.slot)) return bad('Unknown slot.')
    const { error } = await supabase.from('plan_slots').upsert({
      week_start: input.weekStart, day_of_week: input.dayOfWeek, slot: input.slot, updated_at: new Date().toISOString(),
    }, { onConflict: 'week_start,day_of_week' })
    if (error) return bad('The plan could not be saved.', 'failed')
  }
  refresh('/', '/fitness', '/fitness/planner')
  return { ok: true }
}

export async function copyLastWeek(weekStart: string): Promise<ActionResult> {
  if (!isValidLocalDate(weekStart)) return bad('Invalid week.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.rpc('fn_copy_week', { p_week_start: weekStart, p_from: addDays(weekStart, -7) })
  if (error) return bad('Last week could not be copied.', 'failed')
  refresh('/', '/fitness', '/fitness/planner')
  return { ok: true }
}

export async function clearWeek(weekStart: string): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.rpc('fn_clear_week', { p_week_start: weekStart })
  if (error) return bad('The week could not be cleared.', 'failed')
  refresh('/', '/fitness', '/fitness/planner')
  return { ok: true }
}

export async function addBalanceSnapshot(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    account_id: z.string().uuid(), as_of_date: z.string().refine(isValidLocalDate),
    balance: z.coerce.number(), note: z.string().max(200).optional().nullable(),
    opening_balance: z.union([z.literal(''), z.coerce.number()]).optional(),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return bad('Check the balance and date.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const opening = parsed.data.opening_balance
  if (opening !== undefined && opening !== '') {
    const { error: openingError } = await supabase.from('finance_accounts')
      .update({ opening_balance: Number(opening) }).eq('id', parsed.data.account_id)
    if (openingError) return bad('The opening balance could not be saved.', 'failed')
  }
  const { error } = await supabase.from('finance_balance_snapshots').upsert({
    account_id: parsed.data.account_id, as_of_date: parsed.data.as_of_date,
    balance: parsed.data.balance, note: parsed.data.note || null,
  }, { onConflict: 'account_id,as_of_date' })
  if (error) return bad('The balance could not be saved.', 'failed')
  refresh('/', '/finance')
  return { ok: true, message: 'Balance updated.' }
}

export async function upsertHolding(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    id: z.string().uuid().optional().or(z.literal('')),
    account_id: z.string().uuid(),
    name: z.string().trim().min(1).max(80),
    asset_class: z.enum(['equity_mf', 'fixed_income', 'gold', 'liquid']),
    value: z.coerce.number().nonnegative(),
    units: z.coerce.number().nonnegative().optional().nullable(),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return bad('Check the holding fields.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const payload = {
    account_id: parsed.data.account_id, name: parsed.data.name, asset_class: parsed.data.asset_class,
    value: parsed.data.value, units: parsed.data.units ?? null, as_of_date: todayLocal(),
  }
  const res = parsed.data.id
    ? await supabase.from('finance_holdings').update(payload).eq('id', parsed.data.id)
    : await supabase.from('finance_holdings').insert(payload)
  if (res.error) return bad('The holding could not be saved.', 'failed')
  refresh('/', '/finance')
  return { ok: true, message: 'Holding saved.' }
}

export async function archiveHolding(id: string): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('finance_holdings').update({ archived: true }).eq('id', id)
  if (error) return bad('The holding could not be archived.', 'failed')
  refresh('/finance')
  return { ok: true }
}

export async function saveYearGoals(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const today = todayLocal()
  const { data: currentRows } = await supabase.from('current_targets').select('metric_key,target_value')
  const current = new Map<string, number | null>((currentRows ?? []).map((r: { metric_key: string; target_value: number | null }) => [r.metric_key, r.target_value]))
  const rows: { metric_key: string; target_value: number | null; effective_from: string }[] = []
  for (const key of METRIC_KEYS) {
    const raw = String(formData.get(`target_${key}`) ?? '')
    const parsed = parseGoalInput(METRICS[key].unit, raw)
    if (parsed === 'invalid') return bad(`${METRICS[key].label} is not a valid value.`)
    if (parsed === null && (current.get(key) ?? null) === null) continue
    if (parsed !== null && current.get(key) === parsed) continue
    rows.push({ metric_key: key, target_value: parsed, effective_from: today })
  }
  if (!rows.length) return { ok: true, message: 'No target changed.' }
  const { error } = await supabase.from('targets').upsert(rows, { onConflict: 'metric_key,effective_from' })
  if (error) return bad('The 2027 goals could not be saved.', 'failed')
  refresh('/', '/settings', '/goals', '/fitness', '/finance', '/cp', '/habits')
  return { ok: true, message: `${rows.length} ${rows.length === 1 ? 'target' : 'targets'} saved for 2027.` }
}

export async function setTarget(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    metric_key: z.string(),
    target_value: z.string().optional(),
    effective_from: z.string().refine(isValidLocalDate),
    note: z.string().max(200).optional(),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success || !(parsed.data.metric_key in METRICS)) return bad('Unknown metric.')
  const value = parsed.data.target_value?.trim() ? Number(parsed.data.target_value) : null
  if (value !== null && (!Number.isFinite(value) || value < 0)) return bad('Target must be zero or more.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('targets').upsert({
    metric_key: parsed.data.metric_key as MetricKey, target_value: value,
    effective_from: parsed.data.effective_from, note: parsed.data.note || null,
  }, { onConflict: 'metric_key,effective_from' })
  if (error) return bad('The target could not be saved.', 'failed')
  refresh('/', '/finance', '/fitness', '/cp', '/habits', '/settings')
  return { ok: true, message: value === null ? 'Target retired.' : 'Target saved.' }
}

export async function selectTask(taskId: string): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.rpc('fn_promote_task', { p_task_id: taskId })
  if (error) return bad(error.message.includes('unique') ? 'Another task is already active.' : 'The task could not be selected.', 'conflict')
  refresh('/', '/skills', '/skills/queue')
  return { ok: true, message: 'Tonight’s build selected.' }
}

export async function swapTask(): Promise<ActionResult<{ title?: string }>> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { data, error } = await supabase.rpc('fn_swap_task')
  if (error) return bad(error.message.includes('no swap candidate') ? 'No queued task under 60 minutes in this track.' : 'The swap failed.', 'conflict')
  refresh('/', '/skills', '/skills/queue')
  return { ok: true, data: { title: (data as { title?: string } | null)?.title }, message: 'Swapped.' }
}

export async function completeTask(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    id: z.string().uuid(),
    proof_url: z.string().trim().min(1).max(1000),
    learning_note: z.string().trim().min(120).max(5000),
    go_deeper_tag: z.string().trim().max(120).optional(),
  })
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return bad('Proof needs a link and a note of at least 120 characters.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('skill_tasks').update({
    status: 'completed', proof_url: parsed.data.proof_url, learning_note: parsed.data.learning_note,
    go_deeper_tag: parsed.data.go_deeper_tag || null, completed_at: new Date().toISOString(),
  }).eq('id', parsed.data.id)
  if (error) return bad(error.message.includes('proof_gate') ? 'The database rejected this: proof link and a 120-character note are required.' : 'The task could not be completed.', 'failed')
  refresh('/', '/skills', '/skills/archive')
  return { ok: true, message: 'Build shipped.' }
}

export async function skipTask(id: string): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('skill_tasks').update({ status: 'skipped' }).eq('id', id).eq('status', 'active')
  if (error) return bad('The task could not be skipped.', 'failed')
  refresh('/', '/skills', '/skills/queue')
  return { ok: true }
}

export async function importSkillTasks(domain: ImportRow['domain'], text: string, mode: 'preview' | 'commit' = 'commit'): Promise<ActionResult<{ inserted: number; duplicates: number; invalid: number; candidates: number; rows: { title: string; slug: string; reason?: string; reference_url?: string | null; reference_status?: LinkStatus }[] }>> {
  if (!['hld', 'linux', 'ai_agents'].includes(domain)) return bad('Unknown track.')
  let parsed
  try { parsed = parseSkillRows(text, domain) } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Could not read that JSON.' }
  }
  const valid = parsed.filter((p) => p.row).map((p) => p.row!)
  const seen = new Set<string>()
  const unique: ImportRow[] = []
  for (const row of valid) {
    if (seen.has(row.topic_slug)) continue
    seen.add(row.topic_slug)
    unique.push(row)
  }
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  let existingSlugs = new Set<string>()
  if (unique.length) {
    const { data } = await supabase.from('skill_tasks').select('topic_slug').in('topic_slug', unique.map((r) => r.topic_slug))
    existingSlugs = new Set((data ?? []).map((r: { topic_slug: string }) => r.topic_slug))
  }
  const fresh = unique.filter((r) => !existingSlugs.has(r.topic_slug))
  const invalid = parsed.length - valid.length
  const duplicates = valid.length - fresh.length
  const probed = mode === 'preview'
    ? await probeLinks(fresh.map((r) => r.reference_url ?? '').filter(Boolean))
    : new Map<string, LinkStatus>()
  const previewRows = parsed.map((p) => ({
    title: p.row?.title ?? '—',
    slug: p.slug,
    reason: p.reason ?? (p.row && existingSlugs.has(p.row.topic_slug) ? 'already in queue' : p.warning),
    reference_url: p.row?.reference_url ?? null,
    reference_status: p.row?.reference_url ? probed.get(p.row.reference_url) ?? 'unknown' : undefined,
  }))
  if (mode === 'preview') {
    return {
      ok: true,
      data: { inserted: 0, duplicates, invalid, candidates: fresh.length, rows: previewRows.slice(0, 100) },
      message: `${fresh.length} new · ${duplicates} duplicate · ${invalid} invalid`,
    }
  }
  let inserted = 0; let dbDuplicates = 0
  if (fresh.length) {
    const { data, error } = await supabase.rpc('fn_import_skill_tasks', { p_rows: fresh })
    if (error) return bad('The import failed. Nothing was added.', 'failed')
    const result = data as { inserted: number; duplicates: number }
    inserted = result.inserted; dbDuplicates = result.duplicates
  }
  refresh('/', '/skills', '/skills/queue')
  return {
    ok: true,
    data: { inserted, duplicates: duplicates + dbDuplicates, invalid, candidates: fresh.length, rows: previewRows.slice(0, 100) },
    message: `${inserted} new · ${duplicates + dbDuplicates} duplicate · ${invalid} invalid`,
  }
}

export async function getSectionProblems(section: string): Promise<ActionResult<{ id: string; title: string; url: string; status: string }[]>> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { data: problems, error } = await supabase.from('cses_problems').select('id,title,url').eq('section', section).order('sort_order')
  if (error) return bad('The section could not be loaded.', 'failed')
  const list = (problems ?? []) as { id: string; title: string; url: string }[]
  if (!list.length) return { ok: true, data: [] }
  const { data: attempts } = await supabase.from('cses_attempts').select('problem_id,status,logged_at,created_at').in('problem_id', list.map((p) => p.id)).order('created_at', { ascending: false })
  const latest = new Map<string, string>()
  for (const a of (attempts ?? []) as { problem_id: string; status: string }[]) if (!latest.has(a.problem_id)) latest.set(a.problem_id, a.status)
  return { ok: true, data: list.map((p) => ({ ...p, status: latest.get(p.id) ?? 'unsolved' })) }
}

export async function setProblemAttempt(problemId: string, status: 'solved_independent' | 'needed_hint' | 'editorial_upsolve' | 'unsolved', note?: string): Promise<ActionResult> {
  if (!['solved_independent', 'needed_hint', 'editorial_upsolve', 'unsolved'].includes(status)) return bad('Unknown outcome.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('cses_attempts').insert({ problem_id: problemId, status, note: note || null, logged_at: todayLocal() })
  if (error) return bad('The outcome could not be saved.', 'failed')
  refresh('/cp', '/')
  return { ok: true, message: 'Outcome saved.' }
}

export async function createContest(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const schema = z.object({
    local_date: z.string().refine(isValidLocalDate),
    contest_name: z.string().trim().min(1).max(120),
    solved_in_contest: z.coerce.number().int().min(0).max(50),
    upsolved: z.coerce.number().int().min(0).max(50),
    primary_bottleneck: z.string().max(500).optional().nullable(),
    bottleneck_tag: z.string().max(60).optional().nullable(),
    rating_delta: z.coerce.number().int().optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
  })
  const parsed = schema.safeParse({
    ...Object.fromEntries(formData),
    rating_delta: formData.get('rating_delta') === '' ? null : formData.get('rating_delta'),
  })
  if (!parsed.success) return bad('Check the contest fields.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const { error } = await supabase.from('contest_log').insert(parsed.data)
  if (error) return bad('The contest could not be saved.', 'failed')
  refresh('/cp')
  return { ok: true, message: 'Contest logged.' }
}

export async function updateSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const theme = String(formData.get('theme') ?? 'system')
  const timezone = String(formData.get('timezone') ?? 'Asia/Kolkata')
  if (!['system', 'dark', 'light'].includes(theme)) return bad('Unknown theme.')
  const { error } = await supabase.from('settings').update({ theme, timezone, updated_at: new Date().toISOString() }).eq('id', 1)
  if (error) return bad('Settings could not be saved.', 'failed')
  refresh('/settings', '/')
  return { ok: true, message: 'Settings saved.' }
}

export type FinanceImportRow = { date: string; amount: string | number; description?: string; category?: string }
export async function previewFinanceImport(accountId: string, rows: FinanceImportRow[]): Promise<ActionResult<{ counts: { new: number; duplicate: number; invalid: number }; rows: { date: string; amount: number | null; description: string; category: string; status: string; reason?: string }[] }>> {
  if (!z.string().uuid().safeParse(accountId).success) return bad('Choose a ledger.')
  if (!Array.isArray(rows) || rows.length > 5000) return bad('Import at most 5,000 rows.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const existingRes = await supabase.from('finance_transactions').select('row_hash').eq('account_id', accountId)
  const existing = new Set((existingRes.data ?? []).map((r: { row_hash: string }) => r.row_hash))
  const occurrences = new Map<string, number>()
  const classified: { date: string; amount: number | null; description: string; category: string; status: string; reason?: string }[] = []
  let dupes = 0; let invalid = 0
  for (const raw of rows) {
    const date = parseLocalDate(raw.date)
    const amount = parseAmount(raw.amount)
    if (!date || amount === null) {
      invalid += 1
      classified.push({ date: raw.date, amount, description: String(raw.description ?? ''), category: String(raw.category ?? ''), status: 'Invalid', reason: !date ? 'date is not readable' : 'amount is not a number' })
      continue
    }
    const key = `${date}|${amount}|${String(raw.description ?? '')}`
    const occurrence = occurrences.get(key) ?? 0
    occurrences.set(key, occurrence + 1)
    const hash = rowHash(date, amount, accountId, String(raw.description ?? ''), occurrence)
    const status = existing.has(hash) ? 'Duplicate' : 'New'
    if (status === 'Duplicate') dupes += 1
    classified.push({ date, amount, description: String(raw.description ?? ''), category: String(raw.category ?? ''), status, row_hash: hash } as never)
  }
  return { ok: true, data: { counts: { new: classified.filter((r) => r.status === 'New').length, duplicate: dupes, invalid }, rows: classified.slice(0, 50) } }
}

export async function commitFinanceImport(accountId: string, profile: string, filename: string, mapping: Record<string, string>, rows: FinanceImportRow[]): Promise<ActionResult<{ inserted: number; duplicates: number }>> {
  if (!z.string().uuid().safeParse(accountId).success) return bad('Choose a ledger.')
  if (!Array.isArray(rows) || rows.length > 5000) return bad('Import at most 5,000 rows.')
  const supabase = await db()
  if (!supabase) return bad('Your session expired.', 'forbidden')
  const existingRes = await supabase.from('finance_transactions').select('row_hash').eq('account_id', accountId)
  const existing = new Set((existingRes.data ?? []).map((r: { row_hash: string }) => r.row_hash))
  const occurrences = new Map<string, number>()
  const insert: { account_id: string; local_date: string; amount: number; category: string | null; description: string | null; row_hash: string }[] = []
  for (const raw of rows) {
    const date = parseLocalDate(raw.date); const amount = parseAmount(raw.amount)
    if (!date || amount === null) continue
    const key = `${date}|${amount}|${String(raw.description ?? '')}`
    const occurrence = occurrences.get(key) ?? 0
    occurrences.set(key, occurrence + 1)
    const hash = rowHash(date, amount, accountId, String(raw.description ?? ''), occurrence)
    if (existing.has(hash)) continue
    insert.push({ account_id: accountId, local_date: date, amount, category: raw.category || null, description: raw.description || null, row_hash: hash })
  }
  if (!insert.length) return { ok: true, data: { inserted: 0, duplicates: rows.length }, message: '0 new — this file was already imported.' }
  const { data, error } = await supabase.rpc('fn_commit_finance_import', {
    payload: { account_id: accountId, profile, filename, mapping, rows: insert },
  })
  if (error) return bad('The import failed and rolled back. Nothing changed.', 'failed')
  const result = data as { inserted: number; duplicates: number }
  refresh('/', '/finance')
  return { ok: true, data: { inserted: result.inserted, duplicates: result.duplicates }, message: `${result.inserted} new · ${result.duplicates} duplicate` }
}
