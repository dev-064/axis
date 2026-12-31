import Link from 'next/link'
import { getSkills } from '@/lib/data'
import { buildRefillPrompt, stageOf, SKILL_DOMAINS, TRACKS, LINUX_GOAL, type SkillDomain } from '@/lib/domain/skills'
import { RefillPanel, SelectTask } from '@/components/skill-actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Queue' }

export default async function QueuePage() {
  const { tasks, queued, counts } = await getSkills()
  const stages = Object.fromEntries(SKILL_DOMAINS.map((d) => [d, stageOf(tasks, d)])) as Record<string, number>
  const prompts = Object.fromEntries(SKILL_DOMAINS.map((d) => [d, buildRefillPrompt(d, tasks, 3, 90)])) as Record<string, string>
  const countOf = (d: SkillDomain) => counts[d] ?? 0
  const low = SKILL_DOMAINS.filter((d) => countOf(d) < 5)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/skills" className="small muted">← Skills</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Queue</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 360 }}>Three tracks, three separate curricula. Everything above eight goes inline — refill only when a track runs dry.</p>
      </header>

      {low.length ? (
        <div className="toast-inline" role="status">
          Refill needed: {low.map((d) => `${TRACKS[d].name} ${countOf(d)}`).join(' · ')}. Keep each track above five.
        </div>
      ) : null}

      {SKILL_DOMAINS.map((d) => {
        const track = TRACKS[d]
        const current = stages[d] ?? 1
        const stage = track.stages[current - 1]!
        return (
          <section key={d} id={d} style={{ borderTop: '1px solid var(--border)', paddingTop: 18, marginTop: 8 }}>
            <div className="section-head">
              <h2 className="section-title">{track.name}</h2>
              <span className="small muted">{countOf(d)} queued · {track.unit} {current} of {track.stages.length}</span>
            </div>
            <p className="small muted" style={{ maxWidth: 720 }}>{track.model}</p>
            {d === 'linux' ? <p className="small muted" style={{ maxWidth: 720, marginTop: 4 }}>Goal: {LINUX_GOAL}</p> : null}

            <div className="row wrap" style={{ marginTop: 10 }}>
              {track.stages.map((s) => (
                <span key={s.index} className={s.index === current ? 'tag accent' : 'tag'} title={s.title}>
                  {s.index}. {s.title}
                </span>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <div className="eyebrow">Now: {track.unit} {current}</div>
              <div className="list-title" style={{ marginTop: 2 }}>{stage.title}</div>
              <p className="small muted" style={{ maxWidth: 720, marginTop: 2 }}>{stage.summary}</p>
              <ol className="small muted" style={{ marginTop: 8, maxWidth: 760, listStyle: 'decimal', paddingLeft: 20 }}>
                {stage.steps.map((step, i) => <li key={i} style={{ padding: '2px 0' }}>{step}</li>)}
              </ol>
            </div>

            <div style={{ marginTop: 14 }}>
              <RefillPanel domain={d} prompts={prompts} stages={stages} fixed />
            </div>
          </section>
        )
      })}

      <section style={{ borderTop: '1px solid var(--border)', paddingTop: 18, marginTop: 18 }}>
        <div className="section-head"><h2 className="section-title">Queued</h2><span className="small muted">{queued.length}</span></div>
        {queued.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">Queue empty.</div><p>Copy a refill prompt above, paste the JSON back, and validate it.</p></div>
        ) : (
          <div className="list" style={{ marginTop: 8 }}>
            {queued.map((t) => (
              <div key={t.id} className="list-row">
                <div className="list-main">
                  <div className="row wrap"><span className="tag accent">{TRACKS[t.domain as SkillDomain]?.name ?? t.domain}</span><span className="tag">T{t.tier}</span><span className="tag">{t.estimated_minutes} min</span></div>
                  <div className="list-title" style={{ marginTop: 4 }}>{t.title}</div>
                  <div className="small muted">{t.implementation_goal}</div>
                  {t.reference_url ? (
                    <a className="small muted wrap-anywhere" href={t.reference_url} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: 6 }}>Read: {t.reference_url}</a>
                  ) : (
                    <div className="small muted" style={{ marginTop: 6 }}>No reference link yet.</div>
                  )}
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
