import { describe, expect, it } from 'vitest'
import { distanceKm, formatDistance } from './geo'

const UNITEN = { lat: 2.9727, lng: 101.7286 }
const BANGI_SENTRAL = { lat: 2.9628, lng: 101.7592 }

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(UNITEN, UNITEN)).toBe(0)
  })
  it('UNITEN to Bangi Sentral is about 3.5 km', () => {
    const d = distanceKm(UNITEN, BANGI_SENTRAL)
    expect(d).toBeGreaterThan(3.3)
    expect(d).toBeLessThan(3.7)
  })
})

describe('formatDistance', () => {
  it('uses metres under 1 km', () => expect(formatDistance(0.85)).toBe('850 m'))
  it('rounds 999.6 m up to 1.0 km', () => expect(formatDistance(0.9996)).toBe('1.0 km'))
  it('uses one decimal km otherwise', () => expect(formatDistance(2.345)).toBe('2.3 km'))
})
