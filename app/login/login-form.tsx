'use client'

import { useActionState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { login, type LoginState } from './actions'

const initial: LoginState = { ok: true, message: '' }

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, initial)
  const router = useRouter()

  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (!hash) return
    const params = new URLSearchParams(hash)
    const access_token = params.get('access_token')
    const refresh_token = params.get('refresh_token')
    if (!access_token || !refresh_token) return
    const supabase = createClient()
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) return
      const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
      router.replace(target)
      router.refresh()
    })
  }, [next, router])

  return (
    <form action={action} className="form-grid">
      <input type="hidden" name="next" value={next || '/'} />
      <label className="field">
        <span className="label">Email</span>
        <input className="input" type="email" name="email" autoComplete="email" required placeholder="you@example.com" />
      </label>
      <button className="btn btn-primary btn-lg" disabled={pending}>
        {pending ? 'Sending…' : 'Send sign-in link'}
      </button>
      {state.message ? (
        <p className={state.ok ? 'toast-inline' : 'form-error'} role="status">{state.message}</p>
      ) : null}
      <p className="help">One address is allowed. No password exists.</p>
    </form>
  )
}
