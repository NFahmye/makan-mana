import { useEffect, useState } from 'react'
import { fetchCatalog } from '../data/catalog'
import type { Restaurant } from '../lib/types'

type State = { restaurants: Restaurant[]; loading: boolean; error: string | null }

// One shared copy of the catalog for every screen.
let state: State = { restaurants: [], loading: true, error: null }
let started = false
const listeners = new Set<(s: State) => void>()
const set = (s: State) => { state = s; listeners.forEach((l) => l(s)) }

function load() {
  started = true
  set({ ...state, loading: true, error: null })
  fetchCatalog().then(
    (restaurants) => set({ restaurants, loading: false, error: null }),
    (e: unknown) => set({ ...state, loading: false, error: e instanceof Error ? e.message : String(e) }),
  )
}

export function useCatalog(): State & { reload(): void } {
  const [s, setS] = useState(state)
  useEffect(() => {
    listeners.add(setS)
    if (!started) load()
    return () => { listeners.delete(setS) }
  }, [])
  return { ...s, reload: load }
}
