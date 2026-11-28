import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { useLocation } from '../hooks/useLocation'
import { formatDistance } from '../lib/geo'
import { formatRm } from '../lib/price'
import { nearbySorted, type NearbyFilters } from '../lib/search'

const NearbyMap = lazy(() => import('./NearbyMap'))

const PRICES = [null, 8, 10, 15, 20]

function OpenLabel({ open }: { open: boolean | null }) {
  if (open === null) return <span className="muted">Hours unknown</span>
  return open ? <span className="open">Open</span> : <span className="closed">Closed</span>
}

export default function Nearby() {
  const { restaurants, loading, error } = useCatalog()
  const { status, here } = useLocation()
  const [view, setView] = useState<'list' | 'map'>('list')
  const [f, setF] = useState<NearbyFilters>({ openNow: false, maxPriceRm: null, cuisine: null, halalOnly: false })

  const cuisines = useMemo(
    () => [...new Set(restaurants.flatMap((r) => r.cuisineTags.map((t) => t.toLowerCase())))].sort(),
    [restaurants],
  )
  const rows = nearbySorted(restaurants, here, new Date(), f)

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>Nearby</h1>
        <Link className="button" to="/add">Add restaurant</Link>
      </div>
      {(status === 'denied' || status === 'unavailable') && <p className="muted">Turn on location to see distances</p>}

      <div className="row">
        <label className="row" style={{ fontWeight: 400 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={f.openNow} onChange={(e) => setF({ ...f, openNow: e.target.checked })} />
          Open now
        </label>
        <label className="row" style={{ fontWeight: 400 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={f.halalOnly} onChange={(e) => setF({ ...f, halalOnly: e.target.checked })} />
          Halal only
        </label>
      </div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <select aria-label="Max price" value={f.maxPriceRm ?? ''} onChange={(e) => setF({ ...f, maxPriceRm: e.target.value ? Number(e.target.value) : null })}>
          {PRICES.map((p) => <option key={p ?? 'any'} value={p ?? ''}>{p ? `Up to RM${p}` : 'Any price'}</option>)}
        </select>
        <select aria-label="Cuisine" value={f.cuisine ?? ''} onChange={(e) => setF({ ...f, cuisine: e.target.value || null })}>
          <option value="">Any cuisine</option>
          {cuisines.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="row">
        <button aria-pressed={view === 'list'} className="chip" onClick={() => setView('list')}>List</button>
        <button aria-pressed={view === 'map'} className="chip" onClick={() => setView('map')}>Map</button>
      </div>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">Couldn't load restaurants: {error}</p>}
      {!loading && rows.length === 0 && <p className="muted">No places match. Try fewer filters, or add one.</p>}

      {view === 'map' ? (
        <Suspense fallback={<p className="muted">Loading map…</p>}>
          <NearbyMap rows={rows} here={here} />
        </Suspense>
      ) : (
        <ul className="list">
          {rows.map(({ restaurant: r, distanceKm, openNow, typicalPriceRm }) => (
            <li key={r.id}>
              <Link to={`/r/${r.id}`}>
                <strong>{r.name}</strong>
                <div className="row muted" style={{ fontSize: '0.9rem' }}>
                  {distanceKm !== null && <span>{formatDistance(distanceKm)}</span>}
                  <OpenLabel open={openNow} />
                  <span>{typicalPriceRm !== null ? `~${formatRm(typicalPriceRm)}` : 'No menu yet'}</span>
                  <span>{r.area}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
