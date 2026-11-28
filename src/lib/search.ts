import { distanceKm } from './geo'
import { isOpenNow } from './hours'
import { isMainDish, typicalPrice } from './price'
import type { LatLng, MenuItem, Restaurant } from './types'

export type NearbyFilters = { openNow: boolean; maxPriceRm: number | null; cuisine: string | null; halalOnly: boolean }
export type NearbyRow = { restaurant: Restaurant; distanceKm: number | null; openNow: boolean | null; typicalPriceRm: number | null }
export type FoodHit = { item: MenuItem; restaurant: Restaurant; distanceKm: number | null }

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export function nearbySorted(rs: Restaurant[], here: LatLng | null, now: Date, f: NearbyFilters): NearbyRow[] {
  const cuisine = f.cuisine ? norm(f.cuisine) : null
  return rs
    .map((restaurant) => ({
      restaurant,
      distanceKm: here ? distanceKm(here, restaurant) : null,
      openNow: isOpenNow(restaurant.openingHours, now),
      typicalPriceRm: typicalPrice(restaurant.menu),
    }))
    .filter((row) => !f.openNow || row.openNow === true)
    .filter((row) => f.maxPriceRm === null || row.typicalPriceRm === null || row.typicalPriceRm <= f.maxPriceRm)
    .filter((row) => !f.halalOnly || row.restaurant.halal === 'yes')
    .filter((row) => !cuisine || row.restaurant.cuisineTags.some((t) => norm(t) === cuisine))
    .sort((a, b) =>
      a.distanceKm !== null && b.distanceKm !== null
        ? a.distanceKm - b.distanceKm
        : a.restaurant.name.localeCompare(b.restaurant.name),
    )
}

/** Menu items matching a dish name, an item tag, or the restaurant's cuisine (main dishes only for cuisine). */
export function searchFood(query: string, rs: Restaurant[], here: LatLng | null): FoodHit[] {
  const q = norm(query)
  if (!q) return []
  const hits: FoodHit[] = []
  for (const restaurant of rs) {
    const cuisineMatch = restaurant.cuisineTags.some((t) => norm(t).includes(q))
    const d = here ? distanceKm(here, restaurant) : null
    for (const item of restaurant.menu) {
      const match = norm(item.name).includes(q) || item.tags.some((t) => norm(t).includes(q)) || (cuisineMatch && isMainDish(item))
      if (match) hits.push({ item, restaurant, distanceKm: d })
    }
  }
  return hits.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.item.priceRm - b.item.priceRm)
}
