'use client'

import { useState, useTransition } from 'react'
import { RefreshCw } from 'lucide-react'

export function SyncButton({ source }: { source: 'lyfta' | 'cses' }) {
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  return (
    <div>
      <button className="btn btn-secondary" disabled={pending} onClick={() => start(async () => {
        setError(false); setMessage('')
        try {
          const res = await fetch(`/api/sync/${source}`, { method: 'POST' })
          const data = await res.json() as { ok?: boolean; error?: string; solved?: number; inserted?: number; updated?: number; fetched?: number }
          if (!res.ok || !data.ok) { setError(true); setMessage(data.error ?? 'Sync failed.'); return }
          if (source === 'cses') setMessage(`${data.solved ?? 0} solved · ${data.inserted ?? 0} new`)
          else setMessage(`${data.fetched ?? 0} fetched · ${data.inserted ?? 0} new`)
        } catch { setError(true); setMessage('Sync failed. Nothing changed.') }
      })}>
        <RefreshCw size={15} className={pending ? 'spin' : undefined} aria-hidden />
        {pending ? 'Syncing…' : source === 'cses' ? 'Sync CSES' : 'Sync now'}
      </button>
      {message ? <p className={error ? 'form-error' : 'small muted'} style={{ marginTop: 8 }} role="status">{message}</p> : null}
    </div>
  )
}
