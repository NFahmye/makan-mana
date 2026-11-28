import { describe, expect, it } from 'vitest'
import { HERE, MONDAY_ONLY, NOW, item, restaurant } from '../test/fixtures'
import { nearbySorted, searchFood, type NearbyFilters } from './search'

const none: NearbyFilters = { openNow: false, maxPriceRm: null, cuisine: null, halalOnly: false }
const names = (rows: { restaurant: { name: string } }[]) => rows.map((r) => r.restaurant.name)

describe('nearbySorted', () => {
  const a = restaurant({ name: 'A', km: 3 })
  const b = restaurant({ name: 'B', km: 1, openingHours: MONDAY_ONLY, price: 20, halal: 'unknown' })
  const c = restaurant({ name: 'C', km: 2, menu: [], cuisineTags: ['Western'] })

  it('sorts by distance', () => expect(names(nearbySorted([a, b, c], HERE, NOW, none))).toEqual(['B', 'C', 'A']))
  it('sorts by name without a location', () => {
    const rows = nearbySorted([c, a, b], null, NOW, none)
    expect(names(rows)).toEqual(['A', 'B', 'C'])
    expect(rows[0].distanceKm).toBeNull()
  })
  it('filters to open now', () => expect(names(nearbySorted([a, b, c], HERE, NOW, { ...none, openNow: true }))).toEqual(['C', 'A']))
  it('filters by max price but keeps unknown prices', () => {
    expect(names(nearbySorted([a, b, c], HERE, NOW, { ...none, maxPriceRm: 15 }))).toEqual(['C', 'A'])
  })
  it('filters halal only', () => expect(names(nearbySorted([a, b], HERE, NOW, { ...none, halalOnly: true }))).toEqual(['A']))
  it('filters by cuisine, ignoring case', () => expect(names(nearbySorted([a, b, c], HERE, NOW, { ...none, cuisine: 'western' }))).toEqual(['C']))
  it('reports open status and typical price', () => {
    const [row] = nearbySorted([b], HERE, NOW, none)
    expect(row.openNow).toBe(false)
    expect(row.typicalPriceRm).toBe(20)
  })
})

describe('searchFood', () => {
  const near = restaurant({ id: 'near', km: 1, menu: [item('near', 'Nasi Lemak Ayam', 9), item('near', 'Teh Tarik', 2, 'Minuman')] })
  const far = restaurant({ id: 'far', km: 4, menu: [item('far', 'nasi lemak biasa', 5)] })
  const cheapNear = restaurant({ id: 'cheap', km: 1, menu: [item('cheap', 'NASI  LEMAK', 6)] })
  const tagged = restaurant({ id: 'tag', km: 2, menu: [item('tag', 'Set A', 12, 'Set', ['western'])], cuisineTags: [] })
  const cuisine = restaurant({ id: 'cui', km: 3, cuisineTags: ['Western'], menu: [item('cui', 'Chicken Chop', 15)] })

  it('matches item names ignoring case and extra spaces, nearest then cheapest', () => {
    const hits = searchFood('  nasi lemak ', [far, near, cheapNear], HERE)
    expect(hits.map((h) => h.item.name)).toEqual(['NASI  LEMAK', 'Nasi Lemak Ayam', 'nasi lemak biasa'])
  })
  it('matches item tags and restaurant cuisine tags', () => {
    expect(searchFood('western', [tagged, cuisine], HERE).map((h) => h.restaurant.id)).toEqual(['tag', 'cui'])
  })
  it('returns nothing for a blank query', () => expect(searchFood('   ', [near], HERE)).toEqual([]))
  it('works without a location', () => expect(searchFood('teh', [near], null)[0].distanceKm).toBeNull())
})
