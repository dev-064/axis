import Link from 'next/link'
import { getSkills } from '@/lib/data'
import { buildRefillPrompt } from '@/lib/domain/skills'
import { RefillPanel, SelectTask } from '@/components/skill-actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Queue' }

const domainLabels: Record<string, string> = { hld: 'HLD & real systems', linux: 'Linux internals', ai_agents: 'Agentic systems' }

export default async function QueuePage() {
  const { tasks, queued, counts } = await getSkills()
  const prompts = Object.fromEntries(
    (['hld', 'linux', 'ai_agents'] as const).map((d) => [d, buildRefillPrompt(d, tasks.filter((t) => t.domain === d), 3, 90)]),
  )
  const low = Object.entries(counts).filter(([, n]) => n < 5)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/skills" className="small muted">← Skills</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Queue</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 360 }}>Five queued per track is the floor. Import only after the validator agrees.</p>
      </header>

      {low.length ? (
        <div className="toast-inline" role="status">
          Refill needed: {low.map(([d, n]) => `${d.toUpperCase()} ${n}`).join(' · ')}. Keep each track above five.
        </div>
      ) : null}

      <div className="grid-3">
        {(['hld', 'linux', 'ai_agents'] as const).map((key) => (
          <div key={key} id={key} className="card">
            <div className="metric-label">{domainLabels[key]}</div>
            <div className="metric-l" style={{ marginTop: 8 }}>{counts[key]}</div>
            <div className="small muted">queued</div>
          </div>
        ))}
      </div>

      <RefillPanel domain="hld" prompts={prompts} />

      <section>
        <div className="section-head"><h2 className="section-title">Queued</h2><span className="small muted">{queued.length}</span></div>
        {queued.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">Queue empty.</div><p>Copy a refill prompt above, paste the JSON back, and validate it.</p></div>
        ) : (
          <div className="list" style={{ marginTop: 8 }}>
            {queued.map((t) => (
              <div key={t.id} className="list-row">
                <div className="list-main">
                  <div className="row wrap"><span className="tag accent">{domainLabels[t.domain]}</span><span className="tag">T{t.tier}</span><span className="tag">{t.estimated_minutes} min</span></div>
                  <div className="list-title" style={{ marginTop: 4 }}>{t.title}</div>
                  <div className="small muted">{t.implementation_goal}</div>
                </div>
                <SelectTask id={t.id} label="Select" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
