import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { saveRestaurant } from '../data/catalog'
import { searchPlaces, type PlaceDraft } from '../data/places'
import { useCatalog } from '../hooks/useCatalog'
import { parsePrice } from '../lib/price'
import type { Halal, MenuItem, Restaurant } from '../lib/types'

export const AREAS = ['Bangi Sentral', 'Jalan Diplomatik', 'Other']

type Row = { key: number; section: string; name: string; price: string }
let nextKey = 1
const emptyRow = (section = ''): Row => ({ key: nextKey++, section, name: '', price: '' })
const isBlank = (r: Row) => !r.name.trim() && !r.price.trim()
function rowError(r: Row): string | null {
  if (isBlank(r)) return null
  if (!r.name.trim()) return 'Add a name'
  if (parsePrice(r.price) === null) return 'Check this price'
  return null
}

export default function EditRestaurant() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { restaurants, reload } = useCatalog()
  const existing = id ? restaurants.find((r) => r.id === id) : undefined

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceDraft[] | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [place, setPlace] = useState<PlaceDraft | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [area, setArea] = useState(AREAS[0])
  const [summary, setSummary] = useState('')
  const [tags, setTags] = useState('')
  const [halal, setHalal] = useState<Halal>('unknown')
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const focusKey = useRef<number | null>(null)
  const loadedId = useRef<string | null>(null)

  useEffect(() => {
    if (!existing || loadedId.current === existing.id) return
    loadedId.current = existing.id
    setPlace(existing)
    setName(existing.name)
    setAddress(existing.address)
    setArea(existing.area)
    setSummary(existing.summary)
    setTags(existing.cuisineTags.join(', '))
    setHalal(existing.halal)
    setRows([
      ...existing.menu.map((m) => ({ key: nextKey++, section: m.section, name: m.name, price: String(m.priceRm) })),
      emptyRow(existing.menu.at(-1)?.section),
    ])
  }, [existing])

  useEffect(() => {
    if (focusKey.current === null) return
    document.getElementById(`item-${focusKey.current}`)?.focus()
    focusKey.current = null
  }, [rows])

  async function search(e: FormEvent) {
    e.preventDefault()
    setSearchError(null)
    try {
      setResults(await searchPlaces(query))
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : String(err))
    }
  }

  function choose(d: PlaceDraft) {
    setPlace(d)
    setName(d.name)
    setAddress(d.address)
    setResults(null)
  }

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function addRowAfter(index: number) {
    const row = emptyRow(rows[index].section)
    focusKey.current = row.key
    setRows((rs) => [...rs.slice(0, index + 1), row, ...rs.slice(index + 1)])
  }

  function removeRow(key: number) {
    setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== key) : [emptyRow()]))
  }

  const hasErrors = rows.some((r) => rowError(r) !== null)
  const duplicate = place?.googlePlaceId
    ? restaurants.find((r) => r.googlePlaceId === place.googlePlaceId && r.id !== existing?.id)
    : undefined
  const canSave = place !== null && !duplicate && name.trim() !== '' && !hasErrors && !saving

  async function save() {
    if (!place) return
    setSaving(true)
    setSaveError(null)
    const menu: MenuItem[] = rows
      .filter((r) => !isBlank(r))
      .map((r) => ({
        id: '', restaurantId: existing?.id ?? '', section: r.section.trim(), name: r.name.trim(), priceRm: parsePrice(r.price)!, tags: [],
      }))
    const restaurant: Omit<Restaurant, 'id'> & { id?: string } = {
      ...(existing ? { id: existing.id } : {}),
      googlePlaceId: place.googlePlaceId,
      lat: place.lat,
      lng: place.lng,
      openingHours: place.openingHours,
      googleRating: place.googleRating,
      name: name.trim(),
      address: address.trim(),
      area,
      summary: summary.trim(),
      halal,
      cuisineTags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      menuCheckedAt: existing?.menuCheckedAt ?? null,
      menu,
    }
    try {
      const savedId = await saveRestaurant(restaurant)
      reload()
      navigate(`/r/${savedId}`)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      <h1>{existing ? 'Edit restaurant' : 'Add restaurant'}</h1>

      <form className="row" onSubmit={search}>
        <label style={{ flex: 1 }}>
          Find on Google Maps
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. nasi kandar bangi sentral" />
        </label>
        <button type="submit" disabled={!query.trim()}>Search</button>
      </form>
      {searchError && <p className="error">{searchError}</p>}
      {results && (
        <ul className="list">
          {results.length === 0 && <li className="muted">No places found.</li>}
          {results.map((d) => (
            <li key={d.googlePlaceId}>
              <button type="button" style={{ width: '100%', textAlign: 'left', margin: '0.25rem 0' }} onClick={() => choose(d)}>
                {d.name} <span className="muted">· {d.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {duplicate && (
        <div className="card stack">
          <p style={{ margin: 0 }}>This place is already in the catalog.</p>
          <Link className="button" to={`/r/${duplicate.id}/edit`}>Edit it instead</Link>
        </div>
      )}
      {!place && <p className="muted">Pick the place from Google Maps first, so the app knows where it is and when it opens.</p>}

      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
      <label>
        Area
        <select value={area} onChange={(e) => setArea(e.target.value)}>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      <label>
        Summary
        <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What do they sell? e.g. nasi campur, lots of lauk, cheap" />
      </label>
      <label>Cuisine tags<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="mamak, malay, spicy" /></label>
      <label>
        Halal
        <select value={halal} onChange={(e) => setHalal(e.target.value as Halal)}>
          <option value="unknown">Not sure</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>

      <h2>Menu</h2>
      <p className="muted">Press Enter in a price to add the next item.</p>
      {rows.map((r, i) => {
        const err = rowError(r)
        return (
          <div key={r.key}>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input aria-label={`Section ${i + 1}`} placeholder="Section" value={r.section} style={{ flex: 2 }}
                onChange={(e) => update(r.key, { section: e.target.value })} />
              <input id={`item-${r.key}`} aria-label={`Item ${i + 1}`} placeholder="Item" value={r.name} style={{ flex: 3 }}
                onChange={(e) => update(r.key, { name: e.target.value })} />
              <input aria-label={`Price ${i + 1}`} placeholder="RM" inputMode="decimal" value={r.price} style={{ flex: 1.3 }}
                onChange={(e) => update(r.key, { price: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addRowAfter(i)
                  }
                }} />
              <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => removeRow(r.key)}>×</button>
            </div>
            {err && <p className="error">{err}</p>}
          </div>
        )
      })}
      <button type="button" onClick={() => addRowAfter(rows.length - 1)}>+ Add item</button>

      {saveError && <p className="error">Couldn't save: {saveError}</p>}
      <button className="primary" disabled={!canSave} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  )
}
