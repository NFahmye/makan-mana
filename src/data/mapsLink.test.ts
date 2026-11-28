import { afterEach, describe, expect, it, vi } from 'vitest'
import { readMapsLink } from './mapsLink'

const FULL = 'https://www.google.com/maps/place/Restoran+Amir/@2.96,101.75,17z/data=!3d2.9628!4d101.7592'
afterEach(() => vi.unstubAllGlobals())

describe('readMapsLink', () => {
  it('reads a full link without asking the server', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await readMapsLink(FULL)).toEqual({ name: 'Restoran Amir', location: { lat: 2.9628, lng: 101.7592 } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('opens a share link through the app server, then reads it', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ url: FULL }) })
    vi.stubGlobal('fetch', fetchMock)
    expect(await readMapsLink('https://maps.app.goo.gl/AbC123')).toMatchObject({ name: 'Restoran Amir' })
    expect(fetchMock).toHaveBeenCalledWith('/api/resolve-maps?url=https%3A%2F%2Fmaps.app.goo.gl%2FAbC123')
  })

  it("passes on the server's reason when a share link fails", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => ({ error: "That link didn't lead to a place" }) }))
    await expect(readMapsLink('https://maps.app.goo.gl/AbC123')).rejects.toThrow("That link didn't lead to a place")
  })

  it('explains that share links need the live app when the helper is missing (local dev)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError('not json') } }))
    await expect(readMapsLink('https://maps.app.goo.gl/AbC123')).rejects.toThrow(/only work on the live app/)
  })

  it('rejects text that is not a Google Maps link', async () => {
    await expect(readMapsLink('Restoran Amir')).rejects.toThrow("That isn't a Google Maps link")
  })
})
