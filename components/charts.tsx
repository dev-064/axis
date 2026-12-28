import { clamp } from '@/lib/format'

export function ProgressBar({ pct, expectedPct = 0, danger = false, label }: { pct: number; expectedPct?: number; danger?: boolean; label: string }) {
  const width = clamp(pct * 100, 0, 100)
  return (
    <div className="bar" role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`bar-fill ${danger ? 'danger' : ''}`} style={{ width: `${width}%` }} />
      {expectedPct > 0 && expectedPct < 1 ? <span className="bar-tick" style={{ left: `${clamp(expectedPct * 100, 0, 100)}%` }} aria-hidden /> : null}
    </div>
  )
}

export function Sparkline({ values, label }: { values: number[]; label: string }) {
  const clean = values.filter((v) => Number.isFinite(v))
  if (clean.length < 2) return <div className="small muted">Not enough data</div>
  const max = Math.max(...clean); const min = Math.min(...clean)
  const points = clean.map((v, i) => {
    const x = (i / (clean.length - 1)) * 100
    const y = 28 - ((v - min) / Math.max(1, max - min)) * 24
    return `${x},${y}`
  }).join(' ')
  return (
    <svg viewBox="0 0 100 32" width="100%" height="32" role="img" aria-label={label} preserveAspectRatio="none">
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle cx="100" cy={28 - ((clean[clean.length - 1]! - min) / Math.max(1, max - min)) * 24} r="2.5" fill="var(--accent)" />
    </svg>
  )
}
