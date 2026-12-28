import Link from 'next/link'
import { getFitness } from '@/lib/data'
import { todayLocal } from '@/lib/domain/dates'
import { dateLabel, duration, km, pace } from '@/lib/format'
import { RunForm } from '@/components/run-form'
import { DeleteRun } from '@/components/run-row-actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Runs' }

export default async function RunsPage() {
  const today = todayLocal()
  const fitness = await getFitness(today)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/fitness" className="small muted">← Fitness</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Runs</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 340 }}>A ten-second log. Pace is computed; the 10K and half estimates come from recent efforts.</p>
      </header>

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 14 }}>Log a run</h2>
        <RunForm />
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">Last 8 weeks</h2><span className="small muted">{fitness.runs.length} runs</span></div>
        {fitness.runs.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No runs yet.</div><p>The first one is the hardest to type. After that it is ten seconds.</p></div>
        ) : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead><tr><th>Date</th><th className="right">Distance</th><th className="right">Duration</th><th className="right">Pace</th><th>Kind</th><th /></tr></thead>
              <tbody>
                {fitness.runs.map((r) => (
                  <tr key={r.id}>
                    <td>{dateLabel(r.local_date, true)}</td>
                    <td className="right mono">{km(r.distance_km)}</td>
                    <td className="right mono">{duration(r.duration_s)}</td>
                    <td className="right mono">{pace(r.avg_pace_s_per_km)}</td>
                    <td>{r.kind ?? '—'}</td>
                    <td style={{ width: 52 }}><DeleteRun id={r.id} label={`${dateLabel(r.local_date)}, ${km(r.distance_km)}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
