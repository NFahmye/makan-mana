import type { Restaurant } from './types'

type Place = Pick<Restaurant, 'lat' | 'lng' | 'googlePlaceId'>

export function placeUrl(r: Place): string {
  const id = r.googlePlaceId ? `&query_place_id=${encodeURIComponent(r.googlePlaceId)}` : ''
  return `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}${id}`
}

export function directionsUrl(r: Place): string {
  const id = r.googlePlaceId ? `&destination_place_id=${encodeURIComponent(r.googlePlaceId)}` : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}${id}`
}
