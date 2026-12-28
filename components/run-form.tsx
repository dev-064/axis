'use client'

import { useActionState } from 'react'
import { createRun, type ActionResult } from '@/app/actions'
import { todayLocal } from '@/lib/domain/dates'

const initial: ActionResult = { ok: true }

export function RunForm() {
  const [state, action, pending] = useActionState(createRun, initial)
  return (
    <form action={action} className="form-grid two">
      <label className="field"><span className="label">Date</span><input className="input" type="date" name="local_date" defaultValue={todayLocal()} required /></label>
      <label className="field"><span className="label">Distance (km)</span><input className="input" name="distance_km" type="number" step="0.01" min="0.1" max="300" inputMode="decimal" required placeholder="8.2" /></label>
      <label className="field"><span className="label">Duration</span><input className="input" name="duration" placeholder="45:30" required inputMode="numeric" /><span className="help">mm:ss or h:mm:ss</span></label>
      <label className="field"><span className="label">Kind</span><select className="select" name="kind"><option value="">Unset</option><option value="easy">Easy</option><option value="tempo">Tempo</option><option value="long">Long</option><option value="race">Race</option><option value="other">Other</option></select></label>
      <label className="field" style={{ gridColumn: '1 / -1' }}><span className="label">Note</span><input className="input" name="note" maxLength={500} placeholder="Optional" /></label>
      <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Log run'}</button></div>
      {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} style={{ gridColumn: '1 / -1' }} role="status">{state.message}</p> : null}
    </form>
  )
}
