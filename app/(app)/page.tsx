import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowUpRight, Check, Clock3, Minus, PenLine, Sparkles } from 'lucide-react'
import { getHomeHabits, getHomeTask, getPulse, getTraining } from '@/lib/data'
import { todayLocal } from '@/lib/domain/dates'
import { dateLabel, duration, kg, km, money, num, pct } from '@/lib/format'
import { HabitStrip } from '@/components/habit-strip'
import { SelectTaskButton, SwapButton } from '@/components/task-actions'
import { ProgressBar, Sparkline } from '@/components/charts'

export const dynamic = 'force-dynamic'

const slotLabels: Record<string, string> = {
  gym_upper: 'Gym Upper', gym_lower: 'Gym Lower', run_easy: 'Run Easy',
  run_tempo: 'Run Tempo', run_long: 'Run Long', rest: 'Rest',
}

const domainLabels: Record<string, string> = { hld: 'HLD', linux: 'Linux', ai_agents: 'AI Agents' }

export default async function HomePage() {
  const today = todayLocal()
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Today · {dateLabel(today, true)}</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>What matters today.</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 320 }}>
          Training, one build, the nightly check-in, and the pace of 2027. Nothing else.
        </p>
      </header>

      <div className="axis-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <Suspense fallback={<div className="skeleton" style={{ height: 64 }} />}>
          <TrainingBlock date={today} />
        </Suspense>

        <div className="split">
          <Suspense fallback={<div className="skeleton" style={{ height: 220 }} />}>
            <TonightBlock />
          </Suspense>
          <Suspense fallback={<div className="skeleton" style={{ height: 120 }} />}>
            <HabitsBlock date={today} />
          </Suspense>
        </div>

        <Suspense fallback={<div className="skeleton" style={{ height: 128 }} />}>
          <PulseBlock date={today} />
        </Suspense>
      </div>

      <div className="row-between small muted" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <span>One screen. One queue. One proof gate.</span>
        <span className="mono">IST</span>
      </div>
    </div>
  )
}

async function TrainingBlock({ date }: { date: string }) {
  const training = await getTraining(date)
  const statusWord = training.status === 'match' ? 'Matched' : training.status === 'planned' ? 'Planned' : training.status === 'unplanned' ? 'Unplanned' : training.status === 'rest' ? 'Rest' : 'Not planned'
  const statusIcon = training.status === 'match' ? <Check size={15} aria-hidden /> : training.status === 'planned' ? <Clock3 size={15} aria-hidden /> : training.status === 'unplanned' ? <Sparkles size={15} aria-hidden /> : <Minus size={15} aria-hidden />
  return (
    <section className="band-flush">
      <div className="row-between wrap">
        <div className="row wrap" style={{ minWidth: 0, flex: 1 }}>
          <span className="eyebrow">Training</span>
          <span style={{ color: 'var(--border-strong)' }}>/</span>
          <span className="section-title" style={{ overflowWrap: 'anywhere' }}>{training.slot ? slotLabels[training.slot] : 'No plan this week'}</span>
          <span className={`tag ${training.status === 'match' ? 'success' : training.status === 'unplanned' ? 'danger' : ''}`}>
            {statusIcon}{statusWord}
          </span>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/fitness/planner">
          {training.slot ? 'Planner' : 'Plan this week'} <ArrowUpRight size={14} aria-hidden />
        </Link>
      </div>
      {training.actual ? <div className="small muted" style={{ marginTop: 6 }}>{training.actual}</div> : null}
    </section>
  )
}

async function TonightBlock() {
  const { active, next, queued } = await getHomeTask()
  if (!active) {
    return (
      <section className="band" style={{ minHeight: 200 }}>
        <div className="eyebrow">Tonight’s build</div>
        <h2 className="page-title" style={{ marginTop: 6 }}>Nothing active.</h2>
        {next ? (
          <>
            <p className="page-sub" style={{ marginTop: 6 }}>{next.title} is first in the queue.</p>
            <div style={{ marginTop: 18 }}><SelectTaskButton taskId={next.id} primary /></div>
          </>
        ) : (
          <div style={{ marginTop: 14 }}>
            <p className="page-sub">Queue empty. Refill a track, then pick one task.</p>
            <Link className="btn btn-primary" href="/skills/queue" style={{ marginTop: 14 }}>Refill queue</Link>
          </div>
        )}
        <div className="small muted" style={{ marginTop: 12 }}>{queued} queued</div>
      </section>
    )
  }
  return (
    <section className="band" style={{ minHeight: 200 }}>
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div className="row">
          <span className="eyebrow">Tonight’s build</span>
          <span className="tag accent">{domainLabels[active.domain] ?? active.domain}</span>
          <span className="tag">T{active.tier}</span>
          <span className="tag">{active.estimated_minutes} min</span>
          {active.swap_count > 0 ? <span className="mono small muted">swapped {active.swap_count}×</span> : null}
        </div>
        <Link href="/skills" className="icon-btn" aria-label="Open skills"><ArrowUpRight aria-hidden /></Link>
      </div>
      <h2 className="page-title" style={{ marginTop: 10, maxWidth: '22ch' }}>{active.title}</h2>
      <p className="page-sub" style={{ marginTop: 6, maxWidth: '58ch' }}>{active.implementation_goal}</p>
      <div className="row wrap" style={{ marginTop: 18 }}>
        <Link className="btn btn-primary" href="/skills">Open</Link>
        <SwapButton />
      </div>
    </section>
  )
}

