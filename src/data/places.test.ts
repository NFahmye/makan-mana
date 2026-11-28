import { describe, expect, it } from 'vitest'
import { placeToDraft } from './places'

const place = {
  id: 'ChIJ123', displayName: { text: 'Restoran Nasi Kandar' }, formattedAddress: 'Bangi Sentral, 43650 Bangi',
  location: { latitude: 2.9628, longitude: 101.7592 }, rating: 4.1,
  regularOpeningHours: { periods: [{ open: { day: 1, hour: 7, minute: 0 }, close: { day: 2, hour: 2, minute: 0 } }] },
}

describe('placeToDraft', () => {
  it('maps a Google place', () => {
    expect(placeToDraft(place)).toEqual({
      googlePlaceId: 'ChIJ123', name: 'Restoran Nasi Kandar', address: 'Bangi Sentral, 43650 Bangi', lat: 2.9628, lng: 101.7592,
      googleRating: 4.1, openingHours: [{ open: { day: 1, hour: 7, minute: 0 }, close: { day: 2, hour: 2, minute: 0 } }],
    })
  })
  it('keeps 24-hour periods without a close', () => {
    const d = placeToDraft({ ...place, regularOpeningHours: { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] } })
    expect(d.openingHours).toEqual([{ open: { day: 0, hour: 0, minute: 0 } }])
  })
  it('uses null for missing hours and rating', () => {
    const { regularOpeningHours: _h, rating: _r, ...bare } = place
    expect(placeToDraft(bare)).toMatchObject({ openingHours: null, googleRating: null })
  })
})
