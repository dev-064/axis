'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { clearWeek, copyLastWeek, togglePlanSlot } from '@/app/actions'
import { addDays, todayLocal, weekStartOf } from '@/lib/domain/dates'

const slots = [
  { value: 'gym_upper', label: 'Upper' }, { value: 'gym_lower', label: 'Lower' },
  { value: 'run_easy', label: 'Easy run' }, { value: 'run_tempo', label: 'Tempo' },
  { value: 'run_long', label: 'Long run' }, { value: 'rest', label: 'Rest' },
]

export function PlannerGrid({ weekStart, initial }: { weekStart: string; initial: Record<number, string[]> }) {
  const [plan, setPlan] = useState<Record<number, string[]>>(initial)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const router = useRouter()
  const today = todayLocal()
  const currentWeek = weekStartOf(today)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  function toggle(day: number, slot: string) {
    const previous = plan
    const current = plan[day] ?? []
    const exists = current.includes(slot)
    const next = exists
      ? current.filter((s) => s !== slot)
      : slot === 'rest'
        ? ['rest']
        : [...current.filter((s) => s !== 'rest'), slot]
    setPlan((p) => ({ ...p, [day]: next }))
    start(async () => {
      const r = await togglePlanSlot({ weekStart, dayOfWeek: day, slot, enabled: !exists })
      if (!r.ok) { setPlan(previous); setMessage(r.message) }
    })
  }

  return (
    <div>
      <div className="row-between wrap" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => {
            const r = await copyLastWeek(weekStart)
            setMessage(r.ok ? 'Last week copied.' : r.message)
            if (r.ok) { router.refresh(); setTimeout(() => window.location.reload(), 250) }
          })}>Copy last week</button>
          <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => {
            const r = await clearWeek(weekStart)
            if (r.ok) setPlan({})
            setMessage(r.ok ? 'Week cleared.' : r.message)
          })}>Clear week</button>
        </div>
        <span className="small muted">{weekStart} → {addDays(weekStart, 6)}</span>
      </div>
      <div className="planner">
        {days.map((date, i) => {
          const day = i + 1
          const chosen = plan[day] ?? []
          return (
            <div key={date} className={`plan-day ${date === today ? 'today' : ''}`}>
              <div className="row-between">
                <span className="day-label">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`))}</span>
                {date === today ? <span className="tag accent">now</span> : null}
              </div>
              <div className="plan-choices">
                {slots.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    className={`plan-choice ${chosen.includes(s.value) ? 'selected' : ''}`}
                    aria-pressed={chosen.includes(s.value)}
                    onClick={() => toggle(day, s.value)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <span className="plan-summary small muted">{chosen.length ? chosen.map((s) => slots.find((x) => x.value === s)?.label).join(' + ') : 'Unplanned'}</span>
            </div>
          )
        })}
      </div>
      {message ? <p className={message.includes('copied') || message.includes('cleared') ? 'small muted' : 'form-error'} style={{ marginTop: 10 }} role="status">{message}</p> : null}
      {weekStart !== currentWeek ? <p className="small muted" style={{ marginTop: 10 }}>This is not the current week. Home reads {currentWeek}.</p> : null}
    </div>
  )
}
