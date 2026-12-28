'use client'

import { useMemo, useState, useTransition } from 'react'
import { clearWeek, copyLastWeek, upsertPlanSlot } from '@/app/actions'
import { addDays, dayOfWeek, todayLocal, weekStartOf } from '@/lib/domain/dates'

const slots = [
  { value: 'gym_upper', label: 'Gym Upper' }, { value: 'gym_lower', label: 'Gym Lower' },
  { value: 'run_easy', label: 'Run Easy' }, { value: 'run_tempo', label: 'Run Tempo' },
  { value: 'run_long', label: 'Run Long' }, { value: 'rest', label: 'Rest' },
]

export function PlannerGrid({ weekStart, initial }: { weekStart: string; initial: Record<number, string> }) {
  const [plan, setPlan] = useState<Record<number, string>>(initial)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const today = todayLocal()
  const currentWeek = weekStartOf(today)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  function setSlot(day: number, value: string) {
    const previous = plan
    setPlan((p) => ({ ...p, [day]: value }))
    start(async () => {
      const r = await upsertPlanSlot({ weekStart, dayOfWeek: day, slot: value || null })
      if (!r.ok) { setPlan(previous); setMessage(r.message) }
    })
  }

  return (
    <div>
      <div className="row-between wrap" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => { const r = await copyLastWeek(weekStart); setMessage(r.ok ? 'Last week copied.' : r.message) })}>Copy last week</button>
          <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => { const r = await clearWeek(weekStart); if (r.ok) setPlan({}); setMessage(r.ok ? 'Week cleared.' : r.message) })}>Clear week</button>
        </div>
        <span className="small muted">{weekStart} → {addDays(weekStart, 6)}</span>
      </div>
      <div className="planner">
        {days.map((date, i) => {
          const day = i + 1
          return (
            <div key={date} className={`plan-day ${date === today ? 'today' : ''}`}>
              <div className="row-between"><span className="day-label">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`))}</span>{date === today ? <span className="tag accent">now</span> : null}</div>
              <select className="select" value={plan[day] ?? ''} onChange={(e) => setSlot(day, e.target.value)} aria-label={`Plan for ${date}`}>
                <option value="">—</option>
                {slots.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              {plan[day] ? <button className="btn btn-ghost btn-sm" onClick={() => setSlot(day, '')}>Clear</button> : null}
            </div>
          )
        })}
      </div>
      {message ? <p className={message.includes('copied') || message.includes('cleared') ? 'small muted' : 'form-error'} style={{ marginTop: 10 }} role="status">{message}</p> : null}
      {weekStart !== currentWeek ? <p className="small muted" style={{ marginTop: 10 }}>This is not the current week. Home reads {currentWeek}.</p> : null}
    </div>
  )
}
