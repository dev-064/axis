import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Shell } from '@/components/shell'
import { dateLabel, isStale, relativeAge } from '@/lib/format'
import { todayLocal } from '@/lib/domain/dates'

function dateLine(date: string) {
  return dateLabel(date).replace(',', '')
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: last } = await supabase
    .from('sync_runs')
    .select('finished_at,status')
    .eq('source', 'lyfta')
    .eq('status', 'ok')
    .order('finished_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const finished = (last as { finished_at?: string | null } | null)?.finished_at ?? null
  const syncState: 'ok' | 'stale' | 'error' = isStale(finished) ? 'stale' : 'ok'
  const syncLabel = finished ? `synced ${relativeAge(finished)}` : 'not synced'

  return (
    <Shell dateLine={dateLine(todayLocal())} syncLabel={syncLabel} syncState={syncState}>
      {children}
    </Shell>
  )
}
