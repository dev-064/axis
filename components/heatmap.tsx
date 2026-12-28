import { addDays, todayLocal, weekStartOf } from '@/lib/domain/dates'
import { dateLabel } from '@/lib/format'

export function Heatmap({ logs, weeks = 53, label }: { logs: { local_date: string; status: string }[]; weeks?: number; label: string }) {
  const map = new Map(logs.map((l) => [l.local_date, l.status]))
  const end = weekStartOf(todayLocal())
  const start = addDays(end, -(weeks - 1) * 7)
  const columns: string[][] = []
  for (let w = 0; w < weeks; w += 1) {
    const col: string[] = []
    for (let d = 0; d < 7; d += 1) col.push(addDays(start, w * 7 + d))
    columns.push(col)
  }
  return (
    <div>
      <div className="heatmap" role="img" aria-label={label}>
        {columns.map((col) => (
          <div className="hm-col" key={col[0]}>
            {col.map((day) => {
              const status = map.get(day)
              return <span key={day} className={`hm-cell ${status ?? ''}`} title={`${dateLabel(day, true)} · ${status ?? 'unset'}`} role="img" aria-label={`${dateLabel(day, true)}, ${status ?? 'unset'}`} />
            })}
          </div>
        ))}
      </div>
      <div className="legend" style={{ marginTop: 8 }}>
        <span><i /> unset</span><span><i style={{ background: 'var(--success)', borderColor: 'var(--success)' }} /> done</span>
        <span><i style={{ background: 'color-mix(in oklab, var(--danger) 35%, transparent)' }} /> missed</span>
        <span><i style={{ background: 'repeating-linear-gradient(45deg, transparent, transparent 2px, var(--border-strong) 2px, var(--border-strong) 3px)' }} /> skipped</span>
      </div>
    </div>
  )
}
