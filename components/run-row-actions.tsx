'use client'

import { useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteRun } from '@/app/actions'

export function DeleteRun({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition()
  return (
    <button className="icon-btn" disabled={pending} aria-label={`Delete ${label}`} onClick={() => {
      if (!confirm(`Delete this run? ${label}. This cannot be undone.`)) return
      start(async () => { await deleteRun(id) })
    }}><Trash2 aria-hidden /></button>
  )
}
