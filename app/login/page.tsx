import { LoginForm } from './login-form'

export const metadata = { title: 'Sign in' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div className="row" style={{ marginBottom: 28 }}>
          <span className="brand-mark" aria-hidden />
          <span className="brand-name">Axis</span>
        </div>
        <h1 className="page-title" style={{ marginBottom: 8 }}>Sign in</h1>
        <p className="page-sub" style={{ marginBottom: 24 }}>
          The 2027 dashboard for five goals and one nightly loop.
        </p>
        <LoginForm next={params.next} />
      </div>
    </main>
  )
}
