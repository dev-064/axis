import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, CalendarDays, Dumbbell, Timer } from 'lucide-react'
import { getFitness, getLastSync, getTargets } from '@/lib/data'
import { addDays, dayOfWeek, todayLocal, weekStartOf } from '@/lib/domain/dates'
import { dateLabel, duration, isStale, kg, km, pace, pct, relativeAge } from '@/lib/format'
import { ProgressBar, Sparkline } from '@/components/charts'
import { SyncButton } from '@/components/sync-button'
import { WeeklyRunTarget } from '@/components/weekly-run-target'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Fitness' }

const liftLabels: Record<string, string> = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' }
const slotLabels: Record<string, string> = { gym_upper: 'Gym Upper', gym_lower: 'Gym Lower', run_easy: 'Run Easy', run_tempo: 'Run Tempo', run_long: 'Run Long', rest: 'Rest' }

export default async function FitnessPage() {
  const today = todayLocal()
  const [fitness, targets, lastSync] = await Promise.all([getFitness(today), getTargets(), getLastSync('lyfta')])
  const weekStart = weekStartOf(today)
  const stale = isStale(lastSync?.finished_at)
  const plan = new Map<number, string[]>()
  for (const p of fitness.plan) {
    const list = plan.get(p.day_of_week) ?? []
    list.push(p.slot)
    plan.set(p.day_of_week, list)
  }
  const workoutDays = new Set(fitness.workouts.map((w) => w.local_date))
  const runDays = new Set(fitness.runs.map((r) => r.local_date))
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const planned = [...plan.values()].flat().filter((s) => s !== 'rest').length
  const done = weekDays.filter((d) => {
    const slots = plan.get(dayOfWeek(d)) ?? []
    const gymPlan = slots.some((s) => s.startsWith('gym'))
    const runPlan = slots.some((s) => s.startsWith('run'))
    return (gymPlan && workoutDays.has(d)) || (runPlan && runDays.has(d))
  }).length
  const unplanned = weekDays.filter((d) => {
    const slots = plan.get(dayOfWeek(d)) ?? []
    const plannedHere = slots.some((s) => s !== 'rest')
    return !plannedHere && (workoutDays.has(d) || runDays.has(d))
  }).length

  const weeks = Array.from({ length: 12 }, (_, i) => addDays(weekStart, (i - 11) * 7))

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Training · Lyfta</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Fitness</h1>
        </div>
        <div className="row wrap">
          <span className="small muted">{lastSync?.finished_at ? `Synced ${relativeAge(lastSync.finished_at)}` : 'Never synced'}</span>
          <SyncButton source="lyfta" />
        </div>
      </header>

      {stale ? (
        <div className="toast-inline row" role="status" style={{ borderColor: 'color-mix(in oklab, var(--accent) 40%, transparent)' }}>
          <AlertTriangle size={16} aria-hidden />
          <span>Last sync {lastSync?.finished_at ? relativeAge(lastSync.finished_at) : 'never'}. The daily job may have missed.</span>
          <Link className="btn btn-ghost btn-sm" href="/settings#integrations">Check sync log</Link>
        </div>
      ) : null}

      <div className="lift-rail">
        {(['squat', 'bench', 'deadlift'] as const).map((lift) => {
          const value = fitness.best.get(lift) ?? null
          const target = targets[`${lift}_e1rm_kg`] ?? null
          const spark = weeks.map((w) => fitness.weekly.get(lift)?.get(w) ?? 0).filter((n) => n > 0)
          return (
            <section key={lift} className="lift-cell">
              <div className="row-between"><span className="metric-label">{liftLabels[lift]}</span><span className="small muted">{target ? `of ${kg(target)}` : 'No target'}</span></div>
              <div className="metric-l" style={{ marginTop: 10 }}>{kg(value)}</div>
              <div style={{ marginTop: 10 }}>{target ? <ProgressBar pct={(value ?? 0) / target} label={`${lift} e1RM progress`} /> : <Link className="small muted" href={`/settings#${lift}_e1rm_kg`}>Set target</Link>}</div>
              <div className="row-between small muted" style={{ marginTop: 6 }}><span>{target && value !== null ? pct(Math.min(100, (value / target) * 100)) : '—'}</span><span>{target && value !== null ? `${kg(Math.max(0, target - value))} left` : ''}</span></div>
              <div style={{ marginTop: 8 }}><Sparkline values={spark} label={`${lift} 12-week e1RM`} /></div>
            </section>
          )
        })}
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="row-between"><span className="metric-label">Running</span><Link className="small muted" href="/fitness/runs">Log a run</Link></div>
          <div className="metric-l" style={{ marginTop: 10 }}>{km(fitness.weekKm)}</div>
          <div className="small muted">this week · {targets.weekly_run_km ? `${pct((fitness.weekKm / targets.weekly_run_km) * 100)} of ${km(targets.weekly_run_km)}` : 'no weekly target'}</div>
          <div style={{ marginTop: 10 }}>{targets.weekly_run_km ? <ProgressBar pct={fitness.weekKm / targets.weekly_run_km} label="Weekly run distance" /> : null}</div>
          <WeeklyRunTarget target={targets.weekly_run_km ?? null} />
          <div className="row wrap" style={{ marginTop: 14 }}>
            <span className="tag"><Timer size={12} aria-hidden /> 10K {duration(fitness.tenK)}</span>
            <span className="tag">HM {duration(fitness.half)}</span>
            <span className="tag">{fitness.sessions} gym sessions</span>
          </div>
        </section>
        <section className="card">
          <div className="row-between"><span className="metric-label">Planned vs actual</span><span className="small muted">{planned} planned · {done} matched{unplanned ? ` · ${unplanned} unplanned` : ''}</span></div>
          <div className="list" style={{ marginTop: 8 }}>
            {weekDays.map((date) => {
              const slots = plan.get(dayOfWeek(date)) ?? []
              const active = slots.filter((s) => s !== 'rest')
              const gymPlan = slots.some((s) => s.startsWith('gym'))
              const runPlan = slots.some((s) => s.startsWith('run'))
              const gymDone = workoutDays.has(date)
              const runDone = runDays.has(date)
              const actuals = [gymDone ? 'Gym' : null, runDone ? 'Run' : null].filter(Boolean) as string[]
              const matched = (gymPlan && gymDone) || (runPlan && runDone)
              const status = active.length === 0
                ? (actuals.length ? 'Unplanned' : slots.includes('rest') ? 'Rest' : '—')
                : matched
                  ? (actuals.length < active.length ? 'Partial' : 'Match')
                  : actuals.length ? 'Unplanned' : 'Missed'
              return (
                <div key={date} className="list-row" style={{ minHeight: 40 }}>
                  <span className="mono small" style={{ width: 54 }}>{dateLabel(date).replace(',', '')}</span>
                  <span className="small" style={{ flex: 1 }}>{slots.length ? slots.map((s) => slotLabels[s] ?? s).join(' + ') : 'No plan'}</span>
                  <span className="small muted" style={{ flex: 1 }}>{actuals.join(' + ') || '—'}</span>
                  <span className={`tag ${status === 'Match' ? 'success' : status === 'Partial' ? 'accent' : status === 'Unplanned' || status === 'Missed' ? 'danger' : ''}`}>{status}</span>
                </div>
              )
            })}
          </div>
          <div className="row" style={{ marginTop: 10 }}><Link className="btn btn-secondary btn-sm" href="/fitness/planner"><CalendarDays size={14} aria-hidden /> Planner</Link></div>
        </section>
      </div>

      <section>
        <div className="section-head"><h2 className="section-title">Recent runs</h2><Link className="small muted" href="/fitness/runs">All runs <ArrowUpRight size={13} aria-hidden /></Link></div>
        {fitness.runs.length === 0 ? <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No runs logged.</div><p>Three runs a week is thirty seconds of typing.</p><Link className="btn btn-secondary btn-sm" href="/fitness/runs">Log a run</Link></div> : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead><tr><th>Date</th><th className="right">Distance</th><th className="right">Pace</th><th>Kind</th></tr></thead>
              <tbody>{fitness.runs.slice(0, 8).map((r) => <tr key={r.id}><td>{dateLabel(r.local_date)}</td><td className="right mono">{km(r.distance_km)}</td><td className="right mono">{pace(r.avg_pace_s_per_km)}</td><td>{r.kind ?? '—'}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <p className="small muted"><Dumbbell size={13} aria-hidden /> e1RM is Epley, computed from completed sets with 1–12 reps.</p>
    </div>
  )
}
