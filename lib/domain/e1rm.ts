export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30)
}

export function e1rmOf(set: { weight?: number | string | null; reps?: number | string | null; is_completed?: boolean | null }): number | null {
  const weight = toNum(set.weight)
  const reps = toNum(set.reps)
  // Lyfta's export marks logged sets as is_completed:false even when the set exists.
  // Trust the recorded weight/reps; planned empty sets have no weight.
  if (weight === null || reps === null) return null
  if (weight <= 0 || reps < 1 || reps > 12) return null
  return Math.round(epley(weight, reps) * 100) / 100
}

export function toNum(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed === '—') return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

export function riegel(seconds: number, fromKm: number, toKm: number): number {
  return seconds * Math.pow(toKm / fromKm, 1.06)
}

export function bestEstimates(runs: { distance_km: number; duration_s: number }[], targetKm: number): number | null {
  const candidates = runs
    .filter((r) => r.distance_km >= 5 && r.duration_s > 0)
    .map((r) => riegel(r.duration_s, r.distance_km, targetKm))
    .sort((a, b) => a - b)
    .slice(0, 3)
  if (!candidates.length) return null
  return Math.round(candidates[Math.floor(candidates.length / 2)] ?? candidates[0]!)
}
