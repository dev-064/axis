'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Check, Minus, SkipForward } from 'lucide-react'
import { setHabitLog } from '@/app/actions'
import type { HomeHabit } from '@/lib/types'

const order = [null, 'done', 'missed', 'skipped'] as const

export function HabitStrip({ habits, localDate }: { habits: HomeHabit[]; localDate: string }) {
  const [state, setState] = useState(habits)
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState('')

  if (!state.length) {
    return (
      <div className="empty">
        <div className="empty-title">No habits yet.</div>
        <p>The nightly strip is the fastest way to start. Add one habit, then tap it once a night.</p>
        <Link className="btn btn-secondary btn-sm" href="/habits">Add habit</Link>
      </div>
    )
  }

  function cycle(habit: HomeHabit) {
    const current = habit.status
    const next = order[(order.indexOf(current) + 1) % order.length] ?? null
    const previous = state
    setState((list) => list.map((h) => h.id === habit.id ? {
      ...h,
      status: next,
      current_streak: next === 'done' && current !== 'done' ? h.current_streak + 1 : previous.find((p) => p.id === habit.id)?.current_streak ?? h.current_streak,
    } : h))
    startTransition(async () => {
      const result = await setHabitLog({ habitId: habit.id, localDate, status: next })
      if (!result.ok) {
        setState(previous)
        setMessage('Not saved — check connection.')
      } else {
        setMessage(`${habit.name} marked ${next ?? 'unset'}${next === 'done' ? `, streak ${habit.current_streak + 1}` : ''}.`)
      }
    })
  }

  return (
    <div>
      <div className="wrap" aria-busy={pending}>
        {state.map((habit) => (
          <button
            key={habit.id}
            className="habit-chip"
            data-state={habit.status ?? 'unset'}
            onClick={() => cycle(habit)}
            aria-label={`${habit.name}, ${habit.status ?? 'unset'}, streak ${habit.current_streak}. Tap to change.`}
          >
            {habit.status === 'done' ? <Check className="state-icon" aria-hidden /> : habit.status === 'missed' ? <Minus className="state-icon" aria-hidden /> : habit.status === 'skipped' ? <SkipForward className="state-icon" aria-hidden /> : <span className="state-icon" style={{ borderRadius: 999, border: '1px solid currentColor' }} aria-hidden />}
            {habit.emoji ? <span className="emoji" aria-hidden>{habit.emoji}</span> : null}
            <span>{habit.name}</span>
            <span className="streak">{habit.current_streak}</span>
          </button>
        ))}
        <Link className="chip" href="/habits">+ Habit</Link>
      </div>
      <p className="sr-only" aria-live="polite">{message}</p>
      {message && !message.startsWith('Not saved') ? <p className="small muted" style={{ marginTop: 8 }} role="status">{message}</p> : null}
      {message.startsWith('Not saved') ? <p className="form-error" style={{ marginTop: 8 }} role="alert">{message}</p> : null}
    </div>
  )
}
