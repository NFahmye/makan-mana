import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchEvents, logEvent } from '../data/events'
import { getProfile } from '../data/profile'
import { useCatalog } from '../hooks/useCatalog'
import { useLocation } from '../hooks/useLocation'
import { formatDistance } from '../lib/geo'
import { closesAt, isOpenNow } from '../lib/hours'
import { directionsUrl } from '../lib/links'
import { emptyReason, rankPicks, type EmptyReason, type IgnoredFilters, type Suggestion } from '../lib/pick'
import { formatRm } from '../lib/price'
import type { PickEvent, Profile } from '../lib/types'

const STALE_MS = 5 * 60_000
const IGNORE_KEY = 'makan-mana.ignore'
const FILTERS: [keyof IgnoredFilters, string][] = [['budget', 'Budget'], ['open', 'Open now'], ['distance', 'Distance'], ['menu', 'Menu']]

function loadIgnore(): IgnoredFilters {
  try {
    return JSON.parse(localStorage.getItem(IGNORE_KEY) ?? '{}') as IgnoredFilters
  } catch {
    return {}
  }
}

function Empty({ reason, profile }: { reason: EmptyReason; profile: Profile }) {
  if (reason === 'no_restaurants') {
    return (
      <div className="card stack">
        <p>No restaurants yet</p>
        <Link className="button primary" to="/add">Add restaurant</Link>
      </div>
    )
  }
  const why: Record<Exclude<EmptyReason, 'no_restaurants'>, [string, string, string]> = {
    over_budget: [`everything open is over your RM${profile.budgetRm} budget`, 'Change budget', '/me'],
    closed: ['nothing nearby is open right now', 'See nearby', '/nearby'],
    too_far: [`nothing open within ${profile.maxDistanceKm} km`, 'Change distance', '/me'],
    disliked: ["everything open is something you said you don't want", 'Change dislikes', '/me'],
    no_data: ["places nearby don't have menu prices yet", 'Add menus', '/nearby'],
  }
  const [text, action, to] = why[reason]
  return (
    <div className="card stack">
      <p>Nothing fits right now — {text}</p>
      <Link className="button" to={to}>{action}</Link>
    </div>
  )
}

