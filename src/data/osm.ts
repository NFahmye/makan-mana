import type { LatLng } from '../lib/types'

export type PlaceDraft = LatLng & { name: string; address: string }
export type NominatimResult = { name?: string; display_name: string; lat: string; lon: string }

export function osmToDraft(r: NominatimResult): PlaceDraft {
  const parts = r.display_name.split(',').map((s) => s.trim())
  const name = r.name?.trim() || parts[0]
  const rest = parts[0] === name ? parts.slice(1) : parts
  return { name, address: rest.slice(0, 3).join(', '), lat: Number(r.lat), lng: Number(r.lon) }
}

// Bangi, Putrajaya, Cyberjaya and Kajang (lng/lat box around UNITEN).
const VIEWBOX = '101.55,3.10,101.90,2.80'

/** Free OpenStreetMap search (Nominatim). Called only when you press Search, as its usage policy asks. */
export async function searchOsm(query: string): Promise<PlaceDraft[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.search = new URLSearchParams({
    q: query, format: 'jsonv2', limit: '8', countrycodes: 'my', viewbox: VIEWBOX, bounded: '1',
  }).toString()
  const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Couldn't search OpenStreetMap (${res.status})`)
  return ((await res.json()) as NominatimResult[]).map(osmToDraft)
}
