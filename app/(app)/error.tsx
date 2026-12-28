'use client'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page">
      <div className="empty">
        <div className="empty-title">This block could not render.</div>
        <p>{error.message || 'The database read failed. Nothing was changed.'}</p>
        <button className="btn btn-secondary" onClick={reset}>Retry</button>
      </div>
    </div>
  )
}
