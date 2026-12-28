import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { syncLyfta } from '@/lib/integrations/lyfta'

export const runtime = 'nodejs'
export const maxDuration = 60

function authorized(request: NextRequest) {
  const expected = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (!expected) return false
  return header === `Bearer ${expected}`
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 401 })
  const service = createServiceClient()
  const { data: running } = await service.from('sync_runs').select('id,started_at').eq('source', 'lyfta').eq('status', 'running').gte('started_at', new Date(Date.now() - 10 * 60_000).toISOString()).limit(1).maybeSingle()
  if (running) return NextResponse.json({ ok: true, skipped: 'in_flight' })
  try {
    const result = await syncLyfta('cron')
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'sync failed' }, { status: 502 })
  }
}
