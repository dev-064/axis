'use client'

import { useActionState } from 'react'
import { setTarget, type ActionResult } from '@/app/actions'
import { todayLocal } from '@/lib/domain/dates'

const initial: ActionResult = { ok: true }

export function WeeklyRunTarget({ target }: { target: number | null }) {
  const [state, action, pending] = useActionState(setTarget, initial)
  return (
    <form action={action} className="weekly-target">
      <input type="hidden" name="metric_key" value="weekly_run_km" />
      <input type="hidden" name="effective_from" value={todayLocal()} />
      <label className="weekly-target-label" htmlFor="weekly-run-target">Weekly target</label>
      <input id="weekly-run-target" className="input" name="target_value" type="number" step="0.1" min="0" defaultValue={target ?? ''} placeholder="25" aria-label="Weekly run target in kilometres" />
      <span className="weekly-target-unit">km</span>
      <button className="btn btn-ghost btn-sm" disabled={pending}>{pending ? 'Saving' : 'Set'}</button>
      {state.message ? <span className={state.ok ? 'small muted' : 'form-error'}>{state.message}</span> : null}
    </form>
  )
}
