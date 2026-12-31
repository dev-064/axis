import { createClient } from '@/lib/supabase/server'
import { addDays, dayOfWeek, monthEndOf, monthStartOf, todayLocal, weekEndOf, weekStartOf } from '@/lib/domain/dates'
import { computePace } from '@/lib/domain/pace'
import { METRICS } from '@/lib/domain/metrics'
import { bestEstimates } from '@/lib/domain/e1rm'
import type { HomeHabit, HomePulse, HomeTask, TargetMap, TrainingDay } from '@/lib/types'
import { planSlotsOf } from '@/lib/domain/plan'

function rows<T>(res: { data: unknown; error: unknown }): T[] {
  if (res.error || !res.data) return []
  return res.data as T[]
}

function row<T>(res: { data: unknown; error: unknown }): T | null {
  if (res.error || !res.data) return null
  return res.data as T
}

export async function getTraining(localDate: string): Promise<TrainingDay> {
  const supabase = await createClient()
  const week = weekStartOf(localDate)
  const dow = dayOfWeek(localDate)
  const [slotRes, gymRes, runRes] = await Promise.all([
    supabase.from('plan_slots').select('slot,note').eq('week_start', week).eq('day_of_week', dow),
    supabase.from('gym_workouts').select('title').eq('local_date', localDate).limit(1),
    supabase.from('runs').select('distance_km,duration_s').eq('local_date', localDate).limit(1),
  ])
  const slots = [...new Set(rows<{ slot: string; note: string | null }>(slotRes).flatMap((r) => planSlotsOf(r)))] as TrainingDay['slots']
  const gym = rows<{ title: string | null }>(gymRes)[0]
  const run = rows<{ distance_km: number; duration_s: number }>(runRes)[0]
  const actualParts = [gym ? (gym.title ?? 'Gym session') : null, run ? `${run.distance_km} km run` : null].filter(Boolean) as string[]
  const actual = actualParts.length ? actualParts.join(' + ') : null
  if (!slots.length) return { slots: [], status: actual ? 'unplanned' : 'not_planned', actual }
  if (slots.every((s) => s === 'rest')) return { slots, status: actual ? 'unplanned' : 'rest', actual }
  const gymPlan = slots.some((s) => s.startsWith('gym'))
  const runPlan = slots.some((s) => s.startsWith('run'))
  const plannedCount = Number(gymPlan) + Number(runPlan)
  const matchedCount = Number(gymPlan && Boolean(gym)) + Number(runPlan && Boolean(run))
  if (matchedCount === plannedCount) return { slots, status: 'match', actual }
  if (matchedCount > 0) return { slots, status: 'partial', actual }
  if (actual) return { slots, status: 'unplanned', actual }
  return { slots, status: 'planned', actual: null }
}

export async function getHomeTask(): Promise<{ active: HomeTask | null; queued: number; next: HomeTask | null }> {
  const supabase = await createClient()
  const [activeRes, queuedRes, nextRes] = await Promise.all([
    supabase.from('skill_tasks').select('*').eq('status', 'active').maybeSingle(),
    supabase.from('skill_tasks').select('id', { count: 'exact', head: true }).eq('status', 'queued'),
    supabase.from('skill_tasks').select('*').eq('status', 'queued').order('created_at', { ascending: true }).limit(1).maybeSingle(),
  ])
  return {
    active: row<HomeTask>(activeRes),
    queued: queuedRes.count ?? 0,
    next: row<HomeTask>(nextRes),
  }
}

export async function getHomeHabits(localDate: string): Promise<HomeHabit[]> {
  const supabase = await createClient()
  const [habitsRes, logsRes, streaksRes] = await Promise.all([
    supabase.from('habits').select('id,name,emoji,sort_order').eq('state', 'active').order('sort_order').order('created_at'),
    supabase.from('habit_logs').select('habit_id,status').eq('local_date', localDate),
    supabase.rpc('fn_habit_streaks_all', { p_as_of: localDate }),
  ])
  const logs = new Map(rows<{ habit_id: string; status: HomeHabit['status'] }>(logsRes).map((l) => [l.habit_id, l.status]))
  const streaks = new Map(rows<{ habit_id: string; current_streak: number }>(streaksRes).map((s) => [s.habit_id, s.current_streak]))
  return rows<{ id: string; name: string; emoji: string | null }>(habitsRes).map((h) => ({
    id: h.id, name: h.name, emoji: h.emoji,
    status: logs.get(h.id) ?? null,
    current_streak: streaks.get(h.id) ?? 0,
  }))
}

