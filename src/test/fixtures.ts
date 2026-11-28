import type { MenuItem, Restaurant } from '../lib/types'

export const HERE = { lat: 2.9727, lng: 101.7286 }
/** Sat 28 Nov 2026, 12:00 Malaysia time. */
export const NOW = new Date(Date.UTC(2026, 10, 28, 4, 0))
export const ALWAYS = [{ open: { day: 0, hour: 0, minute: 0 } }]
export const MONDAY_ONLY = [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }]

let n = 0
export function item(restaurantId: string, name: string, priceRm: number, section = 'Nasi', tags: string[] = []): MenuItem {
  return { id: `${restaurantId}-${++n}`, restaurantId, section, name, priceRm, tags }
}

/** A restaurant `km` north of HERE, open 24h, rated 4.0, one RM`price` main. */
export function restaurant(over: Partial<Restaurant> & { km?: number; price?: number } = {}): Restaurant {
  const { km = 1, price = 10, ...rest } = over
  const id = rest.id ?? `r${++n}`
  return {
    id, googlePlaceId: `place-${id}`, name: id, lat: HERE.lat + km / 111.195, lng: HERE.lng, address: 'Jalan 9/1, Bangi',
    area: 'Bangi Sentral', openingHours: ALWAYS, googleRating: 4.0, summary: '', cuisineTags: [], halal: 'yes',
    menuCheckedAt: null, menu: [item(id, 'Nasi Ayam', price)],
    ...rest,
  }
}
