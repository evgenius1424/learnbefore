export type Provider = 'apple' | 'google'

export const syncAvailable = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export function savedAccount(): string | undefined {
  const key = sessionKey()
  if (!syncAvailable || !key) return undefined
  try {
    const session = JSON.parse(localStorage.getItem(key) ?? 'null') as { user?: { email?: string } } | null
    return session?.user ? (session.user.email ?? '') : undefined
  } catch {
    return undefined
  }
}

export function followAccount(show: (email: string | undefined) => void): Promise<unknown> {
  if (!syncAvailable) return Promise.resolve()
  following ??= import('./auth').then((auth) => auth.watchAccount(show))
  return following
}

export function resumeAccount(show: (email: string | undefined) => void): Promise<unknown> {
  const returning = new URLSearchParams(location.search).has('code')
  return returning || sessionKey() !== undefined ? followAccount(show) : Promise.resolve()
}

let following: Promise<unknown> | undefined

function sessionKey() {
  return Object.keys(localStorage).find((key) => key.startsWith('sb-') && key.endsWith('-auth-token'))
}
