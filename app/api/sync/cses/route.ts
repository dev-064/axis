import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { syncCses } from '@/lib/integrations/cses'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  const service = createServiceClient()
  const { data: running } = await service.from('sync_runs').select('id').eq('source', 'cses').eq('status', 'running').gte('started_at', new Date(Date.now() - 10 * 60_000).toISOString()).limit(1).maybeSingle()
  if (running) return NextResponse.json({ ok: false, error: 'A CSES sync is already running.' }, { status: 409 })
  try {
    const result = await syncCses()
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'sync failed' }, { status: 502 })
  }
}