export async function getTargets(): Promise<TargetMap> {
  const supabase = await createClient()
  const res = await supabase.from('current_targets').select('metric_key,target_value')
  const map: TargetMap = {}
  for (const r of rows<{ metric_key: string; target_value: number | null }>(res)) map[r.metric_key] = r.target_value
  return map
}

export async function getPulse(localDate: string): Promise<HomePulse> {
  const supabase = await createClient()
  const weekStart = weekStartOf(localDate)
  const weekEnd = weekEndOf(localDate)
  const monthStart = monthStartOf(localDate)
  const monthEnd = monthEndOf(localDate)
  const targets = await getTargets()

  const [setsRes, runsRes, spendsRes, txRes, problemsRes, attemptsRes] = await Promise.all([
    supabase.from('gym_sets').select('e1rm, exercises!inner(lift_key), gym_workouts!inner(local_date)').not('e1rm', 'is', null).limit(5000),
    supabase.from('runs').select('distance_km,duration_s,local_date').order('local_date', { ascending: false }).limit(2000),
    supabase.from('finance_accounts').select('id').eq('kind', 'spends').limit(1).maybeSingle(),
    supabase.from('finance_transactions').select('amount').gte('local_date', monthStart).lte('local_date', monthEnd),
    supabase.from('cses_problems').select('id,section'),
    supabase.from('cses_attempts').select('problem_id,status,logged_at,created_at').order('created_at', { ascending: false }),
  ])

  const best = { squat: null as number | null, bench: null as number | null, deadlift: null as number | null }
  for (const s of rows<{ e1rm: number | null; exercises: { lift_key: string | null } | { lift_key: string | null }[] | null }>(setsRes)) {
    const ex = Array.isArray(s.exercises) ? s.exercises[0] : s.exercises
    const key = ex?.lift_key
    if (key && key in best && s.e1rm !== null) best[key as keyof typeof best] = Math.max(best[key as keyof typeof best] ?? 0, Number(s.e1rm))
  }

  const runs = rows<{ distance_km: number; duration_s: number; local_date: string }>(runsRes)
  const weekRuns = runs.filter((r) => r.local_date >= weekStart && r.local_date <= weekEnd)
  const weekKm = weekRuns.reduce((sum, r) => sum + Number(r.distance_km), 0)
  const tenK = bestEstimates(runs, 10)
  const half = bestEstimates(runs, 21.0975)

  const spendsId = (row<{ id: string }>(spendsRes))?.id
  const monthSpend = spendsId
    ? rows<{ amount: number }>(txRes).filter((t) => Number(t.amount) < 0).reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0)
    : 0

  const problems = rows<{ id: string; section: string }>(problemsRes)
  const latest = new Map<string, string>()
  for (const a of rows<{ problem_id: string; status: string }>(attemptsRes)) if (!latest.has(a.problem_id)) latest.set(a.problem_id, a.status)
  const solvedSet = new Set([...latest].filter(([, s]) => ['solved_independent', 'needed_hint', 'editorial_upsolve'].includes(s)).map(([id]) => id))
  const sectionTotals = new Map<string, { total: number; solved: number }>()
  for (const p of problems) {
    const v = sectionTotals.get(p.section) ?? { total: 0, solved: 0 }
    v.total += 1
    if (solvedSet.has(p.id)) v.solved += 1
    sectionTotals.set(p.section, v)
  }
  const sectionsComplete = [...sectionTotals.values()].filter((s) => s.total > 0 && s.solved === s.total).length

  const elapsedPct = Math.min(100, (new Date(`${localDate}T12:00:00Z`).getUTCDate() / new Date(`${monthEnd}T12:00:00Z`).getUTCDate()) * 100)
  const mk = (key: keyof typeof METRICS, value: number | null, periodStart: string, periodEnd: string, sub?: string): HomePulse['metrics'][number] => {
    const def = METRICS[key]
    const p = computePace({ mode: def.mode, value, target: targets[key] ?? null, periodStart, periodEnd, now: localDate, unit: def.unit })
    return { key, label: def.label, value, target: targets[key] ?? null, unit: def.unit, mode: def.mode, precision: def.precision, ...p, sub }
  }

  return {
    sbd: { ...best, targets },
    running: { weekKm, tenK, half },
    spend: { month: monthSpend, target: targets.monthly_spend_inr ?? null, elapsedPct },
    cses: {
      solved: solvedSet.size, total: problems.length, sections: sectionsComplete,
      targetSolved: targets.cses_solved_total ?? null, targetSections: targets.cses_sections_complete ?? null,
    },
    metrics: [
      mk('weekly_run_km', weekKm, weekStart, weekEnd),
      mk('monthly_spend_inr', monthSpend, monthStart, monthEnd),
      mk('cses_solved_total', solvedSet.size, monthStart, monthEnd),
    ],
  }
}

