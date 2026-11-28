export type LatLng = { lat: number; lng: number }
export type Halal = 'yes' | 'no' | 'unknown'
/** day 0 = Sunday, as in Google Places. */
export type OpeningPoint = { day: number; hour: number; minute: number }
/** No `close` means open 24 hours. */
export type OpeningPeriod = { open: OpeningPoint; close?: OpeningPoint }
export type MenuItem = {
  id: string
  restaurantId: string
  section: string
  name: string
  priceRm: number
  tags: string[]
}
export type Restaurant = {
  id: string
  googlePlaceId: string | null
  name: string
  lat: number
  lng: number
  address: string
  area: string
  openingHours: OpeningPeriod[] | null
  googleRating: number | null
  summary: string
  cuisineTags: string[]
  halal: Halal
  menuCheckedAt: string | null
  menu: MenuItem[]
}
export type Profile = { budgetRm: number; maxDistanceKm: number; dislikedTags: string[] }
export type PickEvent = { restaurantId: string; type: 'visit' | 'skip'; createdAt: string }
export const DEFAULT_PROFILE: Profile = { budgetRm: 15, maxDistanceKm: 5, dislikedTags: [] }
