export type MetricKey =
  | 'squat_e1rm_kg' | 'bench_e1rm_kg' | 'deadlift_e1rm_kg'
  | 'weekly_run_km' | 'run_10k_seconds' | 'run_hm_seconds' | 'gym_sessions_per_week'
  | 'monthly_spend_inr' | 'trip_fund_inr' | 'investments_inr' | 'liquid_cash_inr'
  | 'cses_solved_total' | 'cses_sections_complete'
  | 'skills_tasks_completed' | 'habit_adherence_pct'

export type Metric = {
  key: MetricKey
  label: string
  module: 'fitness' | 'finance' | 'cp' | 'skills' | 'habits'
  unit: 'kg' | 'km' | 'seconds' | 'count' | 'inr' | 'pct'
  mode: 'floor' | 'ceiling' | 'threshold'
  precision: number
  hint: string
}

export const METRICS: Record<MetricKey, Metric> = {
  squat_e1rm_kg: { key: 'squat_e1rm_kg', label: 'Squat e1RM', module: 'fitness', unit: 'kg', mode: 'floor', precision: 1, hint: 'Best estimated 1RM over the last 12 weeks.' },
  bench_e1rm_kg: { key: 'bench_e1rm_kg', label: 'Bench e1RM', module: 'fitness', unit: 'kg', mode: 'floor', precision: 1, hint: 'Best estimated 1RM over the last 12 weeks.' },
  deadlift_e1rm_kg: { key: 'deadlift_e1rm_kg', label: 'Deadlift e1RM', module: 'fitness', unit: 'kg', mode: 'floor', precision: 1, hint: 'Best estimated 1RM over the last 12 weeks.' },
  weekly_run_km: { key: 'weekly_run_km', label: 'Weekly run', module: 'fitness', unit: 'km', mode: 'floor', precision: 2, hint: 'Distance logged in the current Monday–Sunday week.' },
  run_10k_seconds: { key: 'run_10k_seconds', label: '10K time', module: 'fitness', unit: 'seconds', mode: 'threshold', precision: 0, hint: 'Best recent effort, extrapolated with Riegel.' },
  run_hm_seconds: { key: 'run_hm_seconds', label: 'Half marathon', module: 'fitness', unit: 'seconds', mode: 'threshold', precision: 0, hint: 'Best recent effort, extrapolated with Riegel.' },
  gym_sessions_per_week: { key: 'gym_sessions_per_week', label: 'Gym sessions', module: 'fitness', unit: 'count', mode: 'floor', precision: 0, hint: 'Distinct workout dates this week.' },
  monthly_spend_inr: { key: 'monthly_spend_inr', label: 'Monthly spend', module: 'finance', unit: 'inr', mode: 'ceiling', precision: 0, hint: 'Outflow on the Spends ledger this month.' },
  trip_fund_inr: { key: 'trip_fund_inr', label: 'Trip fund', module: 'finance', unit: 'inr', mode: 'floor', precision: 0, hint: 'Latest reconciled Trip balance.' },
  investments_inr: { key: 'investments_inr', label: 'Investments', module: 'finance', unit: 'inr', mode: 'floor', precision: 0, hint: 'Sum of holdings marked Investments.' },
  liquid_cash_inr: { key: 'liquid_cash_inr', label: 'Liquid cash', module: 'finance', unit: 'inr', mode: 'floor', precision: 0, hint: 'Holdings in the liquid asset class.' },
  cses_solved_total: { key: 'cses_solved_total', label: 'CSES solved', module: 'cp', unit: 'count', mode: 'floor', precision: 0, hint: 'Problems whose latest attempt is solved.' },
  cses_sections_complete: { key: 'cses_sections_complete', label: 'CSES sections', module: 'cp', unit: 'count', mode: 'floor', precision: 0, hint: 'Sections at 100%.' },
  skills_tasks_completed: { key: 'skills_tasks_completed', label: 'Builds shipped', module: 'skills', unit: 'count', mode: 'floor', precision: 0, hint: 'Skill tasks completed with proof.' },
  habit_adherence_pct: { key: 'habit_adherence_pct', label: 'Habit adherence', module: 'habits', unit: 'pct', mode: 'floor', precision: 0, hint: 'Done / (done + missed), last 30 days.' },
}

export const METRIC_KEYS = Object.keys(METRICS) as MetricKey[]
