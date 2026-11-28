import { DEFAULT_PROFILE, type Halal, type MenuItem, type OpeningPeriod, type PickEvent, type Profile, type Restaurant } from '../lib/types'

type Num = number | string
export type RestaurantRow = {
  id: string; google_place_id: string | null; name: string; lat: number; lng: number; address: string; area: string
  opening_hours: OpeningPeriod[] | null; google_rating: Num | null; summary: string; cuisine_tags: string[] | null
  halal: Halal | null; menu_checked_at: string | null
}
export type MenuItemRow = { id: string; restaurant_id: string; section: string; name: string; price_rm: Num; tags: string[] | null }
export type ProfileRow = { user_id: string; budget_rm: Num; max_distance_km: Num; disliked_tags: string[] | null }
export type EventRow = { restaurant_id: string; type: 'visit' | 'skip'; created_at: string }

const num = (v: Num | null) => (v === null ? null : Number(v))

export function rowToMenuItem(row: MenuItemRow): MenuItem {
  return { id: row.id, restaurantId: row.restaurant_id, section: row.section, name: row.name, priceRm: Number(row.price_rm), tags: row.tags ?? [] }
}

export function rowToRestaurant(row: RestaurantRow & { menu_items: MenuItemRow[] | null }): Restaurant {
  return {
    id: row.id, googlePlaceId: row.google_place_id, name: row.name, lat: row.lat, lng: row.lng, address: row.address,
    area: row.area, openingHours: row.opening_hours, googleRating: num(row.google_rating), summary: row.summary,
    cuisineTags: row.cuisine_tags ?? [], halal: row.halal ?? 'unknown', menuCheckedAt: row.menu_checked_at,
    menu: (row.menu_items ?? []).map(rowToMenuItem),
  }
}

export type RestaurantFields = Omit<Restaurant, 'id' | 'menu'> & { id?: string }

export function restaurantToRow(r: RestaurantFields): Partial<RestaurantRow> {
  const row: Partial<RestaurantRow> = {
    google_place_id: r.googlePlaceId, name: r.name, lat: r.lat, lng: r.lng, address: r.address, area: r.area,
    opening_hours: r.openingHours, google_rating: r.googleRating, summary: r.summary, cuisine_tags: r.cuisineTags,
    halal: r.halal, menu_checked_at: r.menuCheckedAt,
  }
  return r.id ? { id: r.id, ...row } : row
}

export function rowToProfile(row: ProfileRow | null): Profile {
  if (!row) return { ...DEFAULT_PROFILE }
  return { budgetRm: Number(row.budget_rm), maxDistanceKm: Number(row.max_distance_km), dislikedTags: row.disliked_tags ?? [] }
}

export const rowToEvent = (row: EventRow): PickEvent => ({ restaurantId: row.restaurant_id, type: row.type, createdAt: row.created_at })
