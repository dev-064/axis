import Link from 'next/link'
import { Lock } from 'lucide-react'
import { getCP } from '@/lib/data'
import { relativeAge } from '@/lib/format'
import { SyncButton } from '@/components/sync-button'
import { ProblemSection } from '@/components/problem-section'
import { ContestForm } from '@/components/contest-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Competitive programming' }

export default async function CPPage() {
  const cp = await getCP()
  const pctSolved = cp.total ? Math.round((cp.solved / cp.total) * 100) : 0
  const bottlenecks = new Map<string, number>()
  for (const c of cp.contests) if (c.bottleneck_tag) bottlenecks.set(c.bottleneck_tag, (bottlenecks.get(c.bottleneck_tag) ?? 0) + 1)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">CSES · stage 1</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Competitive programming</h1>
        </div>
        <div className="row wrap">
          <span className="small muted">{cp.lastSync?.finished_at ? `Last synced ${relativeAge(cp.lastSync.finished_at)}` : 'Never synced'}</span>
          <SyncButton source="cses" />
        </div>
      </header>

      <div className="grid-3">
        <div className="card"><div className="metric-label">Solved</div><div className="metric-l" style={{ marginTop: 8 }}>{cp.solved} / {cp.total || '—'}</div><div className="small muted">{pctSolved}% of the set</div></div>
        <div className="card"><div className="metric-label">Core sections</div><div className="metric-l" style={{ marginTop: 8 }}>{cp.coreComplete} / 6</div><div className="small muted">Stage 2 gate is soft</div></div>
        <div className="card"><div className="metric-label">Contests</div><div className="metric-l" style={{ marginTop: 8 }}>{cp.contests.length}</div><div className="small muted">Bottlenecks roll up below</div></div>
      </div>

      {cp.total === 0 ? (
        <div className="empty">
          <div className="empty-title">No problem registry yet.</div>
          <p>Press Sync CSES once. It logs in, fetches one page, and seeds the ~400 problems with their solved state.</p>
          <SyncButton source="cses" />
        </div>
      ) : (
        <section>
          <div className="section-head"><h2 className="section-title">Sections</h2><span className="small muted">{cp.sections.length}</span></div>
          <div className="stack" style={{ marginTop: 8, gap: 2 }}>
            {cp.sections.map((s) => (
              <ProblemSection key={s.name} name={s.name} total={s.total} solved={s.solved} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-head"><h2 className="section-title">Stage 2 · contest log</h2><span className="small muted"><Lock size={12} aria-hidden /> core sections {cp.coreComplete} of 6</span></div>
        {cp.coreComplete < 6 ? <p className="small muted" style={{ marginTop: 8 }}>Core CSES sections are not complete. The gate is a nudge, never a block: log what you actually have.</p> : null}
        <div className="card" style={{ marginTop: 12 }}><ContestForm /></div>
        {cp.contests.length === 0 ? <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No contests logged.</div><p>A contest that happened is data even when it went badly.</p></div> : (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead><tr><th>Date</th><th>Contest</th><th className="right">Solved</th><th className="right">Upsolved</th><th>Bottleneck</th><th className="right">Rating Δ</th></tr></thead>
              <tbody>{cp.contests.map((c) => <tr key={c.id}><td>{c.local_date}</td><td>{c.contest_name}</td><td className="right mono">{c.solved_in_contest}</td><td className="right mono">{c.upsolved}</td><td>{c.bottleneck_tag ?? c.primary_bottleneck ?? '—'}</td><td className="right mono">{c.rating_delta === null ? '—' : c.rating_delta > 0 ? `+${c.rating_delta}` : c.rating_delta}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        {bottlenecks.size ? <div className="row wrap" style={{ marginTop: 12 }}>{[...bottlenecks.entries()].sort((a, b) => b[1] - a[1]).map(([tag, n]) => <span key={tag} className="tag">{tag} · {n}</span>)}</div> : null}
      </section>

      <p className="small muted">Sync is manual by contract. A three-week-old timestamp is a legitimate state; manual tagging always works.</p>
    </div>
  )
}
