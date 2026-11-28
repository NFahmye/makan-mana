import { describe, expect, it } from 'vitest'
import { emptyReason, rankPicks, type PickContext } from './pick'
import { DEFAULT_PROFILE, type PickEvent, type Restaurant } from './types'

const HERE = { lat: 2.9727, lng: 101.7286 }
const KM_PER_DEG = 111.195
const NOW = new Date(Date.UTC(2026, 10, 28, 4, 0)) // Sat 28 Nov 2026, 12:00 Malaysia time
const DAY = 86_400_000
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString()
const ALWAYS = [{ open: { day: 0, hour: 0, minute: 0 } }]

let n = 0
function r(over: Partial<Restaurant> & { km?: number; price?: number } = {}): Restaurant {
  const { km = 1, price = 10, ...rest } = over
  const id = rest.id ?? `r${++n}`
  return {
    id, googlePlaceId: null, name: id, lat: HERE.lat + km / KM_PER_DEG, lng: HERE.lng, address: '', area: 'Bangi Sentral',
    openingHours: ALWAYS, googleRating: 4.0, summary: '', cuisineTags: [], halal: 'yes', menuCheckedAt: null,
    menu: [{ id: `${id}-m`, restaurantId: id, section: 'Nasi', name: 'Nasi', priceRm: price, tags: [] }],
    ...rest,
  }
}
const ctx = (events: PickEvent[] = [], profile = DEFAULT_PROFILE): PickContext => ({ here: HERE, now: NOW, profile, events, rng: () => 0 })
const ids = (rs: Restaurant[], c: PickContext) => rankPicks(rs, c).map((p) => p.restaurant.id)
const visit = (id: string, days: number): PickEvent => ({ restaurantId: id, type: 'visit', createdAt: ago(days) })
const skip = (id: string, days: number): PickEvent => ({ restaurantId: id, type: 'skip', createdAt: ago(days) })

describe('rankPicks filters', () => {
  it('keeps a place that fits', () => expect(ids([r({ id: 'ok' })], ctx())).toEqual(['ok']))
  it('drops closed places', () => {
    const mondayOnly = [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }]
    expect(ids([r({ openingHours: mondayOnly })], ctx())).toEqual([])
  })
  it('keeps places with unknown hours, ranked below known-open ones and flagged', () => {
    const picks = rankPicks([r({ id: 'unknown', openingHours: null }), r({ id: 'known' })], ctx())
    expect(picks.map((p) => p.restaurant.id)).toEqual(['known', 'unknown'])
    expect(picks[1].reasons).toContain('hours unknown')
    expect(picks[0].reasons).not.toContain('hours unknown')
  })
  it('drops places beyond max distance', () => expect(ids([r({ km: 6 })], ctx())).toEqual([]))
  it('drops places over budget', () => expect(ids([r({ price: 16 })], ctx())).toEqual([]))
  it('keeps a place with some mains in budget and quotes their typical price', () => {
    const m = (name: string, priceRm: number, section = 'Meals') => ({ id: name, restaurantId: 'chain', section, name, priceRm, tags: [] })
    const picks = rankPicks([r({ id: 'chain', menu: [m('Nasi Padu', 8.49), m('Box', 12), m('Zinger Box', 25), m('Bucket', 60, 'Sharing')] })], ctx())
    expect(picks.map((p) => p.restaurant.id)).toEqual(['chain'])
    expect(picks[0].typicalPriceRm).toBe(10.25)
  })
  it('drops places with no menu prices', () => expect(ids([r({ menu: [] })], ctx())).toEqual([]))
  it('drops disliked cuisines, ignoring case', () => {
    const profile = { ...DEFAULT_PROFILE, dislikedTags: ['spicy'] }
    expect(ids([r({ cuisineTags: ['Spicy', 'Thai'] })], ctx([], profile))).toEqual([])
  })
})

describe('rankPicks with filters switched off', () => {
  const mondayOnly = [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }]
  const ig = (ignore: PickContext['ignore']) => ({ ...ctx(), ignore })

  it('can include closed places, after the open ones', () => {
    const rs = [r({ id: 'shut', km: 0.5, openingHours: mondayOnly }), r({ id: 'open', km: 2 })]
    expect(ids(rs, ig({ open: true }))).toEqual(['open', 'shut'])
  })
  it('can include places beyond max distance', () => {
    expect(ids([r({ id: 'far', km: 8 })], ig({ distance: true }))).toEqual(['far'])
  })
  it('can include places over budget, quoting their usual price and saying so', () => {
    const picks = rankPicks([r({ id: 'pricey', price: 30 }), r({ id: 'cheap', km: 3 })], ig({ budget: true }))
    expect(picks.map((p) => p.restaurant.id)).toEqual(['cheap', 'pricey'])
    expect(picks[1].typicalPriceRm).toBe(30)
    expect(picks[1].reasons).toContain('over your RM15 budget')
    expect(picks[1].reasons).not.toContain('under your RM15 budget')
  })
  it('can include places with no menu yet, with no price', () => {
    const picks = rankPicks([r({ id: 'bare', menu: [] })], ig({ menu: true }))
    expect(picks.map((p) => p.restaurant.id)).toEqual(['bare'])
    expect(picks[0].typicalPriceRm).toBeNull()
    expect(picks[0].reasons).toContain('no menu yet')
  })
  it('keeps the other filters when one is off', () => {
    expect(ids([r({ menu: [], km: 9 })], ig({ menu: true }))).toEqual([])
  })
})

