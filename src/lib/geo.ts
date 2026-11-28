import type { LatLng } from './types'

const R = 6371
const rad = (d: number) => (d * Math.PI) / 180

/** Great-circle distance in km (haversine). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(km: number): string {
  const m = Math.round(km * 1000)
  if (m < 1000) return `${m} m`
  return `${km.toFixed(1)} km`
}

const valid = (lat: number, lng: number): LatLng | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null

/**
 * Reads a location typed or pasted by hand: "2.9628, 101.7592" (long-press a spot in Google Maps to copy it),
 * or a full Google Maps link. Short maps.app.goo.gl links hide the location, so they give null.
 */
export function parseLatLng(text: string): LatLng | null {
  const t = text.trim()
  const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(t)
  if (pin) return valid(Number(pin[1]), Number(pin[2]))
  const view = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(t)
  if (view) return valid(Number(view[1]), Number(view[2]))
  const pair = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(t)
  if (pair) return valid(Number(pair[1]), Number(pair[2]))
  return null
}