export type FinanceData = Awaited<ReturnType<typeof getFinance>>
export async function getFinance(localDate: string) {
  const supabase = await createClient()
  const monthStart = monthStartOf(localDate)
  const monthEnd = monthEndOf(localDate)
  const [accountsRes, snapsRes, txRes, holdingsRes] = await Promise.all([
    supabase.from('finance_accounts').select('*').eq('archived', false).order('created_at'),
    supabase.from('finance_balance_snapshots').select('*').order('as_of_date', { ascending: false }),
    supabase.from('finance_transactions').select('account_id,amount,category,local_date,description'),
    supabase.from('finance_holdings').select('*').eq('archived', false).order('value', { ascending: false }),
  ])
  const accounts = rows<{ id: string; name: string; kind: string; opening_balance: number }>(accountsRes)
  const snaps = rows<{ account_id: string; as_of_date: string; balance: number }>(snapsRes)
  const txs = rows<{ account_id: string; amount: number; category: string | null; local_date: string; description: string | null }>(txRes)
  const holdings = rows<{ id: string; account_id: string; name: string; asset_class: string; value: number; units: number | null; as_of_date: string }>(holdingsRes)
  return accounts.map((a) => {
    const accountSnaps = snaps.filter((s) => s.account_id === a.id)
    const latest = accountSnaps[0]
    const prev = accountSnaps.find((s) => s.as_of_date < (latest?.as_of_date ?? ''))
    const accountTx = txs.filter((t) => t.account_id === a.id)
    const txSum = accountTx.reduce((sum, t) => sum + Number(t.amount), 0)
    const monthTx = accountTx.filter((t) => t.local_date >= monthStart && t.local_date <= monthEnd)
    const expected = Number(a.opening_balance) + txSum
    return {
      ...a,
      balance: latest ? Number(latest.balance) : null,
      asOf: latest?.as_of_date ?? null,
      delta: latest && prev ? Number(latest.balance) - Number(prev.balance) : null,
      // Drift only means something when transactions exist to compare against.
      drift: latest && accountTx.length > 0 && Math.abs(expected - Number(latest.balance)) > 1 ? expected - Number(latest.balance) : 0,
      txSum,
      txCount: accountTx.length,
      monthSum: monthTx.reduce((sum, t) => sum + Number(t.amount), 0),
      holdings: holdings.filter((h) => h.account_id === a.id),
    }
  })
}


