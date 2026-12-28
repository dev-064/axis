'use client'

import { useState, useTransition } from 'react'
import { setProblemAttempt } from '@/app/actions'

const labels: Record<string, string> = {
  solved_independent: 'Independent', needed_hint: 'Hint', editorial_upsolve: 'Editorial', unsolved: 'Unsolved',
}

export function AttemptSelect({ problemId, status }: { problemId: string; status: string }) {
  const [value, setValue] = useState(status || 'unsolved')
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div>
      <select className="select" style={{ minHeight: 36, padding: '4px 8px', fontSize: 12 }} value={value} disabled={pending} aria-label="Problem outcome" onChange={(e) => {
        const next = e.target.value; setValue(next)
        start(async () => { const r = await setProblemAttempt(problemId, next as never); setMessage(r.ok ? '' : r.message) })
      }}>
        {Object.entries(labels).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      {message ? <span className="form-error">{message}</span> : null}
    </div>
  )
}
