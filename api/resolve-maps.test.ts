import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './resolve-maps'

const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } })
const call = (url: string) => GET(new Request(`https://app.test/api/resolve-maps?url=${encodeURIComponent(url)}`))

afterEach(() => vi.unstubAllGlobals())

describe('resolve-maps', () => {
  it('follows a share link to the full Google Maps address without loading the page', async () => {
    const full = 'https://www.google.com/maps/place/Restoran+Amir/@2.96,101.75,17z/data=!3d2.9628!4d101.7592'
    const fetchMock = vi.fn().mockResolvedValueOnce(redirect(full))
    vi.stubGlobal('fetch', fetchMock)
    const res = await call('https://maps.app.goo.gl/AbC123')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ url: full })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'manual' })
  })

  it('takes the real address out of a cookie-consent detour', async () => {
    const full = 'https://www.google.com/maps/place/X/@2.9,101.7,17z'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(redirect(`https://consent.google.com/m?continue=${encodeURIComponent(full)}&gl=MY`)))
    expect(await (await call('https://maps.app.goo.gl/AbC123')).json()).toEqual({ url: full })
  })

  it('refuses links that are not Google Maps share links', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect((await call('https://example.com/x')).status).toBe(400)
    expect((await call('http://maps.app.goo.gl/AbC')).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stops when a share link leads off Google', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(redirect('https://evil.example/')))
    expect((await call('https://maps.app.goo.gl/AbC123')).status).toBe(502)
  })

  it('reports a dead link', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('nope', { status: 404 })))
    expect((await call('https://maps.app.goo.gl/AbC123')).status).toBe(502)
  })
})
