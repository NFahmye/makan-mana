import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { useLocation } from '../hooks/useLocation'
import { formatDistance } from '../lib/geo'
import { formatRm } from '../lib/price'
import { searchFood } from '../lib/search'

export default function SearchFood() {
  const { restaurants } = useCatalog()
  const { here } = useLocation()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setQuery(text), 200)
    return () => clearTimeout(t)
  }, [text])

  const hits = searchFood(query, restaurants, here)

  return (
    <div className="stack">
      <h1>Search food</h1>
      <input aria-label="Search food" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="nasi lemak, chicken chop, mamak…" autoFocus />
      {query.trim() && hits.length === 0 && <p className="muted">No one sells that yet</p>}
      <ul className="list">
        {hits.map(({ item, restaurant, distanceKm }) => (
          <li key={item.id}>
            <Link to={`/r/${restaurant.id}`}>
              {[item.name, formatRm(item.priceRm), restaurant.name, distanceKm !== null ? formatDistance(distanceKm) : null].filter(Boolean).join(' · ')}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
