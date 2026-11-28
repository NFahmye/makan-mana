import { supabase } from '../data/supabase'

export default function SignIn() {
  const signIn = () => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
  return (
    <div className="app">
      <main className="screen stack" style={{ textAlign: 'center', paddingTop: '20vh' }}>
        <h1>Makan Mana</h1>
        <p className="muted">Can't decide where to eat? Let the app pick.</p>
        <button className="primary" onClick={signIn}>Sign in with Google</button>
      </main>
    </div>
  )
}
