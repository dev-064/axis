'use client'

import { useActionState, useState } from 'react'
import { setTarget, updateSettings, type ActionResult } from '@/app/actions'
import { todayLocal } from '@/lib/domain/dates'
import type { Metric } from '@/lib/domain/metrics'

const initial: ActionResult = { ok: true }

export function TargetRow({ metric, current, history }: {
  metric: Metric
  current: { target_value: number | null; effective_from: string } | null
  history: { target_value: number | null; effective_from: string; note: string | null }[]
}) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(setTarget, initial)
  return (
    <div id={metric.key} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="list-main">
        <div className="row wrap"><span className="list-title">{metric.label}</span><span className="tag">{metric.unit}</span><span className="tag">{metric.mode === 'ceiling' ? '↓ ceiling' : metric.mode === 'threshold' ? '↓ threshold' : '↑ floor'}</span></div>
        <span className="small muted">{metric.hint}</span>
        <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={() => setOpen(!open)}>{open ? 'Hide history' : `History · ${history.length}`}</button>
        {open ? <div className="stack" style={{ gap: 4, marginTop: 4 }}>{history.map((h) => <span key={h.effective_from} className="small mono muted">{h.target_value === null ? 'retired' : h.target_value} from {h.effective_from}{h.note ? ` · ${h.note}` : ''}</span>)}</div> : null}
      </div>
      <form action={action} className="row" style={{ alignItems: 'end' }}>
        <input type="hidden" name="metric_key" value={metric.key} />
        <label className="field"><span className="label">Target</span><input className="input" name="target_value" type="number" step="0.01" min="0" defaultValue={current?.target_value ?? ''} placeholder="—" style={{ width: 120 }} /></label>
        <label className="field"><span className="label">From</span><input className="input" name="effective_from" type="date" defaultValue={todayLocal()} style={{ width: 150 }} /></label>
        <button className="btn btn-secondary btn-sm" disabled={pending}>{pending ? 'Saving' : 'Save'}</button>
        {state.message ? <span className={state.ok ? 'small muted' : 'form-error'}>{state.message}</span> : null}
      </form>
    </div>
  )
}

export function AppearanceForm({ theme, timezone }: { theme: string; timezone: string }) {
  const [state, action, pending] = useActionState(updateSettings, initial)
  return (
    <form action={action} className="form-grid two">
      <label className="field"><span className="label">Theme</span>
        <select className="select" name="theme" defaultValue={theme} onChange={(e) => {
          const value = e.target.value
          const resolved = value === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : value
          document.documentElement.dataset.theme = resolved
          localStorage.setItem('axis-theme', value)
        }}><option value="system">System</option><option value="dark">Dark</option><option value="light">Light</option></select>
      </label>
      <label className="field"><span className="label">Timezone</span><input className="input" name="timezone" defaultValue={timezone} readOnly /></label>
      <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-secondary" disabled={pending}>{pending ? 'Saving…' : 'Save appearance'}</button></div>
      {state.message ? <p className="small muted" style={{ gridColumn: '1 / -1' }}>{state.message}</p> : null}
    </form>
  )
}
