import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getHabitDetail } from '@/lib/data'
import { todayLocal } from '@/lib/domain/dates'
import { dateLabel } from '@/lib/format'
import { BackfillForm, HabitEditor } from '@/components/habit-forms'
import { Heatmap } from '@/components/heatmap'

export const dynamic = 'force-dynamic'

export default async function HabitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const today = todayLocal()
  const habit = await getHabitDetail(id, today)
  if (!habit) notFound()
  const adherence = habit.logs.filter((l) => l.status !== 'skipped')
  const done = adherence.filter((l) => l.status === 'done').length
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/habits" className="small muted">← Habits</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>{habit.emoji ? `${habit.emoji} ` : ''}{habit.name}</h1>
        </div>
        <div className="row">
          <span className="tag success">Streak {habit.current_streak}</span>
          <span className="tag">Longest {habit.longest_streak}</span>
          <span className="tag">{adherence.length ? Math.round((done / adherence.length) * 100) : 0}% adherence</span>
        </div>
      </header>

      <section>
        <div className="section-head"><h2 className="section-title">Last 53 weeks</h2><span className="small muted">{dateLabel(today, true)}</span></div>
        <div style={{ marginTop: 14 }}><Heatmap logs={habit.logs} label={`${habit.name} heatmap`} /></div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 12 }}>Edit habit</h2>
        <HabitEditor habit={habit} />
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 4 }}>Backfill</h2>
        <p className="small muted" style={{ marginBottom: 12 }}>Last 365 days. Saving recomputes the streak.</p>
        <BackfillForm habitId={habit.id} date={today} />
      </section>
    </div>
  )
}
