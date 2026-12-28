'use client'

import { useActionState, useState, useTransition } from 'react'
import { createHabit, setHabitLog, setHabitState, updateHabit, type ActionResult } from '@/app/actions'
import { addDays } from '@/lib/domain/dates'
import type { HabitStatus } from '@/lib/types'

const initial: ActionResult = { ok: true }

export function HabitCreate() {
  const [state, action, pending] = useActionState(createHabit, initial)
  return (
    <form action={action} className="form-grid two" style={{ alignItems: 'end' }}>
      <label className="field">
        <span className="label">Habit name</span>
        <input className="input" name="name" minLength={2} maxLength={40} required placeholder="Read 20 pages" />
      </label>
      <div className="row" style={{ alignItems: 'end' }}>
        <label className="field" style={{ width: 96 }}>
          <span className="label">Emoji</span>
          <input className="input" name="emoji" maxLength={16} placeholder="📖" />
        </label>
        <label className="field" style={{ width: 100 }}>
          <span className="label">Order</span>
          <input className="input" name="sort_order" type="number" min={0} max={999} defaultValue={0} inputMode="numeric" />
        </label>
        <button className="btn btn-primary" disabled={pending} style={{ marginBottom: 0 }}>{pending ? 'Adding…' : 'Add habit'}</button>
      </div>
      {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} role="status">{state.message}</p> : null}
    </form>
  )
}

export function HabitEditor({ habit }: { habit: { id: string; name: string; emoji: string | null; sort_order: number; state: string } }) {
  const [state, action, pending] = useActionState(updateHabit, initial)
  return (
    <form action={action} className="form-grid two">
      <input type="hidden" name="id" value={habit.id} />
      <label className="field">
        <span className="label">Name</span>
        <input className="input" name="name" defaultValue={habit.name} minLength={2} maxLength={40} required />
      </label>
      <label className="field">
        <span className="label">Emoji</span>
        <input className="input" name="emoji" defaultValue={habit.emoji ?? ''} maxLength={16} />
      </label>
      <label className="field">
        <span className="label">Order</span>
        <input className="input" name="sort_order" type="number" min={0} max={999} defaultValue={habit.sort_order} inputMode="numeric" />
      </label>
      <label className="field">
        <span className="label">State</span>
        <select className="select" name="state" defaultValue={habit.state}>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <div className="row" style={{ gridColumn: '1 / -1' }}>
        <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save habit'}</button>
      </div>
      {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} role="status" style={{ gridColumn: '1 / -1' }}>{state.message}</p> : null}
    </form>
  )
}

export function HabitStateButtons({ id, state }: { id: string; state: string }) {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div className="row">
      {state !== 'active' ? <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => { const r = await setHabitState(id, 'active'); setMessage(r.ok ? '' : r.message) })}>Restore</button> : null}
      {state === 'active' ? <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => { const r = await setHabitState(id, 'paused'); setMessage(r.ok ? '' : r.message) })}>Pause</button> : null}
      {state !== 'archived' ? <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => { const r = await setHabitState(id, 'archived'); setMessage(r.ok ? '' : r.message) })}>Archive</button> : null}
      {message ? <span className="form-error">{message}</span> : null}
    </div>
  )
}

export function BackfillForm({ habitId, date }: { habitId: string; date: string }) {
  const [day, setDay] = useState(date)
  const [status, setStatus] = useState<HabitStatus>('done')
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div className="form-grid two" style={{ alignItems: 'end' }}>
      <label className="field">
        <span className="label">Backfill a day</span>
        <input className="input" type="date" value={day} max={date} min={addDays(date, -364)} onChange={(e) => setDay(e.target.value)} />
      </label>
      <div className="row" style={{ alignItems: 'end' }}>
        <label className="field">
          <span className="label">Status</span>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value as HabitStatus)}>
            <option value="done">Done</option>
            <option value="missed">Missed</option>
            <option value="skipped">Skipped</option>
          </select>
        </label>
        <button className="btn btn-secondary" disabled={pending} onClick={() => start(async () => {
          const r = await setHabitLog({ habitId, localDate: day, status })
          setMessage(r.ok ? `Saved ${day}.` : r.message)
        })}>{pending ? 'Saving…' : 'Save day'}</button>
      </div>
      {message ? <p className={message.startsWith('Saved') ? 'small muted' : 'form-error'} role="status" style={{ gridColumn: '1 / -1' }}>{message}</p> : null}
    </div>
  )
}
