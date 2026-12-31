'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

export function SyncButton({ source }: { source: 'lyfta' | 'cses' }) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const router = useRouter()

  async function run() {
    setPending(true); setError(false); setMessage('')
    try {
      const res = await fetch(`/api/sync/${source}`, { method: 'POST' })
      const data = await res.json() as { ok?: boolean; error?: string; solved?: number; inserted?: number; updated?: number; fetched?: number }
      if (!res.ok || !data.ok) {
        setError(true)
        setMessage(data.error ?? 'Sync failed.')
        return
      }
      if (source === 'cses') setMessage(`${data.solved ?? 0} solved · ${data.inserted ?? 0} new`)
      else setMessage(`${data.fetched ?? 0} fetched · ${data.inserted ?? 0} new`)
      router.refresh()
    } catch {
      setError(true); setMessage('Sync failed. Nothing changed.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <button className="btn btn-secondary" disabled={pending} onClick={run}>
        <RefreshCw size={15} className={pending ? 'spin' : undefined} aria-hidden />
        {pending ? 'Syncing…' : source === 'cses' ? 'Sync CSES' : 'Sync now'}
      </button>
      {message ? <p className={error ? 'form-error' : 'small muted'} style={{ marginTop: 8 }} role="status">{message}</p> : null}
    </div>
  )
}
