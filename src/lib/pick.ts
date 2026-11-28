import { distanceKm, formatDistance } from './geo'
import { isOpenNow } from './hours'
import { typicalPrice } from './price'
import type { LatLng, PickEvent, Profile, Restaurant } from './types'

/** typicalPriceRm: typical price of the mains within budget, or of all mains when the budget filter is off; null with no menu. */
export type Suggestion = { restaurant: Restaurant; distanceKm: number; typicalPriceRm: number | null; score: number; reasons: string[] }
/** Filters the person switched off on the Today screen. */
export type IgnoredFilters = Partial<Record<'budget' | 'open' | 'distance' | 'menu', boolean>>
export type PickContext = { here: LatLng; now: Date; profile: Profile; events: PickEvent[]; rng?: () => number; ignore?: IgnoredFilters }
export type EmptyReason = 'closed' | 'too_far' | 'over_budget' | 'disliked' | 'no_data' | 'no_restaurants'

const DAY = 86_400_000
const lower = (tags: string[]) => tags.map((t) => t.trim().toLowerCase())
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

// typicalPriceRm: typical price of the mains within budget (NaN if none); hasMains: any priced main at all.
type Candidate = { restaurant: Restaurant; distanceKm: number; typicalPriceRm: number; allMainsRm: number | null; hasMains: boolean }
type Check = { reason: Exclude<EmptyReason, 'no_restaurants'>; skip?: keyof IgnoredFilters; passes: (c: Candidate, ctx: PickContext) => boolean }

// Order matters: emptyReason breaks ties toward the earlier check. Missing prices are checked after
// closed/too far, so at 1am a menu-less place counts as closed, which is what the user needs to hear.
const CHECKS: Check[] = [
  // Unknown hours (typed in by hand, not filled yet) still count: they rank lower and say so.
  { reason: 'closed', skip: 'open', passes: (c, ctx) => isOpenNow(c.restaurant.openingHours, ctx.now) !== false },
  { reason: 'too_far', skip: 'distance', passes: (c, ctx) => c.distanceKm <= ctx.profile.maxDistanceKm },
  { reason: 'no_data', skip: 'menu', passes: (c) => c.hasMains },
  // A place fits when at least one main dish is within budget, so a chain with RM9 rice meals and RM60 buckets still counts.
  // With no menu there is nothing to judge, so the menu filter decides about those places.
  { reason: 'over_budget', skip: 'budget', passes: (c) => !Number.isNaN(c.typicalPriceRm) || !c.hasMains },
  {
    reason: 'disliked',
    passes: (c, ctx) => {
      const disliked = new Set(lower(ctx.profile.dislikedTags))
      return !lower(c.restaurant.cuisineTags).some((t) => disliked.has(t))
    },
  },
]

function toCandidate(restaurant: Restaurant, here: LatLng, budgetRm: number): Candidate {
  return {
    restaurant,
    distanceKm: distanceKm(here, restaurant),
    typicalPriceRm: typicalPrice(restaurant.menu, budgetRm) ?? Number.NaN,
    allMainsRm: typicalPrice(restaurant.menu),
    hasMains: typicalPrice(restaurant.menu) !== null,
  }
}

/** Runs the filters in order and counts how many places each one removed. */
function filter(restaurants: Restaurant[], ctx: PickContext) {
  const removed = new Map<EmptyReason, number>()
  let left = restaurants.map((r) => toCandidate(r, ctx.here, ctx.profile.budgetRm))
  for (const check of CHECKS) {
    const kept = check.skip && ctx.ignore?.[check.skip] ? left : left.filter((c) => check.passes(c, ctx))
    removed.set(check.reason, (removed.get(check.reason) ?? 0) + left.length - kept.length)
    left = kept
  }
  return { left, removed }
}

function score(c: Candidate, ctx: PickContext, byId: Map<string, Restaurant>) {
  const t = ctx.now.getTime()
  const mine = ctx.events.filter((e) => e.restaurantId === c.restaurant.id)
  const age = (e: PickEvent) => t - new Date(e.createdAt).getTime()
  const visits = mine.filter((e) => e.type === 'visit')
  const lastVisit = visits.length ? Math.min(...visits.map(age)) : null

  const recentTags = new Set(
    ctx.events
      .filter((e) => e.type === 'visit' && age(e) < DAY)
      .flatMap((e) => lower(byId.get(e.restaurantId)?.cuisineTags ?? [])),
  )

  const closeness = 3 * (1 - c.distanceKm / ctx.profile.maxDistanceKm)
  const rating = 2 * clamp(((c.restaurant.googleRating ?? 3.5) - 3) / 2, 0, 1)
  const loyalty = 0.3 * Math.min(visits.filter((e) => age(e) > 3 * DAY).length, 5)
  const skips = -0.5 * mine.filter((e) => e.type === 'skip' && age(e) < 14 * DAY).length
  const recent = lastVisit !== null && lastVisit < 3 * DAY ? -5 : 0
  const sameCuisine = lower(c.restaurant.cuisineTags).some((tag) => recentTags.has(tag)) ? -1.5 : 0
  const unknownHours = c.restaurant.openingHours === null ? -0.5 : 0
  // Places that are only here because a filter is switched off come after the ones that pass every filter.
  const affordable = !Number.isNaN(c.typicalPriceRm)
  const closed = isOpenNow(c.restaurant.openingHours, ctx.now) === false ? -4 : 0
  const outside = (c.hasMains && !affordable ? -2 : 0) + (!c.hasMains ? -2 : 0)
  const noise = (ctx.rng ?? Math.random)()

  const reasons = [`${formatDistance(c.distanceKm)} away`]
  if (!c.hasMains) reasons.push('no menu yet')
  else reasons.push(affordable ? `under your RM${ctx.profile.budgetRm} budget` : `over your RM${ctx.profile.budgetRm} budget`)
  if (lastVisit === null) reasons.push('new for you')
  else if (lastVisit >= 2 * DAY) reasons.push(`haven't been in ${Math.floor(lastVisit / DAY)} days`)
  if (unknownHours) reasons.push('hours unknown')

  return { value: closeness + rating + loyalty + skips + recent + sameCuisine + unknownHours + closed + outside + noise, reasons }
}

/** Places that fit right now, best first. */
export function rankPicks(restaurants: Restaurant[], ctx: PickContext): Suggestion[] {
  const byId = new Map(restaurants.map((r) => [r.id, r]))
  return filter(restaurants, ctx)
    .left.map((c) => {
      const s = score(c, ctx, byId)
      const typicalPriceRm = Number.isNaN(c.typicalPriceRm) ? c.allMainsRm : c.typicalPriceRm
      return { restaurant: c.restaurant, distanceKm: c.distanceKm, typicalPriceRm, score: s.value, reasons: s.reasons }
    })
    .sort((a, b) => b.score - a.score)
}

/** Why nothing fits: the filter that removed the most places. */
export function emptyReason(restaurants: Restaurant[], ctx: PickContext): EmptyReason {
  if (restaurants.length === 0) return 'no_restaurants'
  const { removed } = filter(restaurants, ctx)
  // Missing data is only the answer when nothing else removed anything.
  let best: EmptyReason | null = null
  for (const check of CHECKS) {
    if (check.reason === 'no_data') continue
    const n = removed.get(check.reason) ?? 0
    if (n > 0 && (best === null || n > (removed.get(best) ?? 0))) best = check.reason
  }
  return best ?? 'no_data'
}