async function HabitsBlock({ date }: { date: string }) {
  const habits = await getHomeHabits(date)
  return (
    <section className="band" style={{ minHeight: 200 }}>
      <div className="row-between">
        <div>
          <div className="eyebrow">Habit check-in</div>
          <h2 className="section-title" style={{ marginTop: 4 }}>Tap once a night.</h2>
        </div>
        <Link href="/habits" className="small muted">All habits</Link>
      </div>
      <div style={{ marginTop: 14 }}>
        <HabitStrip habits={habits} localDate={date} />
      </div>
    </section>
  )
}

async function PulseBlock({ date }: { date: string }) {
  const pulse = await getPulse(date)
  const target = (key: string) => pulse.sbd.targets[key] ?? null
  const sbdTargets = ['squat_e1rm_kg', 'bench_e1rm_kg', 'deadlift_e1rm_kg'].filter((k) => target(k) !== null).length
  return (
    <section>
      <div className="section-head" style={{ marginBottom: 0 }}>
        <span className="eyebrow">2027 pulse</span>
        <Link href="/settings#targets" className="small muted">Targets</Link>
      </div>
      <div className="rail" style={{ borderTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
        <PulseMetric
          label="SBD"
          value={[pulse.sbd.squat, pulse.sbd.bench, pulse.sbd.deadlift].map((v) => v === null ? '—' : kg(v)).join(' · ')}
          sub={sbdTargets ? `${sbdTargets} of 3 targets` : 'Set target'}
          href="/settings#squat_e1rm_kg"
          bars={sbdTargets ? [
            { label: 'Squat', value: pulse.sbd.squat, target: target('squat_e1rm_kg') },
            { label: 'Bench', value: pulse.sbd.bench, target: target('bench_e1rm_kg') },
            { label: 'Deadlift', value: pulse.sbd.deadlift, target: target('deadlift_e1rm_kg') },
          ] : undefined}
        />
        <PulseMetric
          label="Running"
          value={km(pulse.running.weekKm)}
          sub={`10K ${duration(pulse.running.tenK)} · HM ${duration(pulse.running.half)}`}
          href="/settings#weekly_run_km"
          bar={target('weekly_run_km') ? { value: pulse.running.weekKm, target: target('weekly_run_km')! } : undefined}
        />
        <PulseMetric
          label="Spend"
          value={money(pulse.spend.month)}
          sub={pulse.spend.target ? `of ${money(pulse.spend.target)} · ${pct(pulse.spend.elapsedPct)} month` : 'Set target'}
          href="/settings#monthly_spend_inr"
          bar={pulse.spend.target ? { value: pulse.spend.month, target: pulse.spend.target, danger: pulse.spend.month > pulse.spend.target } : undefined}
        />
        <PulseMetric
          label="CSES"
          value={`${pulse.cses.solved} / ${pulse.cses.total || '—'}`}
          sub={`${pulse.cses.sections} ${pulse.cses.sections === 1 ? 'section' : 'sections'} · ${pulse.cses.targetSolved === null ? 'Set target' : `of ${pulse.cses.targetSolved}`}`}
          href="/settings#cses_solved_total"
          bar={pulse.cses.targetSolved ? { value: pulse.cses.solved, target: pulse.cses.targetSolved } : undefined}
        />
      </div>
    </section>
  )
}

function PulseMetric({ label, value, sub, href, bar, bars }: {
  label: string; value: string; sub: string; href: string
  bar?: { value: number; target: number; danger?: boolean }
  bars?: { label: string; value: number | null; target: number | null }[]
}) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row-between">
        <span className="metric-label">{label}</span>
        <Link href={href} className="small muted" aria-label={`Set ${label} target`}><PenLine size={13} aria-hidden /></Link>
      </div>
      <div className="metric-l">{value}</div>
      {bars ? (
        <div className="stack" style={{ gap: 5, marginTop: 2 }}>
          {bars.map((b) => (
            <div key={b.label} className="row" style={{ gap: 6 }}>
              <span className="tiny" style={{ width: 34, color: 'var(--muted)' }}>{b.label.slice(0, 1)}</span>
              <div className="bar" style={{ flex: 1 }}><div className="bar-fill" style={{ width: `${b.target ? Math.min(100, ((b.value ?? 0) / b.target) * 100) : 0}%` }} /></div>
              <span className="tiny mono" style={{ width: 38, textAlign: 'right' }}>{b.value === null ? '—' : kg(b.value)}</span>
            </div>
          ))}
        </div>
      ) : bar ? <ProgressBar pct={bar.value / bar.target} danger={bar.danger} label={`${label} progress`} /> : sub.includes('Set target') ? null : (
        <Link className="small muted" href={href}>Set target</Link>
      )}
      <div className="small muted">{sub}</div>
    </div>
  )
}
