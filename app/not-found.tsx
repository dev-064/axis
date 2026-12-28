import Link from 'next/link'

export default function NotFound() {
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ maxWidth: 420 }}>
        <div className="eyebrow">404</div>
        <h1 className="page-title" style={{ marginTop: 6 }}>No such surface.</h1>
        <p className="page-sub" style={{ marginTop: 8 }}>The page is gone or was never built. The dashboard still is.</p>
        <Link className="btn btn-primary" href="/" style={{ marginTop: 18 }}>Back to today</Link>
      </div>
    </main>
  )
}
