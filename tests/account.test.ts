// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test'

const auth = vi.hoisted(() => ({ show: undefined as ((email: string | undefined) => void) | undefined, watched: 0 }))

vi.mock('../src/sync/auth', () => ({
  watchAccount: (show: (email: string | undefined) => void) => {
    auth.watched++
    auth.show = show
    return () => {}
  },
}))

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
  localStorage.clear()
  auth.show = undefined
  auth.watched = 0
})

afterEach(() => vi.unstubAllEnvs())

test('a saved session shows its email at startup, then follows account changes', async () => {
  localStorage.setItem('sb-project-auth-token', JSON.stringify({ user: { email: 'reader@example.com' } }))
  const account = await import('../src/sync/account')
  const shown: (string | undefined)[] = []

  expect(account.savedAccount()).toBe('reader@example.com')
  await account.resumeAccount((email) => shown.push(email))
  await account.followAccount((email) => shown.push(email))
  auth.show?.(undefined)

  expect(auth.watched).toBe(1)
  expect(shown).toEqual([undefined])
})

test('without a saved session nothing loads until the reader opens sync', async () => {
  const account = await import('../src/sync/account')

  expect(account.savedAccount()).toBeUndefined()
  await account.resumeAccount(() => {})
  expect(auth.watched).toBe(0)

  await account.followAccount(() => {})
  expect(auth.watched).toBe(1)
})

test('an account without an email or a broken session is handled', async () => {
  const account = await import('../src/sync/account')

  localStorage.setItem('sb-project-auth-token', JSON.stringify({ user: {} }))
  expect(account.savedAccount()).toBe('')

  localStorage.setItem('sb-project-auth-token', '{')
  expect(account.savedAccount()).toBeUndefined()
})
