'use client'

import { useState, useTransition } from 'react'
import { Check, Copy, Upload } from 'lucide-react'
import { importSkillTasks, selectTask, skipTask, type ActionResult } from '@/app/actions'

export function SelectTask({ id, label = 'Select tonight’s build' }: { id: string; label?: string }) {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div>
      <button className="btn btn-primary" disabled={pending} onClick={() => start(async () => {
        const r = await selectTask(id); setMessage(r.ok ? 'Selected.' : r.message)
      })}>{pending ? 'Selecting…' : label}</button>
      {message ? <p className={message === 'Selected.' ? 'small muted' : 'form-error'} style={{ marginTop: 8 }}>{message}</p> : null}
    </div>
  )
}

export function SkipTask({ id }: { id: string }) {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div>
      <button className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => {
        const r = await skipTask(id); setMessage(r.ok ? 'Skipped.' : r.message)
      })}>{pending ? 'Skipping…' : 'Skip'}</button>
      {message ? <span className="small muted">{message}</span> : null}
    </div>
  )
}

export function RefillPanel({ domain, prompts, stages, fixed = false, defaultTier = 3, defaultMinutes = 90 }: {
  domain: string; prompts: Record<string, string>; stages?: Record<string, number>; fixed?: boolean; defaultTier?: number; defaultMinutes?: number
}) {
  const [track, setTrack] = useState(domain)
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [previewed, setPreviewed] = useState(false)
  const [pending, start] = useTransition()
  const [state, setState] = useState<ActionResult<{ inserted: number; duplicates: number; invalid: number; candidates: number; rows: { title: string; slug: string; reason?: string; reference_url?: string | null; reference_status?: string }[] }> | null>(null)
  const candidateCount = state?.ok ? (state.data?.candidates ?? 0) : 0

  async function copy() {
    await navigator.clipboard.writeText(prompts[track] ?? prompts[domain] ?? '')
    setCopied(true); setTimeout(() => setCopied(false), 1800)
  }

  function run() {
    start(async () => {
      const mode = previewed ? 'commit' : 'preview'
      const res = await importSkillTasks(track as 'hld' | 'linux' | 'ai_agents', text, mode)
      setState(res)
      setPreviewed(res.ok && mode === 'preview' && (res.data?.candidates ?? 0) > 0)
    })
  }

  return (
    <div className="card">
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2 className="section-title">Refill this track</h2>
        <span className="small muted">No API key</span>
      </div>
      <p className="small muted" style={{ marginBottom: 12 }}>
        Copy the prompt into any web LLM, then paste the JSON array back. Nothing inserts until validation passes.
      </p>
      <div className="row wrap" style={{ marginBottom: 12 }}>
        {fixed ? null : (
          <label className="field" style={{ minWidth: 140 }}>
            <span className="label">Track</span>
            <select className="select" value={track} onChange={(e) => { setTrack(e.target.value); setPreviewed(false); setState(null) }}>
              <option value="hld">HLD</option><option value="linux">Linux</option><option value="ai_agents">AI Agents</option>
            </select>
          </label>
        )}
        <div className="field"><span className="label">Target</span><span className="chip">Stage {stages?.[track] ?? 1} · Tier ≤ {defaultTier} · {defaultMinutes} min</span></div>
        <button type="button" className="btn btn-secondary" onClick={copy} style={{ alignSelf: 'end' }}>
          {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}{copied ? 'Copied' : 'Copy prompt'}
        </button>
      </div>
      <label className="field">
        <span className="label">Paste returned JSON</span>
        <textarea className="textarea" value={text} onChange={(e) => { setText(e.target.value); setPreviewed(false); setState(null) }} placeholder='[{"topic_slug":"…","tier":1,…}]' />
      </label>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn btn-primary" disabled={pending || !text.trim() || (previewed && candidateCount === 0)} onClick={run}>
          <Upload size={15} aria-hidden />{pending ? 'Checking…' : previewed ? `Import ${candidateCount}` : 'Validate'}
        </button>
      </div>
      {state ? (
        <div style={{ marginTop: 12 }}>
          <p className={state.ok ? 'toast-inline' : 'form-error'}>{state.message}</p>
          {state.ok && state.data?.rows?.length ? (
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="table">
                <thead><tr><th>Title</th><th>Reference</th><th>Result</th></tr></thead>
                <tbody>{state.data.rows.map((r) => (
                  <tr key={r.slug}>
                    <td>{r.title}</td>
                    <td>
                      {r.reference_url ? (
                        <a className="mono small wrap-anywhere" href={r.reference_url} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
                          {r.reference_url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 52)}
                        </a>
                      ) : <span className="small muted">none</span>}
                      {r.reference_status && r.reference_status !== 'ok'
                        ? <span className="small muted">{r.reference_status === 'dead' ? 'unreachable' : r.reference_status === 'blocked' ? 'blocks checks' : 'unchecked'}</span>
                        : null}
                    </td>
                    <td>{r.reason ?? 'valid'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
