import { describe, expect, it } from 'vitest'
import { isShortMapsLink, parseMapsLink } from './mapsLink'

describe('isShortMapsLink', () => {
  it('spots share links', () => {
    expect(isShortMapsLink('https://maps.app.goo.gl/AbC123xyz')).toBe(true)
    expect(isShortMapsLink(' https://goo.gl/maps/AbC123 ')).toBe(true)
  })
  it('ignores other text', () => {
    expect(isShortMapsLink('https://www.google.com/maps/place/X/@2.9,101.7,17z')).toBe(false)
    expect(isShortMapsLink('https://goo.gl/other')).toBe(false)
    expect(isShortMapsLink('Restoran Amir')).toBe(false)
  })
})

describe('parseMapsLink', () => {
  it('reads the name and pin from a place link', () => {
    const url = 'https://www.google.com/maps/place/Restoran+Amir+%26+Sons/@2.96,101.75,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x1!8m2!3d2.9628!4d101.7592!16s'
    expect(parseMapsLink(url)).toEqual({ name: 'Restoran Amir & Sons', location: { lat: 2.9628, lng: 101.7592 } })
  })
  it('reads the name from a search-style link and leaves the location empty when it has none', () => {
    const url = 'https://maps.google.com/?q=Warung+Kak+Na,+Jalan+9/1,+Bangi&ftid=0x31cdb:0x1&entry=gps'
    expect(parseMapsLink(url)).toEqual({ name: 'Warung Kak Na', location: null })
  })
  it('reads a pin dropped without a name', () => {
    expect(parseMapsLink('https://www.google.com/maps?q=2.9628,101.7592')).toEqual({ name: null, location: { lat: 2.9628, lng: 101.7592 } })
  })
  it('returns null for links that are not Google Maps', () => {
    expect(parseMapsLink('https://example.com/maps/place/X')).toBeNull()
    expect(parseMapsLink('not a link')).toBeNull()
  })
})
