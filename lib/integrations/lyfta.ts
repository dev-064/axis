import { createServiceClient } from '@/lib/supabase/service'
import { addDays, localDateOf, todayLocal } from '@/lib/domain/dates'
import { e1rmOf, toNum } from '@/lib/domain/e1rm'
import { liftKeyForName } from '@/lib/domain/lifts'

type LyftaSet = {
  id?: string; weight?: string | number | null; reps?: string | number | null; rir?: string | number | null
  distance?: string | number | null; duration?: string | number | null; set_type_id?: string | number | null
  is_completed?: boolean | null
}
type LyftaExercise = { exercise_id: number; excercise_name?: string; exercise_name?: string; sets?: LyftaSet[] }
type LyftaWorkout = {
  id: number; title?: string | null; workout_perform_date: string; body_weight?: string | number | null
  total_volume?: string | number | null; exercises?: LyftaExercise[]
}

const API = 'https://my.lyfta.app/api/v1/workouts'

function num(value: unknown): number | null {
  return toNum(value)
}

async function getPage(from: string, to: string, page: number) {
  const key = process.env.LYFTA_API_KEY
  if (!key) throw new Error('LYFTA_API_KEY is missing')
  const url = `${API}?from=${from}&to=${to}&limit=100&page=${page}`
  let last: Error | null = null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000) })
      if (res.status === 429 || res.status >= 500) throw new Error(`Lyfta returned ${res.status}`)
      if (!res.ok) throw new Error(`Lyfta rejected the request (${res.status})`)
      const body = await res.json() as { status?: boolean; workouts?: LyftaWorkout[]; total_pages?: number }
      if (body.status !== true || !Array.isArray(body.workouts)) throw new Error('Lyfta response shape was not recognised')
      return { workouts: body.workouts, totalPages: Number(body.total_pages ?? 1) }
    } catch (err) {
      last = err instanceof Error ? err : new Error('Lyfta request failed')
      if (attempt < 2) await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt))
    }
  }
  throw last ?? new Error('Lyfta request failed')
}

export async function syncLyfta(trigger: 'cron' | 'manual') {
  const service = createServiceClient()
  const today = todayLocal()
  const from = addDays(today, -3)
  const { data: run, error: runError } = await service.from('sync_runs').insert({
    source: 'lyfta', trigger, window_from: from, window_to: today, status: 'running',
  }).select('id').single()
  if (runError || !run) throw new Error('Could not open a sync run')
  const runId = (run as { id: string }).id
  let fetched = 0; let inserted = 0; let updated = 0
  try {
    const first = await getPage(from, today, 1)
    const pages = Math.max(1, first.totalPages)
    const workouts = [...first.workouts]
    for (let p = 2; p <= pages; p += 1) {
      await new Promise((r) => setTimeout(r, 1100))
      const next = await getPage(from, today, p)
      workouts.push(...next.workouts)
    }
    fetched = workouts.length

    for (const workout of workouts) {
      const performedAt = new Date(workout.workout_perform_date.includes('T') ? workout.workout_perform_date : `${workout.workout_perform_date.replace(' ', 'T')}Z`)
      if (Number.isNaN(performedAt.getTime())) continue
      const localDate = localDateOf(performedAt)
      const { data: existing } = await service.from('gym_workouts').select('id').eq('source', 'lyfta').eq('external_id', workout.id).maybeSingle()
      const payload = {
        source: 'lyfta', external_id: workout.id, performed_at: performedAt.toISOString(), local_date: localDate,
        title: workout.title ?? null, body_weight: num(workout.body_weight), total_volume: num(workout.total_volume), raw: workout,
      }
      const upsert = await service.from('gym_workouts').upsert(payload, { onConflict: 'source,external_id' }).select('id').single()
      if (upsert.error) throw new Error(upsert.error.message)
      const workoutId = (upsert.data as { id: string }).id
      if (existing) updated += 1; else inserted += 1

      await service.from('gym_sets').delete().eq('workout_id', workoutId)
      const sets: Record<string, unknown>[] = []
      for (const exercise of workout.exercises ?? []) {
        const exName = exercise.excercise_name ?? exercise.exercise_name ?? 'Unknown exercise'
        await service.from('exercises').upsert({ exercise_id: exercise.exercise_id, name: exName, lift_key: liftKeyForName(exName) }, { onConflict: 'exercise_id' })
        ;(exercise.sets ?? []).forEach((set, index) => {
          const completed = set.is_completed !== false
          sets.push({
            workout_id: workoutId, exercise_id: exercise.exercise_id, exercise_name: exName, set_index: index,
            weight: num(set.weight), reps: num(set.reps), rir: num(set.rir), distance_m: num(set.distance),
            duration_s: num(set.duration), set_type_id: set.set_type_id != null ? String(set.set_type_id) : null,
            is_completed: completed, e1rm: e1rmOf({ weight: set.weight, reps: set.reps, is_completed: completed }),
          })
        })
      }
      if (sets.length) {
        const ins = await service.from('gym_sets').insert(sets)
        if (ins.error) throw new Error(ins.error.message)
      }
    }

    await service.from('sync_runs').update({ fetched, inserted, updated, status: 'ok', finished_at: new Date().toISOString() }).eq('id', runId)
    const key = process.env.LYFTA_API_KEY
    if (key) await service.from('settings').update({ lyfta_key_last4: key.slice(-4) }).eq('id', 1)
    return { fetched, inserted, updated, runId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lyfta sync failed'
    await service.from('sync_runs').update({ fetched, inserted, updated, status: 'error', error: message.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', runId)
    throw new Error(message)
  }
}
