import { useEffect, useMemo, useState } from 'react'
import { fetchEvents } from '../data/events'
import { getProfile, saveProfile } from '../data/profile'
import { supabase } from '../data/supabase'
import { useCatalog } from '../hooks/useCatalog'
import { formatDate } from '../lib/dates'
import type { PickEvent } from '../lib/types'

export default function Me() {
  const { restaurants } = useCatalog()
  const [budget, setBudget] = useState('')
  const [distance, setDistance] = useState('')
  const [disliked, setDisliked] = useState<string[]>([])
  const [events, setEvents] = useState<PickEvent[]>([])
  const [loaded, setLoaded] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    getProfile().then((p) => {
      setBudget(String(p.budgetRm))
      setDistance(String(p.maxDistanceKm))
      setDisliked(p.dislikedTags.map((t) => t.toLowerCase()))
      setLoaded(true)
    }, (e: unknown) => setStatus(`Couldn't load your settings: ${e instanceof Error ? e.message : e}`))
    fetchEvents(365).then(setEvents, () => {})
  }, [])

  const tags = useMemo(
    () => [...new Set([...restaurants.flatMap((r) => r.cuisineTags.map((t) => t.toLowerCase())), ...disliked])].sort(),
    [restaurants, disliked],
  )
  const names = useMemo(() => new Map(restaurants.map((r) => [r.id, r.name])), [restaurants])
  const visits = events
    .filter((e) => e.type === 'visit')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const budgetRm = Number(budget)
  const maxDistanceKm = Number(distance)
  const valid = budget.trim() !== '' && budgetRm > 0 && distance.trim() !== '' && maxDistanceKm > 0
  const toggle = (t: string) => setDisliked((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]))

  async function save() {
    setStatus(null)
    try {
      await saveProfile({ budgetRm, maxDistanceKm, dislikedTags: disliked })
      setStatus('Saved')
    } catch (e) {
      setStatus(`Couldn't save: ${e instanceof Error ? e.message : e}`)
    }
  }

  return (
    <div className="stack">
      <h1>Me</h1>
      {loaded && (
        <>
          <label>Budget per meal (RM)
            <input type="number" inputMode="decimal" min="1" value={budget} onChange={(e) => { setBudget(e.target.value); setStatus(null) }} />
          </label>
          <label>Max distance (km)
            <input type="number" inputMode="decimal" min="0.5" step="0.5" value={distance} onChange={(e) => { setDistance(e.target.value); setStatus(null) }} />
          </label>
          <div>
            <p style={{ fontWeight: 600, margin: '0 0 0.4rem' }}>Never suggest</p>
            {tags.length === 0 && <p className="muted">Cuisine tags appear here once restaurants have them.</p>}
            <div className="row">
              {tags.map((t) => (
                <button key={t} className="chip" aria-pressed={disliked.includes(t)} onClick={() => { toggle(t); setStatus(null) }}>{t}</button>
              ))}
            </div>
          </div>
          <div className="row">
            <button className="primary" disabled={!valid} onClick={save}>Save</button>
          </div>
        </>
      )}
      {status && <p className={status === 'Saved' ? 'open' : 'error'}>{status}</p>}

      <h2>Where you've been</h2>
      {visits.length === 0 ? (
        <p className="muted">Nothing yet. Tap "I'm going here" on a pick and it shows up here.</p>
      ) : (
        <ul className="list">
          {visits.map((v) => (
            <li key={v.createdAt + v.restaurantId} style={{ padding: '0.5rem 0' }}>
              {`${names.get(v.restaurantId) ?? 'Removed place'} · ${formatDate(v.createdAt)}`}
            </li>
          ))}
        </ul>
      )}

      <button onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  )
}
