import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getHabitsPage } from '@/lib/data'
import { todayLocal } from '@/lib/domain/dates'
import { dateLabel } from '@/lib/format'
import { HabitCreate, HabitStateButtons } from '@/components/habit-forms'
import { Heatmap } from '@/components/heatmap'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Habits' }

export default async function HabitsPage() {
  const today = todayLocal()
  const habits = await getHabitsPage(today)
  const active = habits.filter((h) => h.state === 'active')
  const resting = habits.filter((h) => h.state !== 'active')
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Nightly check-in</div>
          <h1 className="page-title" style={{ marginTop: 4 }}>Habits</h1>
        </div>
        <p className="page-sub" style={{ maxWidth: 360 }}>One tap per habit. Skipped is neutral; missed breaks the streak.</p>
      </header>

      <section className="card">
        <div className="section-head" style={{ marginBottom: 14 }}><h2 className="section-title">Add a habit</h2><span className="small muted">Daily cadence</span></div>
        <HabitCreate />
      </section>

      <section>
        <div className="section-head"><h2 className="section-title">Active</h2><span className="small muted">{active.length}</span></div>
        {active.length === 0 ? <div className="empty" style={{ marginTop: 12 }}><div className="empty-title">No habits yet.</div><p>Add the first one above. The Home strip will pick it up immediately.</p></div> : (
          <div className="list" style={{ marginTop: 8 }}>
            {active.map((h) => (
              <div key={h.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div style={{ fontSize: 20, lineHeight: '28px', width: 28 }} aria-hidden>{h.emoji || '·'}</div>
                <div className="list-main">
                  <Link href={`/habits/${h.id}`} className="list-title">{h.name}</Link>
                  <span className="small muted">Streak {h.current_streak} · longest {h.longest_streak} · {h.done} done</span>
                  <div style={{ marginTop: 8 }}><Heatmap logs={h.logs.slice(-140)} weeks={20} label={`${h.name} last 20 weeks`} /></div>
                </div>
                <HabitStateButtons id={h.id} state={h.state} />
              </div>
            ))}
          </div>
        )}
      </section>

      {resting.length > 0 ? (
        <section>
          <div className="section-head"><h2 className="section-title">Paused & archived</h2><span className="small muted">{resting.length}</span></div>
          <div className="list" style={{ marginTop: 8 }}>
            {resting.map((h) => (
              <div key={h.id} className="list-row">
                <span style={{ width: 28 }} aria-hidden>{h.emoji || '·'}</span>
                <div className="list-main"><Link href={`/habits/${h.id}`} className="list-title">{h.name}</Link><span className="small muted">{h.state}</span></div>
                <HabitStateButtons id={h.id} state={h.state} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <p className="small muted">Date: {dateLabel(today, true)} · Home shows today only; backfill lives in a habit’s detail view.</p>
    </div>
  )
}
