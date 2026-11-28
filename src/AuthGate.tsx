import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { supabase, supabaseConfigured } from './data/supabase'
import SignIn from './screens/SignIn'

export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (!supabaseConfigured) {
    return <main className="screen"><h1>Setup needed</h1><p>Copy <code>.env.example</code> to <code>.env.local</code> and fill in the Supabase URL and anon key. See README.</p></main>
  }
  if (session === undefined) return <main className="screen muted">Loading…</main>
  if (session === null) return <SignIn />
  return <>{children}</>
}
