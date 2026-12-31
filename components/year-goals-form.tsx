'use client'

import { useActionState } from 'react'
import { saveYearGoals, type ActionResult } from '@/app/actions'
import { METRICS, type MetricKey } from '@/lib/domain/metrics'
import { GOAL_GROUP_COPY, GOAL_GROUP_ORDER, goalInputValue } from '@/lib/domain/goals'

const initial: ActionResult = { ok: true }

const GROUP_KEYS: Record<string, MetricKey[]> = {
  Strength: ['squat_e1rm_kg', 'bench_e1rm_kg', 'deadlift_e1rm_kg'],
  Running: ['weekly_run_km', 'run_10k_seconds', 'run_hm_seconds', 'gym_sessions_per_week'],
  Money: ['monthly_spend_inr', 'trip_fund_inr', 'investments_inr', 'liquid_cash_inr'],
  Code: ['cses_solved_total', 'cses_sections_complete'],
  Craft: ['skills_tasks_completed'],
  Habits: ['habit_adherence_pct'],
}

export function YearGoalsForm({ targets }: { targets: Record<string, number | null> }) {
  const [state, action, pending] = useActionState(saveYearGoals, initial)
  return (
    <form action={action} className="year-goals" id="targets">
      <div className="row-between wrap year-goals-head">
        <div>
          <div className="eyebrow">By 31 December 2027</div>
          <h2 className="year-goals-title">Write the year down.</h2>
          <p className="year-goals-copy">These are resolutions, not settings. Set the numbers you want to be judged by. Clear a field to retire that target.</p>
        </div>
      </div>

      {GOAL_GROUP_ORDER.map((group) => (
        <section key={group} className={`year-group tone-${group.toLowerCase()}`}>
          <div className="year-group-head">
            <h3>{group}</h3>
            <p>{GOAL_GROUP_COPY[group]}</p>
          </div>
          <div className="year-fields">
            {GROUP_KEYS[group]?.map((key) => {
              const metric = METRICS[key]
              return (
                <label key={key} className="field">
                  <span className="label">{metric.label}</span>
                  <div className="year-input-row">
                    <input
                      className="input"
                      name={`target_${key}`}
                      defaultValue={goalInputValue(metric.unit, targets[key] ?? null)}
                      placeholder={metric.unit === 'seconds' ? (key === 'run_hm_seconds' ? '2:00:00' : '45:00') : metric.unit === 'inr' ? '0' : '0'}
                      inputMode={metric.unit === 'seconds' ? 'text' : 'decimal'}
                    />
                    <span className="year-unit">{metric.unit === 'seconds' ? 'time' : metric.unit === 'inr' ? '₹' : metric.unit === 'count' ? '#' : metric.unit}</span>
                  </div>
                  <span className="help">{metric.hint}</span>
                </label>
              )
            })}
          </div>
        </section>
      ))}

      <div className="year-save">
        <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving the year…' : 'Save 2027 goals'}</button>
        <span className="small muted">Changes are dated today and never rewrite last year.</span>
      </div>
      {state.message ? <p className={state.ok ? 'toast-inline' : 'form-error'} role="status">{state.message}</p> : null}
    </form>
  )
}
