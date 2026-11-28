import { afterEach, describe, expect, it, vi } from 'vitest'
import { osmToDraft, searchOsm } from './osm'

const hit = {
  name: 'Restoran Amir', display_name: 'Restoran Amir, Jalan 9/1, Seksyen 9, Bandar Baru Bangi, Selangor, 43650, Malaysia',
  lat: '2.9628', lon: '101.7592',
}

afterEach(() => vi.unstubAllGlobals())

describe('osmToDraft', () => {
  it('maps a Nominatim result to a name, short address and location', () => {
    expect(osmToDraft(hit)).toEqual({ name: 'Restoran Amir', address: 'Jalan 9/1, Seksyen 9, Bandar Baru Bangi', lat: 2.9628, lng: 101.7592 })
  })
  it('uses the first part of the address when there is no name', () => {
    expect(osmToDraft({ ...hit, name: '' }).name).toBe('Restoran Amir')
  })
})

describe('searchOsm', () => {
  it('searches inside the UNITEN area and maps results', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [hit] })
    vi.stubGlobal('fetch', fetchMock)
    expect(await searchOsm('amir')).toEqual([osmToDraft(hit)])
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.hostname).toBe('nominatim.openstreetmap.org')
    expect(url.searchParams.get('q')).toBe('amir')
    expect(url.searchParams.get('bounded')).toBe('1')
    expect(url.searchParams.get('countrycodes')).toBe('my')
  })
  it('throws a readable error when the service fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    await expect(searchOsm('amir')).rejects.toThrow("Couldn't search OpenStreetMap (503)")
  })
})