export async function getFitness(localDate: string) {
  const supabase = await createClient()
  const weekStart = weekStartOf(localDate)
  const weekEnd = weekEndOf(localDate)
  const [setsRes, runsRes, planRes, workoutsRes] = await Promise.all([
    supabase.from('gym_sets').select('e1rm,reps,weight,is_completed,exercises!inner(lift_key),gym_workouts!inner(local_date)').not('e1rm', 'is', null).limit(5000),
    supabase.from('runs').select('*').gte('local_date', addDays(localDate, -56)).order('local_date', { ascending: false }),
    supabase.from('plan_slots').select('*').eq('week_start', weekStart).order('day_of_week'),
    supabase.from('gym_workouts').select('local_date,title').gte('local_date', weekStart).lte('local_date', weekEnd),
  ])
  const sets = rows<{ e1rm: number | null; exercises: { lift_key: string | null } | { lift_key: string | null }[] | null; gym_workouts: { local_date: string } | { local_date: string }[] | null }>(setsRes)
  const best = new Map<string, number>()
  const weekly = new Map<string, Map<string, number>>()
  for (const s of sets) {
    const ex = Array.isArray(s.exercises) ? s.exercises[0] : s.exercises
    const w = Array.isArray(s.gym_workouts) ? s.gym_workouts[0] : s.gym_workouts
    const key = ex?.lift_key
    if (!key || s.e1rm === null || !w) continue
    const value = Number(s.e1rm)
    best.set(key, Math.max(best.get(key) ?? 0, value))
    const weekKey = weekStartOf(w.local_date)
    const bucket = weekly.get(key) ?? new Map<string, number>()
    bucket.set(weekKey, Math.max(bucket.get(weekKey) ?? 0, value))
    weekly.set(key, bucket)
  }
  const runs = rows<{ id: string; local_date: string; distance_km: number; duration_s: number; avg_pace_s_per_km: number | null; kind: string | null; note: string | null }>(runsRes)
  const weekRuns = runs.filter((r) => r.local_date >= weekStart && r.local_date <= weekEnd)
  const workouts = rows<{ local_date: string; title: string | null }>(workoutsRes)
  return {
    best,
    weekly,
    runs,
    weekKm: weekRuns.reduce((sum, r) => sum + Number(r.distance_km), 0),
    tenK: bestEstimates(runs, 10),
    half: bestEstimates(runs, 21.0975),
    sessions: new Set(workouts.map((w) => w.local_date)).size,
    workouts,
    plan: rows<{ week_start: string; day_of_week: number; slot: string; note: string | null }>(planRes).flatMap((p) => planSlotsOf(p).map((slot) => ({ ...p, slot }))),
  }
}

export function streakFromLogs(logs: { local_date: string; status: string }[], asOf: string) {
  const map = new Map(logs.map((l) => [l.local_date, l.status]))
  let cur = 0
  let d = asOf
  if (!map.get(d)) d = addDays(d, -1)
  while (true) {
    const s = map.get(d)
    if (!s || s === 'missed') break
    if (s === 'done') cur += 1
    d = addDays(d, -1)
  }
  let longest = 0
  let run = 0
  const sorted = [...logs].sort((a, b) => a.local_date.localeCompare(b.local_date))
  if (sorted.length) {
    let day = sorted[0]!.local_date
    const last = sorted[sorted.length - 1]!.local_date
    while (day <= last) {
      const s = map.get(day)
      if (s === 'done') { run += 1; longest = Math.max(longest, run) }
      else if (s !== 'skipped') run = 0
      day = addDays(day, 1)
    }
  }
  return { current_streak: cur, longest_streak: Math.max(longest, cur), done: logs.filter((l) => l.status === 'done').length }
}

export async function getHabitsPage(localDate: string) {
  const supabase = await createClient()
  const [habitsRes, logsRes] = await Promise.all([
    supabase.from('habits').select('*').order('state').order('sort_order').order('created_at'),
    supabase.from('habit_logs').select('habit_id,local_date,status').gte('local_date', addDays(localDate, -364)),
  ])
  const habits = rows<{ id: string; name: string; emoji: string | null; state: string; sort_order: number; created_at: string }>(habitsRes)
  const logs = rows<{ habit_id: string; local_date: string; status: string }>(logsRes)
  return habits.map((h) => ({ ...h, logs: logs.filter((l) => l.habit_id === h.id), ...streakFromLogs(logs.filter((l) => l.habit_id === h.id), localDate) }))
}

export async function getHabitDetail(id: string, localDate: string) {
  const all = await getHabitsPage(localDate)
  return all.find((h) => h.id === id) ?? null
}