export default function Today() {
  const { restaurants, loading, error } = useCatalog()
  const { status, here } = useLocation()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [events, setEvents] = useState<PickEvent[] | null>(null)
  const [dataError, setDataError] = useState<string | null>(null)
  const [picks, setPicks] = useState<Suggestion[] | null>(null)
  const [reason, setReason] = useState<EmptyReason | null>(null)
  const [index, setIndex] = useState(0)
  const [going, setGoing] = useState(false)
  const [ignore, setIgnore] = useState<IgnoredFilters>(loadIgnore)
  const rankedAt = useRef(0)

  useEffect(() => {
    const fail = (e: unknown) => setDataError(e instanceof Error ? e.message : String(e))
    getProfile().then(setProfile, fail)
    fetchEvents().then(setEvents, fail)
  }, [])

  // Rank once everything is ready, then keep the list fixed so Next walks it.
  const rank = useCallback(() => {
    if (!here || !profile || !events) return
    const ctx = { here, now: new Date(), profile, events, ignore }
    const ranked = rankPicks(restaurants, ctx)
    setPicks(ranked)
    setReason(ranked.length ? null : emptyReason(restaurants, ctx))
    setIndex(0)
    setGoing(false)
    rankedAt.current = Date.now()
  }, [here, profile, events, restaurants, ignore])

  useEffect(() => {
    if (picks === null && !loading) rank()
  }, [picks, loading, rank])

  // The list is fixed while you use it, but not forever: re-rank when you come back to the app after
  // a while, or when the pick on screen has closed, so it never shows a place that is shut.
  const current = picks?.[index]
  const refresh = useRef(() => {})
  refresh.current = () => {
    if (picks === null) return
    const stale = Date.now() - rankedAt.current > STALE_MS
    const shut = !ignore.open && current !== undefined && isOpenNow(current.restaurant.openingHours, new Date()) === false
    if (stale || shut) rank()
  }
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState !== 'hidden') refresh.current() }
    document.addEventListener('visibilitychange', onVisible)
    const timer = setInterval(() => refresh.current(), 60_000)
    return () => { document.removeEventListener('visibilitychange', onVisible); clearInterval(timer) }
  }, [])

  function toggle(key: keyof IgnoredFilters) {
    const nextIgnore = { ...ignore, [key]: !ignore[key] }
    setIgnore(nextIgnore)
    try { localStorage.setItem(IGNORE_KEY, JSON.stringify(nextIgnore)) } catch { /* private mode: not remembered */ }
    setPicks(null) // re-rank with the new filters
  }

  const remember = (e: PickEvent) => setEvents((es) => [e, ...(es ?? [])])

  async function next(s: Suggestion) {
    remember({ restaurantId: s.restaurant.id, type: 'skip', createdAt: new Date().toISOString() })
    setIndex((i) => i + 1)
    logEvent(s.restaurant.id, 'skip').catch(() => {})
  }

  async function go(s: Suggestion) {
    remember({ restaurantId: s.restaurant.id, type: 'visit', createdAt: new Date().toISOString() })
    setGoing(true)
    window.open(directionsUrl(s.restaurant), '_blank')
    logEvent(s.restaurant.id, 'visit').catch(() => {})
  }

  let body
  if (status === 'denied' || status === 'unavailable') body = <p>Turn on location to get a pick</p>
  else if (status === 'loading') body = <p className="muted">Finding you…</p>
  else if (error || dataError) body = <p className="error">Couldn't load: {error ?? dataError}</p>
  else if (picks === null || !profile) body = <p className="muted">Thinking…</p>
  else if (picks.length === 0) body = <Empty reason={reason ?? 'no_restaurants'} profile={profile} />
  else if (index >= picks.length) {
    body = (
      <div className="card stack">
        <p>That's everything that fits right now</p>
        <button onClick={rank}>Start over</button>
      </div>
    )
  } else {
    const s = picks[index]
    const until = closesAt(s.restaurant.openingHours, new Date())
    body = (
      <div className="stack">
        <Link to={`/r/${s.restaurant.id}`} className="card stack" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
          <h2 style={{ margin: 0, fontSize: '1.5rem' }}>{s.restaurant.name}</h2>
          {s.restaurant.summary && <p style={{ margin: 0 }}>{s.restaurant.summary}</p>}
          <div className="row muted">
            <span>{s.typicalPriceRm === null ? 'No menu yet' : `~${formatRm(s.typicalPriceRm)} per person`}</span>
            {s.restaurant.openingHours === null ? (
              <span>Hours unknown</span>
            ) : isOpenNow(s.restaurant.openingHours, new Date()) === false ? (
              <span className="closed">Closed now</span>
            ) : (
              <span className="open">{until ? `Open until ${until}` : 'Open 24 hours'}</span>
            )}
            {s.restaurant.googleRating !== null && <span>★ {s.restaurant.googleRating.toFixed(1)}</span>}
          </div>
          <p className="muted" style={{ margin: 0 }}>{s.reasons.join(' · ')}</p>
        </Link>
        {going ? (
          <p className="open">Enjoy your meal! Directions opened in Google Maps.</p>
        ) : (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="primary" style={{ flex: 2 }} onClick={() => go(s)}>I'm going here</button>
            <button style={{ flex: 1 }} onClick={() => next(s)}>Next</button>
          </div>
        )}
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          Pick {index + 1} of {picks.length} · {formatDistance(s.distanceKm)} from you
        </p>
      </div>
    )
  }

  return (
    <div className="stack">
      <h1>Today's pick</h1>
      <div className="row" style={{ alignItems: 'center' }}>
        <span className="muted" style={{ fontSize: '0.85rem' }}>Ignore:</span>
        {FILTERS.map(([key, label]) => (
          <button key={key} className="chip" aria-pressed={!!ignore[key]} aria-label={`Ignore ${label.toLowerCase()}`} onClick={() => toggle(key)}>
            {label}
          </button>
        ))}
      </div>
      {body}
    </div>
  )
}
