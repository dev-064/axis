'use client'

import { useActionState } from 'react'
import { createContest, type ActionResult } from '@/app/actions'
import { todayLocal } from '@/lib/domain/dates'

const initial: ActionResult = { ok: true }

export function ContestForm() {
  const [state, action, pending] = useActionState(createContest, initial)
  return (
    <form action={action} className="form-grid two">
      <label className="field"><span className="label">Date</span><input className="input" type="date" name="local_date" defaultValue={todayLocal()} required /></label>
      <label className="field"><span className="label">Contest</span><input className="input" name="contest_name" required maxLength={120} placeholder="Codeforces Round 1000" /></label>
      <label className="field"><span className="label">Solved in contest</span><input className="input" type="number" name="solved_in_contest" min={0} max={50} defaultValue={0} inputMode="numeric" /></label>
      <label className="field"><span className="label">Upsolved</span><input className="input" type="number" name="upsolved" min={0} max={50} defaultValue={0} inputMode="numeric" /></label>
      <label className="field"><span className="label">Bottleneck tag</span><input className="input" name="bottleneck_tag" maxLength={60} placeholder="implementation" /></label>
      <label className="field"><span className="label">Rating delta</span><input className="input" type="number" name="rating_delta" inputMode="numeric" placeholder="+12" /></label>
      <label className="field" style={{ gridColumn: '1 / -1' }}><span className="label">Primary bottleneck</span><input className="input" name="primary_bottleneck" maxLength={500} /></label>
      <label className="field" style={{ gridColumn: '1 / -1' }}><span className="label">Notes</span><textarea className="textarea" name="notes" maxLength={1000} /></label>
      <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Log contest'}</button></div>
      {state.message ? <p className={state.ok ? 'small muted' : 'form-error'} style={{ gridColumn: '1 / -1' }} role="status">{state.message}</p> : null}
    </form>
  )
}