export async function getCP() {
  const supabase = await createClient()
  const [problemsRes, attemptsRes, contestsRes, syncRes] = await Promise.all([
    supabase.from('cses_problems').select('*').order('sort_order'),
    supabase.from('cses_attempts').select('*').order('created_at', { ascending: false }),
    supabase.from('contest_log').select('*').order('local_date', { ascending: false }).limit(100),
    supabase.from('sync_runs').select('finished_at,status,error').eq('source', 'cses').order('started_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const problems = rows<{ id: string; section: string; title: string; url: string; sort_order: number }>(problemsRes)
  const attempts = rows<{ id: string; problem_id: string; status: string; logged_at: string; note: string | null; source: string }>(attemptsRes)
  const latest = new Map<string, (typeof attempts)[number]>()
  for (const a of attempts) if (!latest.has(a.problem_id)) latest.set(a.problem_id, a)
  const sections = new Map<string, { total: number; solved: number; problems: typeof problems }>()
  for (const p of problems) {
    const s = sections.get(p.section) ?? { total: 0, solved: 0, problems: [] }
    s.total += 1
    if (latest.get(p.id)?.status && latest.get(p.id)!.status !== 'unsolved') s.solved += 1
    s.problems.push(p)
    sections.set(p.section, s)
  }
  const solved = [...latest.values()].filter((a) => a.status !== 'unsolved').length
  const core = ['Introductory Problems', 'Sorting and Searching', 'Dynamic Programming', 'Graph Algorithms', 'Range Queries', 'Tree Algorithms']
  const coreComplete = core.filter((name) => {
    const s = sections.get(name)
    return s && s.total > 0 && s.solved === s.total
  }).length
  return {
    problems, attempts, latest, sections: [...sections.entries()].map(([name, v]) => ({ name, ...v })),
    solved, total: problems.length, coreComplete,
    contests: rows<{ id: string; local_date: string; contest_name: string; solved_in_contest: number; upsolved: number; primary_bottleneck: string | null; bottleneck_tag: string | null; rating_delta: number | null; notes: string | null }>(contestsRes),
    lastSync: row<{ finished_at: string | null; status: string; error: string | null }>(syncRes),
  }
}

export async function getSkills() {
  const supabase = await createClient()
  const res = await supabase.from('skill_tasks').select('*').order('created_at', { ascending: false })
  const tasks = rows<{ id: string; topic_slug: string; domain: string; tier: number; estimated_minutes: number; title: string; implementation_goal: string; reference_url: string | null; status: string; proof_url: string | null; learning_note: string | null; go_deeper_tag: string | null; swap_count: number; completed_at: string | null }>(res)
  return {
    tasks,
    active: tasks.find((t) => t.status === 'active') ?? null,
    queued: tasks.filter((t) => t.status === 'queued'),
    completed: tasks.filter((t) => t.status === 'completed'),
    counts: {
      hld: tasks.filter((t) => t.domain === 'hld' && t.status === 'queued').length,
      linux: tasks.filter((t) => t.domain === 'linux' && t.status === 'queued').length,
      ai_agents: tasks.filter((t) => t.domain === 'ai_agents' && t.status === 'queued').length,
    },
  }
}

export async function getArchive(q = '', domain = '', tier = '') {
  const supabase = await createClient()
  const res = await supabase.from('skill_tasks').select('*').eq('status', 'completed').order('completed_at', { ascending: false })
  let tasks = rows<{ id: string; title: string; implementation_goal: string; learning_note: string | null; proof_url: string | null; go_deeper_tag: string | null; domain: string; tier: number; completed_at: string | null }>(res)
  if (domain) tasks = tasks.filter((t) => t.domain === domain)
  if (tier) tasks = tasks.filter((t) => String(t.tier) === tier)
  if (q.trim()) {
    const needle = q.trim().toLowerCase()
    tasks = tasks.filter((t) => [t.title, t.implementation_goal, t.learning_note ?? '', t.go_deeper_tag ?? ''].some((v) => v.toLowerCase().includes(needle)))
  }
  return tasks
}

export async function getSettingsData() {
  const supabase = await createClient()
  const [targetsRes, syncRes, settingsRes] = await Promise.all([
    supabase.from('targets').select('*').order('metric_key').order('effective_from', { ascending: false }),
    supabase.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(20),
    supabase.from('settings').select('*').limit(1).maybeSingle(),
  ])
  return {
    targets: rows<{ id: string; metric_key: string; target_value: number | null; effective_from: string; note: string | null; created_at: string }>(targetsRes),
    syncs: rows<{ id: string; source: string; trigger: string; status: string; fetched: number; inserted: number; updated: number; error: string | null; started_at: string; finished_at: string | null }>(syncRes),
    settings: row<{ timezone: string; lyfta_key_last4: string | null; cses_user: string | null; theme: string }>(settingsRes),
  }
}

export async function getExportData() {
  const supabase = await createClient()
  const tables = ['settings','targets','sync_runs','finance_accounts','finance_balance_snapshots','finance_holdings','finance_import_batches','finance_transactions','exercises','gym_workouts','gym_sets','runs','plan_slots','habits','habit_logs','cses_problems','cses_attempts','contest_log','skill_tasks']
  const out: Record<string, unknown> = { exported_at: new Date().toISOString() }
  for (const table of tables) {
    const res = await supabase.from(table).select('*')
    out[table] = res.data ?? []
  }
  return out
}


export async function getLastSync(source: string) {
  const supabase = await createClient()
  const res = await supabase.from('sync_runs').select('finished_at,status,error,started_at').eq('source', source).order('started_at', { ascending: false }).limit(1).maybeSingle()
  return row<{ finished_at: string | null; status: string; error: string | null; started_at: string }>(res)
}


export async function getFinanceCategories(localDate: string) {
  const supabase = await createClient()
  const start = monthStartOf(localDate)
  const end = monthEndOf(localDate)
  const res = await supabase.from('finance_transactions').select('category,amount').gte('local_date', start).lte('local_date', end).lt('amount', 0)
  const map = new Map<string, number>()
  for (const r of rows<{ category: string | null; amount: number }>(res)) {
    const key = r.category?.trim() || 'Uncategorised'
    map.set(key, (map.get(key) ?? 0) + Math.abs(Number(r.amount)))
  }
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export async function getAccounts() {
  const supabase = await createClient()
  const res = await supabase.from('finance_accounts').select('id,name,kind').eq('archived', false).order('created_at')
  return rows<{ id: string; name: string; kind: string }>(res)
}


export type GoalMetric = {
  key: string
  label: string
  group: string
  tone: string
  current: number | null
  target: number | null
  unit: 'kg' | 'km' | 'seconds' | 'count' | 'inr' | 'pct'
  mode: 'floor' | 'ceiling' | 'threshold'
  precision: number
  pct: number
  over: boolean
  remaining: number | null
  href: string
}

export async function getGoalBoard() {
  const today = todayLocal()
  const [pulse, finance, cp, skills, habits, fitness, targets] = await Promise.all([
    getPulse(today), getFinance(today), getCP(), getSkills(), getHabitsPage(today), getFitness(today), getTargets(),
  ])
  const investments = finance.filter((a) => a.kind === 'investments').flatMap((a) => a.holdings)
  const liquid = finance.flatMap((a) => a.holdings).filter((h) => h.asset_class === 'liquid')
  const trip = finance.find((a) => a.kind === 'trip')
  const adherenceLogs = habits.flatMap((h) => h.logs).filter((l) => l.local_date >= addDays(today, -30))
  const adherenceDen = adherenceLogs.filter((l) => l.status !== 'skipped').length
  const adherence = adherenceDen ? (adherenceLogs.filter((l) => l.status === 'done').length / adherenceDen) * 100 : 0

  const rows: Omit<GoalMetric, 'pct' | 'over' | 'remaining'>[] = [
    { key: 'squat_e1rm_kg', label: 'Squat e1RM', group: 'Strength', tone: 'amber', current: pulse.sbd.squat, target: targets.squat_e1rm_kg ?? null, unit: 'kg', mode: 'floor', precision: 1, href: '/settings#squat_e1rm_kg' },
    { key: 'bench_e1rm_kg', label: 'Bench e1RM', group: 'Strength', tone: 'coral', current: pulse.sbd.bench, target: targets.bench_e1rm_kg ?? null, unit: 'kg', mode: 'floor', precision: 1, href: '/settings#bench_e1rm_kg' },
    { key: 'deadlift_e1rm_kg', label: 'Deadlift e1RM', group: 'Strength', tone: 'teal', current: pulse.sbd.deadlift, target: targets.deadlift_e1rm_kg ?? null, unit: 'kg', mode: 'floor', precision: 1, href: '/settings#deadlift_e1rm_kg' },
    { key: 'weekly_run_km', label: 'Weekly mileage', group: 'Running', tone: 'blue', current: pulse.running.weekKm, target: targets.weekly_run_km ?? null, unit: 'km', mode: 'floor', precision: 1, href: '/settings#weekly_run_km' },
    { key: 'run_10k_seconds', label: '10K time', group: 'Running', tone: 'lime', current: pulse.running.tenK, target: targets.run_10k_seconds ?? null, unit: 'seconds', mode: 'threshold', precision: 0, href: '/settings#run_10k_seconds' },
    { key: 'run_hm_seconds', label: 'Half marathon', group: 'Running', tone: 'rose', current: pulse.running.half, target: targets.run_hm_seconds ?? null, unit: 'seconds', mode: 'threshold', precision: 0, href: '/settings#run_hm_seconds' },
    { key: 'gym_sessions_per_week', label: 'Gym sessions / week', group: 'Running', tone: 'teal', current: fitness.sessions, target: targets.gym_sessions_per_week ?? null, unit: 'count', mode: 'floor', precision: 0, href: '/settings#gym_sessions_per_week' },
    { key: 'monthly_spend_inr', label: 'Monthly spend', group: 'Money', tone: 'coral', current: pulse.spend.month, target: targets.monthly_spend_inr ?? null, unit: 'inr', mode: 'ceiling', precision: 0, href: '/settings#monthly_spend_inr' },
    { key: 'trip_fund_inr', label: 'Trip fund', group: 'Money', tone: 'amber', current: trip?.balance ?? null, target: targets.trip_fund_inr ?? null, unit: 'inr', mode: 'floor', precision: 0, href: '/settings#trip_fund_inr' },
    { key: 'investments_inr', label: 'Investments / savings', group: 'Money', tone: 'blue', current: investments.reduce((n, h) => n + Number(h.value), 0), target: targets.investments_inr ?? null, unit: 'inr', mode: 'floor', precision: 0, href: '/settings#investments_inr' },
    { key: 'liquid_cash_inr', label: 'Liquid cash', group: 'Money', tone: 'teal', current: liquid.reduce((n, h) => n + Number(h.value), 0), target: targets.liquid_cash_inr ?? null, unit: 'inr', mode: 'floor', precision: 0, href: '/settings#liquid_cash_inr' },
    { key: 'cses_solved_total', label: 'CSES problems', group: 'Code', tone: 'lime', current: cp.solved, target: targets.cses_solved_total ?? null, unit: 'count', mode: 'floor', precision: 0, href: '/settings#cses_solved_total' },
    { key: 'cses_sections_complete', label: 'CSES sections', group: 'Code', tone: 'teal', current: cp.coreComplete, target: targets.cses_sections_complete ?? null, unit: 'count', mode: 'floor', precision: 0, href: '/settings#cses_sections_complete' },
    { key: 'skills_tasks_completed', label: 'Builds shipped', group: 'Craft', tone: 'amber', current: skills.completed.length, target: targets.skills_tasks_completed ?? null, unit: 'count', mode: 'floor', precision: 0, href: '/settings#skills_tasks_completed' },
    { key: 'habit_adherence_pct', label: 'Habit adherence', group: 'Habits', tone: 'coral', current: adherence, target: targets.habit_adherence_pct ?? null, unit: 'pct', mode: 'floor', precision: 0, href: '/settings#habit_adherence_pct' },
  ]

  const metrics: GoalMetric[] = rows.map((m) => {
    const pct = m.target === null || m.current === null || m.target <= 0
      ? 0
      : m.mode === 'threshold' ? (m.current > 0 ? (m.target / m.current) * 100 : 0) : (m.current / m.target) * 100
    const over = m.mode === 'ceiling' && m.current !== null && m.target !== null && m.current > m.target
    const remaining = m.current === null || m.target === null ? null : m.mode === 'threshold' ? m.current - m.target : m.target - m.current
    return { ...m, pct: Math.max(0, pct), over, remaining }
  })
  const setMetrics = metrics.filter((m) => m.target !== null)
  const score = setMetrics.length ? Math.round(setMetrics.reduce((n, m) => n + Math.min(100, m.pct), 0) / setMetrics.length) : 0
  const next = [...setMetrics].sort((a, b) => a.pct - b.pct)[0] ?? null
  return { metrics, score, setCount: setMetrics.length, total: metrics.length, nextKey: next?.key ?? null, groups: [...new Set(metrics.map((m) => m.group))] }
}
