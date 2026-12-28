'use client'

import { useState, useTransition } from 'react'
import { ChevronDown, ExternalLink } from 'lucide-react'
import { getSectionProblems } from '@/app/actions'
import { AttemptSelect } from './attempt-select'

type Problem = { id: string; title: string; url: string; status: string }

export function ProblemSection({ name, total, solved }: { name: string; total: number; solved: number }) {
  const [open, setOpen] = useState(false)
  const [problems, setProblems] = useState<Problem[] | null>(null)
  const [pending, start] = useTransition()
  const pct = total ? Math.round((solved / total) * 100) : 0

  function toggle() {
    const next = !open
    setOpen(next)
    if (next && problems === null) {
      start(async () => {
        const res = await getSectionProblems(name)
        setProblems(res.ok ? res.data ?? [] : [])
      })
    }
  }

  return (
    <div className="card-flat" style={{ padding: 0 }}>
      <button className="row" style={{ width: '100%', minHeight: 48, padding: '12px 14px', border: 0, background: 'transparent', textAlign: 'left' }} onClick={toggle} aria-expanded={open}>
        <ChevronDown size={15} aria-hidden style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined }} />
        <span className="list-title" style={{ flex: 1 }}>{name}</span>
        <span className="mono small">{solved} / {total}</span>
        <span className="tag">{pct === 100 ? '100%' : `${pct}%`}</span>
      </button>
      {open ? (
        <div style={{ padding: '0 14px 12px' }}>
          <div className="bar" style={{ marginBottom: 10 }}><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
          {pending && !problems ? <p className="small muted">Loading problems…</p> : null}
          <div className="list">
            {(problems ?? []).map((p) => (
              <div key={p.id} className="list-row" style={{ minHeight: 48 }}>
                <a href={p.url} target="_blank" rel="noreferrer" className="list-main"><span className="list-title">{p.title}</span><span className="small muted mono">{p.id}</span></a>
                <AttemptSelect problemId={p.id} status={p.status} />
                <a className="icon-btn" href={p.url} target="_blank" rel="noreferrer" aria-label="Open on CSES"><ExternalLink aria-hidden /></a>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
