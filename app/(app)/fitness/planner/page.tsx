import Link from 'next/link'
import { getFitness } from '@/lib/data'
import { addDays, todayLocal, weekStartOf } from '@/lib/domain/dates'
import { dateLabel } from '@/lib/format'
import { PlannerGrid } from '@/components/planner-grid'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Planner' }

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const params = await searchParams
  const today = todayLocal()
  const current = weekStartOf(today)
  const requested = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? weekStartOf(params.week) : current
  const fitness = await getFitness(today)
  const planByDay: Record<number, string[]> = {}
  for (const p of fitness.plan) (planByDay[p.day_of_week] ??= []).push(p.slot)
  const next = addDays(current, 7)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <Link href="/fitness" className="small muted">← Fitness</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>Week planner</h1>
          <p className="page-sub" style={{ marginTop: 4 }}>{dateLabel(requested)} → {dateLabel(addDays(requested, 6), true)}</p>
        </div>
        <div className="row wrap">
          <Link className="btn btn-ghost btn-sm" href={`/fitness/planner?week=${current}`}>This week</Link>
          <Link className="btn btn-primary btn-sm" href={`/fitness/planner?week=${next}`}>Plan next week</Link>
        </div>
      </header>

      <PlannerGrid weekStart={requested} initial={planByDay} />

      <section className="card">
        <h2 className="section-title">How slots resolve</h2>
        <p className="small muted" style={{ marginTop: 6 }}>Gym Upper / Lower and run types are plans, not guarantees. Home checks every slot you picked against today’s synced workout and run, then labels the day Match, Partial, Unplanned, Rest, or Not planned.</p>
      </section>
    </div>
  )
}
