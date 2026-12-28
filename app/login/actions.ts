'use server'

import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  next: z.string().optional(),
})

export type LoginState = { ok: boolean; message: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get('email'),
    next: formData.get('next') || undefined,
  })
  if (!parsed.success) return { ok: false, message: 'Enter a valid email address.' }

  const service = createServiceClient()
  const { data: owner } = await service.from('app_owner').select('email').limit(1).maybeSingle()
  const allowed = (owner as { email?: string } | null)?.email
  if (!allowed || parsed.data.email !== allowed) {
    return { ok: true, message: 'If that address is allowed, a sign-in link is on its way.' }
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${site}/auth/callback?next=${encodeURIComponent(parsed.data.next || '/')}`,
      shouldCreateUser: false,
    },
  })
  if (error) return { ok: false, message: 'The sign-in email could not be sent. Try again in a minute.' }
  return { ok: true, message: 'Check your email. The link signs you in for this browser.' }
}
