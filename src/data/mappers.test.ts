import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE } from '../lib/types'
import { restaurantToRow, rowToEvent, rowToProfile, rowToRestaurant, type RestaurantRow } from './mappers'

const row: RestaurantRow & { menu_items: any[] } = {
  id: 'r1', google_place_id: 'gp1', name: 'Restoran Bangi', lat: 2.96, lng: 101.75, address: 'Bangi Sentral',
  area: 'Bangi Sentral', opening_hours: [{ open: { day: 1, hour: 8, minute: 0 }, close: { day: 1, hour: 22, minute: 0 } }],
  google_rating: 4.2, summary: 'Nasi campur', cuisine_tags: ['malay'], halal: 'yes', menu_checked_at: '2026-11-03T04:00:00Z',
  menu_items: [{ id: 'm1', restaurant_id: 'r1', section: 'Nasi', name: 'Nasi Ayam', price_rm: '8.50', tags: null }],
}

describe('rowToRestaurant', () => {
  it('maps snake_case rows to a Restaurant with its menu', () => {
    const r = rowToRestaurant(row)
    expect(r).toMatchObject({ id: 'r1', googlePlaceId: 'gp1', googleRating: 4.2, cuisineTags: ['malay'], menuCheckedAt: '2026-11-03T04:00:00Z' })
    expect(r.menu).toEqual([{ id: 'm1', restaurantId: 'r1', section: 'Nasi', name: 'Nasi Ayam', priceRm: 8.5, tags: [] }])
    expect(r.openingHours?.[0].close?.hour).toBe(22)
  })
  it('defaults missing arrays and halal', () => {
    const r = rowToRestaurant({ ...row, cuisine_tags: null, halal: null, menu_items: [] } as any)
    expect(r.cuisineTags).toEqual([])
    expect(r.halal).toBe('unknown')
  })
})

describe('restaurantToRow', () => {
  it('round-trips', () => {
    const { menu: _menu, ...r } = rowToRestaurant(row)
    const { menu_items: _items, ...expected } = row
    expect(restaurantToRow(r)).toEqual(expected)
  })
  it('leaves out id for a new restaurant', () => {
    const { menu: _menu, id: _id, ...r } = rowToRestaurant(row)
    expect(restaurantToRow(r)).not.toHaveProperty('id')
  })
})

describe('rowToProfile', () => {
  it('gives the default profile when there is no row', () => expect(rowToProfile(null)).toEqual(DEFAULT_PROFILE))
  it('maps numbers stored as strings', () => {
    expect(rowToProfile({ user_id: 'u', budget_rm: '12.00', max_distance_km: 3, disliked_tags: ['spicy'] }))
      .toEqual({ budgetRm: 12, maxDistanceKm: 3, dislikedTags: ['spicy'] })
  })
})

describe('rowToEvent', () => {
  it('maps an event row', () => {
    expect(rowToEvent({ restaurant_id: 'r1', type: 'visit', created_at: '2026-11-28T04:00:00Z' }))
      .toEqual({ restaurantId: 'r1', type: 'visit', createdAt: '2026-11-28T04:00:00Z' })
  })
})
