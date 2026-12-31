import Link from 'next/link'
import { ArrowRight, BookOpen, Check, Clock3, Layers } from 'lucide-react'
import { getSkills } from '@/lib/data'
import { TRACKS, SKILL_DOMAINS } from '@/lib/domain/skills'
import { ProofForm } from '@/components/proof-form'
import { SelectTask, SkipTask } from '@/components/skill-actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Skills' }

const domainLabels: Record<string, string> = { hld: TRACKS.hld.name, linux: TRACKS.linux.name, ai_agents: TRACKS.ai_agents.name }

export default async function SkillsPage() {
  const { active, queued, completed, counts } = await getSkills()
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Proof engine</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Skills</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 360 }}>One active build. Completion needs a proof link and a learning note.</p>
      </header>

      <section className="band">
        <div className="eyebrow">Tonight’s build</div>
        {active ? (
          <>
            <div className="row wrap" style={{ marginTop: 8 }}>
              <span className="tag accent">{domainLabels[active.domain]}</span>
              <span className="tag">T{active.tier}</span>
              <span className="tag"><Clock3 size={12} aria-hidden /> {active.estimated_minutes} min</span>
              {active.swap_count > 0 ? <span className="mono small muted">swapped {active.swap_count}×</span> : null}
            </div>
            <h2 className="page-title" style={{ marginTop: 10, maxWidth: '24ch' }}>{active.title}</h2>
            <p className="page-sub" style={{ marginTop: 6 }}>{active.implementation_goal}</p>
            {active.reference_url ? <a className="small muted wrap-anywhere" href={active.reference_url} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: 8 }}>{active.reference_url}</a> : null}
            <div style={{ marginTop: 20, maxWidth: 680 }}><ProofForm taskId={active.id} /></div>
            <div style={{ marginTop: 12 }}><SkipTask id={active.id} /></div>
          </>
        ) : (
          <div className="empty" style={{ marginTop: 12 }}>
            <div className="empty-title">Nothing active.</div>
            <p>Pick the first queued task, or refill a track if the queue is empty.</p>
            <div className="row wrap">
              {queued[0] ? <SelectTask id={queued[0].id} /> : <Link className="btn btn-primary" href="/skills/queue">Refill queue</Link>}
              <Link className="btn btn-secondary" href="/skills/queue">Open queue</Link>
            </div>
          </div>
        )}
      </section>

      <div className="grid-3">
        {SKILL_DOMAINS.map((key) => (
          <Link key={key} href={`/skills/queue#${key}`} className="card" style={{ display: 'block' }}>
            <div className="row-between"><span className="metric-label">{domainLabels[key]}</span><Layers size={16} aria-hidden /></div>
            <div className="metric-l" style={{ marginTop: 10 }}>{counts[key]}</div>
            <div className="small muted">queued</div>
          </Link>
        ))}
      </div>

      <section className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
        <div className="row"><BookOpen size={16} aria-hidden /><span className="small muted">{completed.length} completed builds</span></div>
        <Link className="btn btn-ghost btn-sm" href="/skills/archive">Archive <ArrowRight size={14} aria-hidden /></Link>
      </section>
    </div>
  )
}
