import { Link, useParams } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { closesAt, isOpenNow } from '../lib/hours'
import { placeUrl } from '../lib/links'
import { formatRm } from '../lib/price'
import type { Halal, MenuItem } from '../lib/types'

const HALAL: Record<Halal, string> = { yes: 'Halal', no: 'Not halal', unknown: 'Halal: not sure' }

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' })
}

function bySection(menu: MenuItem[]): [string, MenuItem[]][] {
  const groups = new Map<string, MenuItem[]>()
  for (const m of menu) {
    const key = m.section || 'Other'
    groups.set(key, [...(groups.get(key) ?? []), m])
  }
  return [...groups]
}

export default function RestaurantPage() {
  const { id } = useParams()
  const { restaurants, loading } = useCatalog()
  const r = restaurants.find((x) => x.id === id)

  if (!r) return loading ? <p className="muted">Loading…</p> : <p>Restaurant not found</p>

  const now = new Date()
  const open = isOpenNow(r.openingHours, now)
  const until = closesAt(r.openingHours, now)

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>{r.name}</h1>
        <Link className="button" to={`/r/${r.id}/edit`}>Edit</Link>
      </div>
      {r.summary && <p>{r.summary}</p>}
      <div className="row muted">
        <span>{HALAL[r.halal]}</span>
        {open === null ? (
          <span>Hours unknown</span>
        ) : open ? (
          <span className="open">{until ? `Open until ${until}` : 'Open 24 hours'}</span>
        ) : (
          <span className="closed">Closed now</span>
        )}
        {r.googleRating !== null && <span>★ {r.googleRating.toFixed(1)} on Google</span>}
      </div>
      {r.cuisineTags.length > 0 && <p className="muted">{r.cuisineTags.join(' · ')}</p>}
      <p className="muted">{r.address}</p>
      <a className="button" href={placeUrl(r)} target="_blank" rel="noreferrer">Open in Google Maps</a>

      {r.menu.length === 0 ? (
        <div className="card stack">
          <p>Menu not added yet</p>
          <Link className="button primary" to={`/r/${r.id}/edit`}>Add menu</Link>
        </div>
      ) : (
        <>
          {bySection(r.menu).map(([section, items]) => (
            <section key={section}>
              <h2>{section}</h2>
              <ul className="list">
                {items.map((m) => (
                  <li key={m.id} className="row" style={{ justifyContent: 'space-between', padding: '0.5rem 0' }}>
                    <span>{m.name}</span>
                    <span>{formatRm(m.priceRm)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {r.menuCheckedAt && <p className="muted">Menu last checked {formatDate(r.menuCheckedAt)}</p>}
        </>
      )}
    </div>
  )
}
