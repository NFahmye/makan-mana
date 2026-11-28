import { describe, expect, it } from 'vitest'
import { distanceKm, formatDistance, parseLatLng } from './geo'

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

describe('parseLatLng', () => {
  it('reads coordinates copied from Google Maps', () => {
    expect(parseLatLng('2.9628, 101.7592')).toEqual({ lat: 2.9628, lng: 101.7592 })
    expect(parseLatLng(' 2.9628,101.7592 ')).toEqual({ lat: 2.9628, lng: 101.7592 })
  })
  it('reads the pin from a full Google Maps place link, preferring it over the view centre', () => {
    const url = 'https://www.google.com/maps/place/Restoran+Amir/@2.96,101.75,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x1!8m2!3d2.9628!4d101.7592'
    expect(parseLatLng(url)).toEqual({ lat: 2.9628, lng: 101.7592 })
  })
  it('falls back to the @ view centre in a link', () => {
    expect(parseLatLng('https://www.google.com/maps/@2.9628,101.7592,17z')).toEqual({ lat: 2.9628, lng: 101.7592 })
  })
  it('rejects text that is not a location', () => {
    expect(parseLatLng('Restoran Amir')).toBeNull()
    expect(parseLatLng('https://maps.app.goo.gl/abc123')).toBeNull()
    expect(parseLatLng('200, 101')).toBeNull()
  })
})
