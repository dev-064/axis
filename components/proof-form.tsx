'use client'

import { useActionState, useState } from 'react'
import { completeTask, type ActionResult } from '@/app/actions'

const initial: ActionResult = { ok: true }

export function ProofForm({ taskId }: { taskId: string }) {
  const [note, setNote] = useState('')
  const [state, action, pending] = useActionState(completeTask, initial)
  const valid = note.trim().length >= 120
  return (
    <form action={action} className="form-grid">
      <input type="hidden" name="id" value={taskId} />
      <label className="field">
        <span className="label">Learning note</span>
        <textarea className="textarea" name="learning_note" value={note} onChange={(e) => setNote(e.target.value)} minLength={120} required placeholder="Two or three sentences: what you built, what broke, what you would change." />
        <span className={valid ? 'help' : 'form-error'}>{note.trim().length} of 120 characters. Two or three sentences is enough.</span>
      </label>
      <label className="field">
        <span className="label">Proof link</span>
        <input className="input" name="proof_url" type="url" required placeholder="https://github.com/…/commit/…" />
        <span className="help">A commit, repo, or live URL. Link only; no upload.</span>
      </label>
      <label className="field">
        <span className="label">Go deeper (optional)</span>
        <input className="input" name="go_deeper_tag" maxLength={120} placeholder="One concept to revisit" />
      </label>
      <div className="row" style={{ marginTop: 2 }}>
        <button className="btn btn-primary" disabled={pending || !valid}>{pending ? 'Completing…' : 'Complete build'}</button>
      </div>
      {state.message ? <p className={state.ok ? 'toast-inline' : 'form-error'} role="status">{state.message}</p> : null}
    </form>
  )
}
