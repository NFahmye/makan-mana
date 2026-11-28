import type { OpeningPeriod, OpeningPoint, Restaurant } from '../lib/types'

export type PlaceDraft = Pick<Restaurant, 'googlePlaceId' | 'name' | 'lat' | 'lng' | 'address' | 'openingHours' | 'googleRating'>

type GPoint = { day: number; hour?: number; minute?: number }
export type GooglePlace = {
  id: string
  displayName?: { text: string }
  formattedAddress?: string
  location: { latitude: number; longitude: number }
  rating?: number
  regularOpeningHours?: { periods?: { open: GPoint; close?: GPoint }[] }
}

const point = (p: GPoint): OpeningPoint => ({ day: p.day, hour: p.hour ?? 0, minute: p.minute ?? 0 })

export function placeToDraft(p: GooglePlace): PlaceDraft {
  const periods = p.regularOpeningHours?.periods
  return {
    googlePlaceId: p.id,
    name: p.displayName?.text ?? '',
    address: p.formattedAddress ?? '',
    lat: p.location.latitude,
    lng: p.location.longitude,
    googleRating: p.rating ?? null,
    openingHours: periods
      ? periods.map((x): OpeningPeriod => (x.close ? { open: point(x.open), close: point(x.close) } : { open: point(x.open) }))
      : null,
  }
}

// Search is biased to a 20 km circle around UNITEN, covering Bangi, Putrajaya, Cyberjaya and Kajang.
const BIAS = { circle: { center: { latitude: 2.9727, longitude: 101.7286 }, radius: 20000 } }
const FIELDS = 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.regularOpeningHours'

export async function searchPlaces(query: string): Promise<PlaceDraft[]> {
  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined
  if (!key) throw new Error('Google Maps key missing (VITE_GOOGLE_MAPS_KEY)')
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
    body: JSON.stringify({ textQuery: query, locationBias: BIAS }),
  })
  if (!res.ok) throw new Error(`Google Places error ${res.status}`)
  const body = (await res.json()) as { places?: GooglePlace[] }
  return (body.places ?? []).map(placeToDraft)
}
