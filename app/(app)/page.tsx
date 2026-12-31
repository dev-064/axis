import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowUpRight, Check, Clock3, Minus, Sparkles } from 'lucide-react'
import { getHomeHabits, getHomeTask, getPulse, getTraining } from '@/lib/data'
import { daysBetween, todayLocal } from '@/lib/domain/dates'
import { dateLabel, kg, km, money, pct } from '@/lib/format'
import { HabitStrip } from '@/components/habit-strip'
import { SelectTaskButton, SwapButton } from '@/components/task-actions'
import { ProgressBar } from '@/components/charts'
import { HomeMotion } from '@/components/home-motion'

export const dynamic = 'force-dynamic'

const slotLabels: Record<string, string> = {
  gym_upper: 'Gym Upper', gym_lower: 'Gym Lower', run_easy: 'Run Easy',
  run_tempo: 'Run Tempo', run_long: 'Run Long', rest: 'Rest',
}
const domainLabels: Record<string, string> = { hld: 'HLD', linux: 'Linux', ai_agents: 'AI Agents' }

export default async function HomePage() {
  const today = todayLocal()
  const day = today.slice(8)
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(`${today}T12:00:00Z`))
  const year = today.slice(0, 4)
  const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(`${today}T12:00:00Z`))
  const to2027 = daysBetween(today, '2027-01-01')
  const countdown = to2027 > 0 ? `${to2027} days to 2027` : to2027 === 0 ? '2027 starts today' : `Day ${Math.abs(to2027) + 1} of 2027`

  return (
    <HomeMotion>
      <header className="home-masthead" data-reveal>
        <div className="home-date">
          <span className="home-day">{day}</span>
          <div className="home-month">
            <span className="home-month-name">{month}</span>
            <span className="home-year mono">{year}</span>
          </div>
        </div>
        <div className="home-brief">
          <div className="home-kicker">{weekday} <span aria-hidden>·</span> {countdown}</div>
          <h1 className="home-title">One build.<br /><span>One check-in.</span></h1>
          <p className="home-sub">Five goals. One queue. The rest waits.</p>
        </div>
      </header>

      <Suspense fallback={<div className="skeleton" style={{ height: 56 }} />}>
        <TrainingBlock date={today} />
      </Suspense>

      <div className="home-grid">
        <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}>
          <TonightBlock />
        </Suspense>
        <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}>
          <PulseBlock date={today} />
        </Suspense>
        <Suspense fallback={<div className="skeleton" style={{ height: 120 }} />}>
          <HabitsBlock date={today} />
        </Suspense>
      </div>

      <footer className="home-foot" data-reveal>
        <span>{dateLabel(today, true)}</span>
        <span className="mono">Asia/Kolkata · {countdown}</span>
        <span>One screen. One queue. One proof gate.</span>
      </footer>
    </HomeMotion>
  )
}

async function TrainingBlock({ date }: { date: string }) {
  const training = await getTraining(date)
  const statusWord = training.status === 'match' ? 'Matched' : training.status === 'partial' ? 'Partial' : training.status === 'planned' ? 'Planned' : training.status === 'unplanned' ? 'Unplanned' : training.status === 'rest' ? 'Rest' : 'Not planned'
  const statusIcon = training.status === 'match' ? <Check size={14} aria-hidden /> : training.status === 'partial' ? <Clock3 size={14} aria-hidden /> : training.status === 'planned' ? <Clock3 size={14} aria-hidden /> : training.status === 'unplanned' ? <Sparkles size={14} aria-hidden /> : <Minus size={14} aria-hidden />
  const slotText = training.slots.length ? training.slots.map((s) => slotLabels[s] ?? s).join(' + ') : 'No plan this week'
  return (
    <section className="training-rail" data-reveal>
      <span className="block-index mono">01</span>
      <span className="training-signal" aria-hidden />
      <span className="training-label">Training</span>
      <span className="training-slot">{slotText}</span>
      {training.status !== 'not_planned' ? <span className={`status-chip ${training.status === 'match' ? 'good' : training.status === 'unplanned' || training.status === 'partial' ? 'warn' : ''}`}>{statusIcon}{statusWord}</span> : null}
      {training.actual ? <span className="training-actual">{training.actual}</span> : null}
      <Link className="training-link" href="/fitness/planner">{training.slots.length ? 'Planner' : 'Plan this week'} <ArrowUpRight size={13} aria-hidden /></Link>
    </section>
  )
}

async function TonightBlock() {
  const { active, next, queued } = await getHomeTask()
  return (
    <section className={`tonight-panel ${active ? '' : 'is-empty'}`} data-reveal>
      <div className="block-head">
        <span className="block-index mono">02</span>
        <span className="block-label">Tonight’s build</span>
        {active ? <div className="row wrap"><span className="tag">{domainLabels[active.domain] ?? active.domain}</span><span className="tag">Tier {active.tier}</span><span className="tag">{active.estimated_minutes} min</span></div> : null}
      </div>
      {active ? (
        <>
          <h2 className="tonight-title">{active.title}</h2>
          <p className="tonight-goal">{active.implementation_goal}</p>
          <div className="tonight-actions">
            <Link className="btn btn-primary" href="/skills">Open build <ArrowUpRight size={15} aria-hidden /></Link>
            <SwapButton />
          </div>
          <div className="tonight-meta mono">
            <span>proof gate on</span>
            <span>swapped {active.swap_count}×</span>
            <span>{queued} queued</span>
          </div>
        </>
      ) : (
        <>
          <h2 className="tonight-title">No build selected.</h2>
          <p className="tonight-goal">{next ? `${next.title} is next in the queue.` : 'The queue is empty. Refill one track, then choose one task.'}</p>
          <div className="tonight-actions">
            {next ? <SelectTaskButton taskId={next.id} primary /> : <Link className="btn btn-primary" href="/skills/queue">Refill queue</Link>}
            <Link className="btn btn-secondary" href="/skills">Open skills</Link>
          </div>
          <div className="tonight-meta mono"><span>one active task</span><span>{queued} queued</span></div>
        </>
      )}
    </section>
  )
}

