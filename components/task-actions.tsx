'use client'

import { useState, useTransition } from 'react'
import { RefreshCw } from 'lucide-react'
import { selectTask, swapTask } from '@/app/actions'

export function SwapButton() {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div>
      <button className="btn btn-secondary" disabled={pending} onClick={() => start(async () => {
        const res = await swapTask()
        setMessage(res.ok ? `Swapped to ${res.data?.title ?? 'next task'}.` : res.message)
      })}>
        <RefreshCw size={15} className={pending ? 'spin' : undefined} aria-hidden />
        {pending ? 'Swapping' : 'Swap 45m'}
      </button>
      {message ? <p className={message.startsWith('Swapped') ? 'small muted' : 'form-error'} style={{ marginTop: 8 }} role="status">{message}</p> : null}
    </div>
  )
}

export function SelectTaskButton({ taskId, primary = false }: { taskId: string; primary?: boolean }) {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <div>
      <button className={primary ? 'btn btn-primary' : 'btn btn-secondary'} disabled={pending} onClick={() => start(async () => {
        const res = await selectTask(taskId)
        setMessage(res.ok ? 'Selected.' : res.message)
      })}>
        {pending ? 'Selecting…' : 'Select tonight’s build'}
      </button>
      {message ? <p className={message === 'Selected.' ? 'small muted' : 'form-error'} style={{ marginTop: 8 }} role="status">{message}</p> : null}
    </div>
  )
}
