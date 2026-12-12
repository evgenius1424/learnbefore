import { createClient, type Session } from '@supabase/supabase-js'
import { signedOut, startSync, type Sync } from './engine'
import { supabaseRemote } from './supabase'

import type { Provider } from './account'

export function watchAccount(show: (email: string | undefined) => void): () => void {
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    follow(session)
    show(session ? (session.user.email ?? '') : undefined)
  })
  return () => data.subscription.unsubscribe()
}

export async function sendCode(email: string): Promise<void> {
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
  if (error) throw error
}

export async function verifyCode(email: string, token: string): Promise<void> {
  const { error } = await client.auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw error
}

export async function continueWith(provider: Provider): Promise<void> {
  const { error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  await client.auth.signOut({ scope: 'local' })
}

export async function deleteAccount(): Promise<void> {
  const { error } = await client.rpc('delete_account')
  if (error) throw error
  await client.auth.signOut({ scope: 'local' })
}

const client = createClient(import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

let running: { account: string; sync: Sync } | undefined

function follow(session: Session | null) {
  const account = session?.user.id
  if (running?.account === account) return
  if (running) {
    const previous = running
    running = undefined
    previous.sync.stop()
    void signedOut(previous.account)
  }
  if (!account) return
  if (new URLSearchParams(location.search).has('code')) history.replaceState(null, '', location.pathname + location.hash)
  const remote = supabaseRemote(client)
  const previous = localStorage.getItem(lastAccountKey)
  localStorage.setItem(lastAccountKey, account)
  running = { account, sync: startSync(remote, account, { mergeLocal: previous === null || previous === account }) }
}

const lastAccountKey = 'learnbefore.lastAccount'
