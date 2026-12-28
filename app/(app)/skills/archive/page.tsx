import Link from 'next/link'
import { getArchive } from '@/lib/data'
import { dateLabel } from '@/lib/format'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Archive' }

export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ q?: string; domain?: string; tier?: string }> }) {
  const params = await searchParams
  const q = params.q ?? ''
  const domain = params.domain ?? ''
  const tier = params.tier ?? ''
  const tasks = await getArchive(q, domain, tier)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/skills" className="small muted">← Skills</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Archive</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 360 }}>Every completed build carries its proof link and note. Search the whole record.</p>
      </header>

      <form className="card" method="get">
        <div className="form-grid two">
          <label className="field"><span className="label">Search</span><input className="input" name="q" defaultValue={q} placeholder="title, note, or go-deeper tag" /></label>
          <div className="row" style={{ alignItems: 'end' }}>
            <label className="field"><span className="label">Track</span>
              <select className="select" name="domain" defaultValue={domain}>
                <option value="">All</option><option value="hld">HLD</option><option value="linux">Linux</option><option value="ai_agents">AI Agents</option>
              </select>
            </label>
            <label className="field" style={{ width: 110 }}><span className="label">Tier</span>
              <select className="select" name="tier" defaultValue={tier}><option value="">All</option><option value="1">T1</option><option value="2">T2</option><option value="3">T3</option></select>
            </label>
            <button className="btn btn-secondary">Filter</button>
          </div>
        </div>
      </form>

      {tasks.length === 0 ? (
        <div className="empty"><div className="empty-title">{q ? `No completed builds match “${q}”.` : 'No completed builds yet.'}</div><p>Completion needs a proof link and a 120-character note. The archive is the record.</p></div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {tasks.map((t) => (
            <article key={t.id} className="card">
              <div className="row-between">
                <div className="row wrap"><span className="tag accent">{t.domain}</span><span className="tag">T{t.tier}</span><span className="small muted">{t.completed_at ? dateLabel(t.completed_at.slice(0, 10), true) : ''}</span></div>
                <a className="small muted" href={t.proof_url ?? '#'} target="_blank" rel="noreferrer">Proof ↗</a>
              </div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t.title}</h2>
              <p className="small muted" style={{ marginTop: 4 }}>{t.implementation_goal}</p>
              {t.learning_note ? <p style={{ marginTop: 8, maxWidth: '72ch' }}>{t.learning_note}</p> : null}
              {t.go_deeper_tag ? <div className="row" style={{ marginTop: 8 }}><span className="tag">Go deeper</span><span className="small muted">{t.go_deeper_tag}</span></div> : null}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
