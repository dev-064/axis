import { duration, money, num } from '@/lib/format'
import type { GoalMetric } from '@/lib/data'

export const GOAL_GROUP_ORDER = ['Strength', 'Running', 'Money', 'Code', 'Craft', 'Habits'] as const

export const GOAL_GROUP_COPY: Record<string, string> = {
  Strength: 'The three lifts you want by December.',
  Running: 'Weekly mileage, a 10K, a half marathon, and how often you train.',
  Money: 'What you want to keep, grow, and spend without crossing.',
  Code: 'How many CSES problems and sections you want behind you.',
  Craft: 'Builds shipped with proof, not tutorials watched.',
  Habits: 'The nightly loop, measured over 30 days.',
}

export function formatGoalValue(unit: GoalMetric['unit'], value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—'
  switch (unit) {
    case 'seconds': return duration(value)
    case 'inr': return money(value)
    case 'kg': return `${num(value, 1)} kg`
    case 'km': return `${num(value, 1)} km`
    case 'pct': return `${num(value, 0)}%`
    default: return num(value, 0)
  }
}

export function goalInputValue(unit: GoalMetric['unit'], value: number | null): string {
  if (value === null || Number.isNaN(value)) return ''
  if (unit === 'seconds') return duration(value)
  return String(Math.round(value * 100) / 100)
}

export function parseGoalInput(unit: GoalMetric['unit'], raw: string): number | null | 'invalid' {
  const s = raw.trim()
  if (!s) return null
  if (unit === 'seconds') {
    if (/^\d+$/.test(s)) return Number(s)
    const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
    if (!m) return 'invalid'
    const a = Number(m[1]); const b = Number(m[2]); const c = m[3] ? Number(m[3]) : null
    return c === null ? a * 60 + b : a * 3600 + b * 60 + c
  }
  const n = Number(s.replace(/[₹,\s]/g, ''))
  return Number.isFinite(n) && n >= 0 ? n : 'invalid'
}

export function remainingLabel(metric: GoalMetric): string {
  if (metric.target === null) return 'Set target'
  if (metric.current === null || metric.remaining === null) return 'No data yet'
  if (metric.over) return `${formatGoalValue(metric.unit, Math.abs(metric.remaining))} over`
  if (metric.remaining <= 0) return 'At target'
  if (metric.mode === 'threshold') return `${duration(metric.remaining)} to find`
  return `${formatGoalValue(metric.unit, metric.remaining)} left`
}
