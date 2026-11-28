import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { saveRestaurant } from '../data/catalog'
import { readMapsLink } from '../data/mapsLink'
import { searchOsm, type PlaceDraft } from '../data/osm'
import { useCatalog } from '../hooks/useCatalog'
import { distanceKm, parseLatLng } from '../lib/geo'
import { formToHours, hoursToForm, type HoursForm } from '../lib/hoursForm'
import { parseMenuText } from '../lib/menuText'
import { parsePrice } from '../lib/price'
import type { Halal, LatLng, MenuItem, Restaurant } from '../lib/types'

const LocationPicker = lazy(() => import('./LocationPicker'))

export const AREAS = ['Bangi Sentral', 'Jalan Diplomatik', 'Other']
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const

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
const fmt = (p: LatLng) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export default function EditRestaurant() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { restaurants, reload } = useCatalog()
  const existing = id ? restaurants.find((r) => r.id === id) : undefined

  const [link, setLink] = useState('')
  const [linkBusy, setLinkBusy] = useState(false)
  const [linkNote, setLinkNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [menuText, setMenuText] = useState('')
  const [menuNote, setMenuNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceDraft[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [pin, setPin] = useState<LatLng | null>(null)
  const [coordText, setCoordText] = useState('')
  const [locError, setLocError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [area, setArea] = useState(AREAS[0])
  const [summary, setSummary] = useState('')
  const [tags, setTags] = useState('')
  const [halal, setHalal] = useState<Halal>('unknown')
  const [hours, setHours] = useState<HoursForm>(() => hoursToForm(null))
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const focusKey = useRef<number | null>(null)
  const loadedId = useRef<string | null>(null)

  useEffect(() => {
    if (!existing || loadedId.current === existing.id) return
    loadedId.current = existing.id
    setPin({ lat: existing.lat, lng: existing.lng })
    setCoordText(fmt(existing))
    setName(existing.name)
    setAddress(existing.address)
    setArea(existing.area)
    setSummary(existing.summary)
    setTags(existing.cuisineTags.join(', '))
    setHalal(existing.halal)
    setHours(hoursToForm(existing.openingHours))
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

  function placePin(p: LatLng) {
    setPin(p)
    setCoordText(fmt(p))
    setLocError(null)
  }

  async function search(e: FormEvent) {
    e.preventDefault()
    setSearchError(null)
    setSearching(true)
    try {
      setResults(await searchOsm(query))
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : String(err))
    } finally {
      setSearching(false)
    }
  }

  function choose(d: PlaceDraft) {
    setName(d.name)
    setAddress(d.address)
    placePin(d)
    setResults(null)
  }

  async function fillFromLink(e: FormEvent) {
    e.preventDefault()
    setLinkNote(null)
    setLinkBusy(true)
    try {
      const got = await readMapsLink(link)
      if (got.name) setName(got.name)
      if (got.location) placePin(got.location)
      setLinkNote(
        got.location
          ? { ok: true, text: got.name ? 'Filled in the name and location.' : 'Filled in the location.' }
          : { ok: false, text: 'Got the name, but this link has no pin. Set the location below.' },
      )
    } catch (err) {
      setLinkNote({ ok: false, text: err instanceof Error ? err.message : String(err) })
    } finally {
      setLinkBusy(false)
    }
  }

  function addPastedMenu() {
    const parsed = parseMenuText(menuText)
    if (parsed.length === 0) {
      setMenuNote({ ok: false, text: "Couldn't find any items with prices. Check the copied text includes the prices." })
      return
    }
    setRows((rs) => [
      ...rs.filter((r) => !isBlank(r)),
      ...parsed.map((p) => ({ key: nextKey++, section: p.section, name: p.name, price: String(p.priceRm) })),
      emptyRow(parsed[parsed.length - 1].section),
    ])
    setMenuText('')
    setMenuNote({ ok: true, text: `Added ${parsed.length} item${parsed.length === 1 ? '' : 's'}. Check them below.` })
  }

  function hereNow() {
    setLocError(null)
    if (!navigator.geolocation) return setLocError("This phone can't share its location")
    navigator.geolocation.getCurrentPosition(
      (pos) => placePin({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setLocError("Couldn't get your location. Check location is on and allowed for this app."),
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  function typeCoords(text: string) {
    setCoordText(text)
    const p = parseLatLng(text)
    if (p) setPin(p)
  }
  const coordUnreadable = coordText.trim() !== '' && parseLatLng(coordText) === null

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function addRowAfter(index: number) {
    const row = emptyRow(rows[index].section)
    focusKey.current = row.key
    setRows((rs) => [...rs.slice(0, index + 1), row, ...rs.slice(index + 1)])
  }

  function removeRow(key: number) {
    setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== key) : [emptyRow()]))
  }

  const toggleDay = (d: number) =>
    setHours((h) => ({ ...h, days: h.days.includes(d) ? h.days.filter((x) => x !== d) : [...h.days, d] }))

  const openingHours = formToHours(hours)
  const hoursIncomplete = hours.mode === 'set' && openingHours === null
  const hasErrors = rows.some((r) => rowError(r) !== null)
  const duplicate = pin && name.trim()
    ? restaurants.find((r) => r.id !== existing?.id && norm(r.name) === norm(name) && distanceKm(r, pin) < 0.3)
    : undefined
  const canSave = pin !== null && !duplicate && name.trim() !== '' && !hasErrors && !hoursIncomplete && !saving

  async function save() {
    if (!pin) return
    setSaving(true)
    setSaveError(null)
    const menu: MenuItem[] = rows
      .filter((r) => !isBlank(r))
      .map((r) => ({
        id: '', restaurantId: existing?.id ?? '', section: r.section.trim(), name: r.name.trim(), priceRm: parsePrice(r.price)!, tags: [],
      }))
    const restaurant: Omit<Restaurant, 'id'> & { id?: string } = {
      ...(existing ? { id: existing.id } : {}),
      googlePlaceId: existing?.googlePlaceId ?? null,
      googleRating: existing?.googleRating ?? null,
      lat: pin.lat,
      lng: pin.lng,
      openingHours,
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

      <form className="row" onSubmit={fillFromLink}>
        <label style={{ flex: 1 }}>
          Google Maps share link
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://maps.app.goo.gl/…" />
        </label>
        <button type="submit" disabled={!link.trim() || linkBusy}>{linkBusy ? 'Reading…' : 'Fill in'}</button>
      </form>
      <p className="muted" style={{ margin: 0 }}>In Google Maps, open the place → Share → Copy link, then paste it here.</p>
      {linkNote && <p className={linkNote.ok ? 'open' : 'error'}>{linkNote.text}</p>}

      <form className="row" onSubmit={search}>
        <label style={{ flex: 1 }}>
          Find on OpenStreetMap (optional)
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Restoran Amir" />
        </label>
        <button type="submit" disabled={!query.trim() || searching}>{searching ? 'Searching…' : 'Search'}</button>
      </form>
      {searchError && <p className="error">{searchError}</p>}
      {results && (
        <ul className="list">
          {results.length === 0 && <li className="muted">Not on OpenStreetMap. Type the details below.</li>}
          {results.map((d) => (
            <li key={`${d.lat},${d.lng},${d.name}`}>
              <button type="button" style={{ width: '100%', textAlign: 'left', margin: '0.25rem 0' }} onClick={() => choose(d)}>
                {d.name} <span className="muted">· {d.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      {duplicate && (
        <div className="card stack">
          <p style={{ margin: 0 }}>This place is already in the catalog.</p>
          <Link className="button" to={`/r/${duplicate.id}/edit`}>Edit it instead</Link>
        </div>
      )}
      <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>

      <h2>Location</h2>
      <p className={pin ? 'open' : 'muted'} style={{ margin: 0 }}>{pin ? 'Location set' : 'No location yet'}</p>
      <div className="row">
        <button type="button" onClick={hereNow}>I'm here now</button>
      </div>
      <label>
        Coordinates or Google Maps link
        <input value={coordText} onChange={(e) => typeCoords(e.target.value)} placeholder="2.9628, 101.7592" />
      </label>
      {coordUnreadable && (
        <p className="error">Can't read a location from that. In Google Maps, long-press the spot and copy the numbers, e.g. 2.9628, 101.7592.</p>
      )}
      {locError && <p className="error">{locError}</p>}
      <p className="muted" style={{ margin: 0 }}>Or tap the map to drop the pin.</p>
      <Suspense fallback={<p className="muted">Loading map…</p>}>
        <LocationPicker value={pin} onPick={placePin} />
      </Suspense>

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

      <label>
        Opening hours
        <select value={hours.mode} onChange={(e) => setHours((h) => ({ ...h, mode: e.target.value as HoursForm['mode'] }))}>
          <option value="unknown">Not sure</option>
          <option value="24h">Open 24 hours</option>
          <option value="set">Set hours</option>
        </select>
      </label>
      {hours.mode === 'set' && (
        <div className="stack">
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <label style={{ flex: 1 }}>Opens<input type="time" value={hours.open} onChange={(e) => setHours((h) => ({ ...h, open: e.target.value }))} /></label>
            <label style={{ flex: 1 }}>Closes<input type="time" value={hours.close} onChange={(e) => setHours((h) => ({ ...h, close: e.target.value }))} /></label>
          </div>
          <div className="row">
            {DAYS.map(([d, label]) => (
              <button key={d} type="button" className="chip" aria-pressed={hours.days.includes(d)} onClick={() => toggleDay(d)}>{label}</button>
            ))}
          </div>
          <p className="muted" style={{ margin: 0 }}>Untick the days it's closed. A closing time after midnight is fine.</p>
          {hoursIncomplete && <p className="error">Pick at least one day and both times</p>}
        </div>
      )}

      <h2>Menu</h2>
      <details className="card">
        <summary>Paste menu text from a photo</summary>
        <div className="stack" style={{ marginTop: '0.5rem' }}>
          <p className="muted" style={{ margin: 0 }}>
            Open a menu photo (on Google Maps or one you took). iPhone: press and hold the text, then Select All → Copy.
            Android: tap Lens → Text → Select all → Copy. Paste it here.
          </p>
          <label>
            Menu text
            <textarea rows={5} value={menuText} onChange={(e) => { setMenuText(e.target.value); setMenuNote(null) }} placeholder={'Nasi Lemak Ayam RM8.50\nTeh Tarik 2.50'} />
          </label>
          <button type="button" disabled={!menuText.trim()} onClick={addPastedMenu}>Add to menu</button>
        </div>
      </details>
      {menuNote && <p className={menuNote.ok ? 'open' : 'error'}>{menuNote.text}</p>}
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

      {!pin && <p className="muted">Set the location so the app can work out how far it is.</p>}
      {saveError && <p className="error">Couldn't save: {saveError}</p>}
      <button className="primary" disabled={!canSave} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  )
}