describe('rankPicks scoring', () => {
  it('prefers nearer places', () => expect(ids([r({ id: 'far', km: 3 }), r({ id: 'near', km: 1 })], ctx())).toEqual(['near', 'far']))
  it('prefers higher ratings', () => {
    expect(ids([r({ id: 'low', googleRating: 3.2 }), r({ id: 'high', googleRating: 4.6 })], ctx())).toEqual(['high', 'low'])
  })
  it('treats a missing rating as 3.5', () => {
    expect(ids([r({ id: 'none', googleRating: null }), r({ id: 'r36', googleRating: 3.6 }), r({ id: 'r34', googleRating: 3.4 })], ctx()))
      .toEqual(['r36', 'none', 'r34'])
  })
  it('pushes down a place visited 2 days ago', () => {
    expect(ids([r({ id: 'recent' }), r({ id: 'fresh' })], ctx([visit('recent', 2)]))).toEqual(['fresh', 'recent'])
  })
  it('pushes down a place skipped often lately', () => {
    const events = [skip('meh', 1), skip('meh', 3), skip('meh', 10)]
    expect(ids([r({ id: 'meh' }), r({ id: 'other' })], ctx(events))).toEqual(['other', 'meh'])
  })
  it('lifts a place you keep going back to', () => {
    const events = [4, 8, 12, 20].map((d) => visit('fav', d))
    expect(ids([r({ id: 'new' }), r({ id: 'fav' })], ctx(events))).toEqual(['fav', 'new'])
  })
  it('avoids the cuisine you had yesterday', () => {
    const yesterday = r({ id: 'yday', cuisineTags: ['mamak'], km: 9 })
    const events = [{ restaurantId: 'yday', type: 'visit' as const, createdAt: new Date(NOW.getTime() - 23 * 3600_000).toISOString() }]
    expect(ids([yesterday, r({ id: 'mamak2', cuisineTags: ['Mamak'] }), r({ id: 'western', cuisineTags: ['western'] })], ctx(events)))
      .toEqual(['western', 'mamak2'])
  })
})

describe('reasons', () => {
  it('says how far, the budget, and that it is new', () => {
    const [pick] = rankPicks([r({ km: 1, price: 10 })], ctx())
    expect(pick.reasons).toEqual(expect.arrayContaining(['1.0 km away', 'under your RM15 budget', 'new for you']))
    expect(pick.typicalPriceRm).toBe(10)
  })
  it('says how long since the last visit', () => {
    const [pick] = rankPicks([r({ id: 'x' })], ctx([visit('x', 5)]))
    expect(pick.reasons).toContain("haven't been in 5 days")
  })
})

describe('emptyReason', () => {
  it('reports an empty catalog', () => {
    expect(rankPicks([], ctx())).toEqual([])
    expect(emptyReason([], ctx())).toBe('no_restaurants')
  })
  it('reports everything closed', () => {
    const mondayOnly = [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }]
    expect(emptyReason([r({ openingHours: mondayOnly }), r({ openingHours: mondayOnly })], ctx())).toBe('closed')
  })
  it('reports over budget', () => expect(emptyReason([r({ price: 20 }), r({ price: 18 })], ctx())).toBe('over_budget'))
  it('reports too far', () => expect(emptyReason([r({ km: 8 }), r({ price: 20 }), r({ km: 7 })], ctx())).toBe('too_far'))
})

describe('emptyReason late at night', () => {
  const mondayOnly = [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }]
  it('says closed, not missing menus, when menu-less places are closed too', () => {
    const noMenu = Array.from({ length: 6 }, () => r({ menu: [], openingHours: mondayOnly }))
    const menued = Array.from({ length: 4 }, () => r({ openingHours: mondayOnly }))
    expect(emptyReason([...noMenu, ...menued], ctx())).toBe('closed')
  })
  it('prefers a real reason over missing data', () => {
    const noMenu = Array.from({ length: 6 }, () => r({ menu: [] }))
    expect(emptyReason([...noMenu, r({ price: 20 }), r({ price: 30 })], ctx())).toBe('over_budget')
  })
  it('still reports missing data when that is the only reason', () => {
    expect(emptyReason([r({ menu: [] }), r({ openingHours: null, menu: [] })], ctx())).toBe('no_data')
  })
})
