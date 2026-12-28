export type PaceMode = 'floor' | 'ceiling' | 'threshold'

export type PaceInput = {
  mode: PaceMode
  value: number | null
  target: number | null
  periodStart?: string
  periodEnd?: string
  now?: string
  unit?: 'kg' | 'km' | 'seconds' | 'count' | 'inr' | 'pct'
}

export type PaceResult = {
  pct: number
  expectedPct: number
  remaining: number
  deltaLabel: string
  state: 'empty' | 'on' | 'ahead' | 'behind' | 'over'
}

export function computePace(input: PaceInput): PaceResult {
  const { mode, value, target } = input
  if (value === null || target === null || target <= 0) {
    return { pct: 0, expectedPct: 0, remaining: 0, deltaLabel: 'No target', state: 'empty' }
  }
  let pct = mode === 'threshold' ? (value > 0 ? target / value : 0) : value / target
  let remaining = target - value
  if (mode === 'threshold') remaining = value - target
  const expectedPct = input.periodStart && input.periodEnd && input.now
    ? elapsedShare(input.periodStart, input.periodEnd, input.now)
    : 0
  const state: PaceResult['state'] =
    mode === 'ceiling' && pct > 1 ? 'over' : pct >= expectedPct + 0.02 ? 'ahead' : pct < expectedPct - 0.02 ? 'behind' : 'on'
  const delta = pct - expectedPct
  let deltaLabel = 'on pace'
  if (state === 'over') deltaLabel = `over by ${formatDelta(Math.abs(remaining), input.unit)}`
  else if (state === 'ahead') deltaLabel = `ahead ${Math.max(1, Math.round(Math.abs(delta) * 30))} days`
  else if (state === 'behind') deltaLabel = `behind ${formatDelta(Math.abs(remaining), input.unit)}`
  if (mode === 'threshold' && state === 'behind') deltaLabel = `slower by ${formatDelta(Math.abs(remaining), input.unit)}`
  return { pct: Math.max(0, pct), expectedPct, remaining, deltaLabel, state }
}

function elapsedShare(start: string, end: string, now: string): number {
  const a = Date.parse(`${start}T00:00:00Z`)
  const b = Date.parse(`${end}T00:00:00Z`)
  const n = Date.parse(`${now}T00:00:00Z`)
  if (!(b > a)) return 0
  return Math.min(1, Math.max(0, (n - a) / (b - a)))
}

function formatDelta(value: number, unit: PaceInput['unit']): string {
  if (unit === 'inr') return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
  if (unit === 'seconds') {
    const m = Math.floor(value / 60)
    const s = Math.round(value % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }
  if (unit === 'kg') return `${value.toFixed(1)} kg`
  if (unit === 'km') return `${value.toFixed(2)} km`
  return `${Math.round(value)}`
}
