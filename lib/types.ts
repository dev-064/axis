export type HabitStatus = 'done' | 'missed' | 'skipped'
export type Slot = 'gym_upper' | 'gym_lower' | 'run_easy' | 'run_tempo' | 'run_long' | 'rest'
export type Domain = 'hld' | 'linux' | 'ai_agents'

export type TargetMap = Record<string, number | null>

export type TrainingDay = {
  slots: Slot[]
  status: 'match' | 'partial' | 'planned' | 'unplanned' | 'rest' | 'not_planned'
  actual: string | null
}

export type HomeTask = {
  id: string
  title: string
  domain: Domain
  tier: number
  estimated_minutes: number
  implementation_goal: string
  swap_count: number
  status: string
}

export type HomeHabit = {
  id: string
  name: string
  emoji: string | null
  status: HabitStatus | null
  current_streak: number
}

export type PaceView = {
  key: string
  label: string
  value: number | null
  target: number | null
  unit: string
  mode: 'floor' | 'ceiling' | 'threshold'
  precision: number
  pct: number
  expectedPct: number
  deltaLabel: string
  state: 'empty' | 'on' | 'ahead' | 'behind' | 'over'
  sub?: string
}

export type HomePulse = {
  sbd: { squat: number | null; bench: number | null; deadlift: number | null; targets: TargetMap }
  running: { weekKm: number; tenK: number | null; half: number | null }
  spend: { month: number; target: number | null; elapsedPct: number }
  cses: { solved: number; total: number; sections: number; targetSolved: number | null; targetSections: number | null }
  metrics: PaceView[]
}