async function PulseBlock({ date }: { date: string }) {
  const pulse = await getPulse(date)
  const target = (key: string) => pulse.sbd.targets[key] ?? null
  const rows = [
    { label: 'Squat e1RM', value: pulse.sbd.squat, target: target('squat_e1rm_kg'), display: kg(pulse.sbd.squat), unit: 'kg', href: '/settings#squat_e1rm_kg', tone: 'amber' },
    { label: 'Bench e1RM', value: pulse.sbd.bench, target: target('bench_e1rm_kg'), display: kg(pulse.sbd.bench), unit: 'kg', href: '/settings#bench_e1rm_kg', tone: 'coral' },
    { label: 'Deadlift e1RM', value: pulse.sbd.deadlift, target: target('deadlift_e1rm_kg'), display: kg(pulse.sbd.deadlift), unit: 'kg', href: '/settings#deadlift_e1rm_kg', tone: 'teal' },
    { label: 'Run this week', value: pulse.running.weekKm, target: target('weekly_run_km'), display: km(pulse.running.weekKm), unit: 'km', href: '/settings#weekly_run_km', tone: 'blue' },
    { label: 'Spend this month', value: pulse.spend.month, target: pulse.spend.target, display: money(pulse.spend.month), unit: '₹', href: '/settings#monthly_spend_inr', ceiling: true, tone: 'rose' },
    { label: 'CSES solved', value: pulse.cses.solved, target: pulse.cses.targetSolved, display: `${pulse.cses.solved} / ${pulse.cses.total || '—'}`, unit: 'problems', href: '/settings#cses_solved_total', tone: 'lime' },
  ]
  const set = rows.filter((r) => r.target !== null).length
  const visible = rows.filter((r) => r.target !== null || (r.value ?? 0) !== 0)
  return (
    <section className="pulse-panel" data-reveal>
      <div className="block-head">
        <span className="block-index mono">03</span>
        <span className="block-label">2027 pulse</span>
        <Link className="block-link" href="/settings#targets">Edit targets</Link>
      </div>
      {visible.length === 0 ? (
        <div className="pulse-empty">
          <div className="pulse-empty-ruler" aria-hidden><span /><span /><span /><span /><span /><span /><span /><span /></div>
          <p className="pulse-empty-title">No targets yet.</p>
          <p className="pulse-empty-copy">A bar without a denominator is a lie. Set the 2027 numbers once; every measurement follows.</p>
          <Link className="btn btn-secondary btn-sm" href="/settings#targets">Set targets</Link>
        </div>
      ) : (
        <>
          <div className="pulse-ledger">
            {visible.map((row) => <PulseRow key={row.label} {...row} />)}
          </div>
          <div className="pulse-foot">
            <span className="mono">{set} of {rows.length} targets set</span>
            <Link href="/settings#targets">{rows.length - set} unset</Link>
          </div>
        </>
      )}
    </section>
  )
}

function PulseRow({ label, value, target, display, unit, href, ceiling = false, tone }: {
  label: string; value: number | null; target: number | null; display: string; unit: string; href: string; ceiling?: boolean; tone: string
}) {
  const pctValue = target && target > 0 && value !== null ? value / target : 0
  const danger = ceiling && target !== null && value !== null && value > target
  return (
    <div className={`pulse-row tone-${tone} ${target === null ? 'no-target' : ''}`}>
      <div className="pulse-row-head">
        <span className="pulse-label">{label}</span>
        <span className="pulse-value mono">{display}</span>
      </div>
      {target === null ? (
        <div className="pulse-row-foot mono">
          <span>no target</span>
          <Link className="pulse-unset" href={href}>Set target</Link>
        </div>
      ) : (
        <>
          <div className="pulse-track"><ProgressBar pct={pctValue} danger={danger} label={`${label} progress`} /></div>
          <div className="pulse-row-foot mono">
            <span>{pct(Math.min(100, pctValue * 100))} of {unit === '₹' ? money(target) : `${target} ${unit}`}</span>
            {value !== null && value !== 0 ? <span className={danger ? 'danger-text' : ''}>{danger ? 'over' : target - value > 0 ? `${unit === '₹' ? money(target - value) : `${Math.round((target - value) * 10) / 10} ${unit}`} left` : 'at target'}</span> : null}
          </div>
        </>
      )}
    </div>
  )
}

async function HabitsBlock({ date }: { date: string }) {
  const habits = await getHomeHabits(date)
  return (
    <section className="habits-panel" data-reveal>
      <div className="block-head">
        <span className="block-index mono">04</span>
        <span className="block-label">Nightly check-in</span>
        <Link className="block-link" href="/habits">Manage</Link>
      </div>
      <HabitStrip habits={habits} localDate={date} />
    </section>
  )
}
