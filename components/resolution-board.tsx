'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ArrowUpRight, Target } from 'lucide-react'
import type { GoalMetric } from '@/lib/data'
import { METRICS, type MetricKey } from '@/lib/domain/metrics'
import { formatGoalValue, GOAL_GROUP_ORDER, remainingLabel } from '@/lib/domain/goals'

type Board = {
  metrics: GoalMetric[]
  score: number
  setCount: number
  total: number
  nextKey: string | null
  groups: string[]
}

export function ResolutionBoard({ metrics, score, setCount, total, nextKey }: Board) {
  const [filter, setFilter] = useState('All')
  const [open, setOpen] = useState<string | null>(null)
  const [displayScore, setDisplayScore] = useState(0)
  const ringRef = useRef<SVGCircleElement>(null)
  const shown = filter === 'All' ? metrics : metrics.filter((m) => m.group === filter)
  const next = metrics.find((m) => m.key === nextKey) ?? null
  const filters = ['All', ...GOAL_GROUP_ORDER]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const frame = requestAnimationFrame(() => setDisplayScore(score))
      return () => cancelAnimationFrame(frame)
    }
    const value = { n: 0 }
    const tween = gsap.to(value, {
      n: score, duration: 1.15, ease: 'power3.out',
      onUpdate: () => setDisplayScore(Math.round(value.n)),
    })
    return () => { tween.kill() }
  }, [score])

  useEffect(() => {
    const circle = ringRef.current
    if (!circle) return
    const circumference = Number(circle.getAttribute('data-circumference'))
    circle.style.strokeDashoffset = String(circumference * (1 - Math.min(100, score) / 100))
  }, [score])

  return (
    <div className="page resolution-page">
      <header className="page-head">
        <div>
          <div className="eyebrow">One year, fifteen numbers</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>2027 resolutions</h1>
        </div>
        <Link className="btn btn-primary" href="/settings#targets"><Target size={15} aria-hidden /> Set the year</Link>
      </header>

      <section className="resolution-hero glass-panel">
        <div className="resolution-ring-wrap">
          <svg className="resolution-ring" viewBox="0 0 120 120" role="img" aria-label={`${score}% of 2027 targets complete`}>
            <circle className="ring-track" cx="60" cy="60" r="50" />
            <circle
              ref={ringRef}
              className="ring-value"
              cx="60" cy="60" r="50"
              data-circumference={String(2 * Math.PI * 50)}
              style={{ strokeDasharray: 2 * Math.PI * 50, strokeDashoffset: 2 * Math.PI * 50 }}
            />
          </svg>
          <span className="resolution-score mono">{displayScore}<small>%</small></span>
        </div>
        <div className="resolution-hero-copy">
          <div className="eyebrow">Year completion</div>
          <h2>{setCount ? `${setCount} of ${total} resolutions have a number.` : 'The year is not written yet.'}</h2>
          <p>{setCount ? 'This is the average distance to every target you set. Change a target and the year changes with it.' : 'Set the numbers first. A dashboard without a denominator is decoration.'}</p>
          {next ? (
            <div className="resolution-focus">
              <span className="small muted">Furthest from closed</span>
              <strong>{next.label} · {remainingLabel(next)}</strong>
            </div>
          ) : null}
        </div>
        <div className="resolution-hero-meta mono">
          <span>{setCount} set</span>
          <span>{total - setCount} unset</span>
          <span>31 Dec 2027</span>
        </div>
      </section>

      <div className="resolution-tabs" role="tablist" aria-label="Resolution groups">
        {filters.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>

      <div className="resolution-grid">
        {shown.map((m) => {
          const hint = METRICS[m.key as MetricKey]?.hint ?? ''
          const isOpen = open === m.key
          return (
            <article key={m.key} className={`resolution-card tone-${m.tone} ${isOpen ? 'open' : ''}`}>
              <button className="resolution-card-main" onClick={() => setOpen(isOpen ? null : m.key)} aria-expanded={isOpen}>
                <MiniRing pct={m.pct} />
                <div className="resolution-card-copy">
                  <span className="resolution-group">{m.group}</span>
                  <h3>{m.label}</h3>
                  <div className="resolution-card-values">
                    <span className="resolution-current mono">{formatGoalValue(m.unit, m.current)}</span>
                    <span className="resolution-target mono">of {m.target === null ? '—' : formatGoalValue(m.unit, m.target)}</span>
                  </div>
                </div>
                <span className={`resolution-remaining ${m.over ? 'over' : ''}`}>{m.target === null ? 'Set target' : remainingLabel(m)}</span>
              </button>
              {isOpen ? (
                <div className="resolution-detail">
                  <p>{hint}</p>
                  <div className="row-between">
                    <span className="mono small">{m.pct ? `${Math.round(m.pct)}%` : 'not started'}</span>
                    <Link className="small" href={m.href}>Change target <ArrowUpRight size={13} aria-hidden /></Link>
                  </div>
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </div>
  )
}

function MiniRing({ pct }: { pct: number }) {
  const radius = 20
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(100, Math.max(0, pct)) / 100)
  return (
    <svg className="mini-ring" viewBox="0 0 48 48" aria-hidden>
      <circle className="mini-track" cx="24" cy="24" r={radius} />
      <circle className="mini-value" cx="24" cy="24" r={radius} style={{ strokeDasharray: circumference, strokeDashoffset: offset }} />
    </svg>
  )
}
