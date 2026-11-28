// Vercel function: /api/resolve-maps?url=<Google Maps share link>
// Share links (maps.app.goo.gl/…) hide the place. This follows the link's redirects, without loading
// any page, and returns the full Google Maps address, which holds the name and pin.
// Only Google share links are accepted and only Google addresses are followed, so it can't be used as an open proxy.

const MAX_HOPS = 5

const isShareLink = (u: URL) =>
  u.protocol === 'https:' && (u.hostname === 'maps.app.goo.gl' || (u.hostname === 'goo.gl' && u.pathname.startsWith('/maps')))

const isMapsPage = (u: URL) =>
  u.protocol === 'https:' && /^(www\.|maps\.)?google\.[a-z.]+$/.test(u.hostname) && (u.hostname.startsWith('maps.') || u.pathname.startsWith('/maps'))

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': status === 200 ? 'public, max-age=86400' : 'no-store' },
  })

export async function GET(request: Request): Promise<Response> {
  let current: URL
  try {
    current = new URL(new URL(request.url).searchParams.get('url') ?? '')
  } catch {
    return json({ error: 'Paste a Google Maps share link' }, 400)
  }
  if (!isShareLink(current)) return json({ error: 'Only Google Maps share links work here' }, 400)

  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const res = await fetch(current, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (makan-mana link reader)' } })
    const location = res.headers.get('location')
    if (res.status < 300 || res.status >= 400 || !location) return json({ error: "That link didn't lead to a place" }, 502)

    let next = new URL(location, current)
    if (next.hostname === 'consent.google.com') {
      const real = next.searchParams.get('continue')
      if (!real) return json({ error: "That link didn't lead to a place" }, 502)
      next = new URL(real)
    }
    if (isMapsPage(next)) return json({ url: next.toString() })
    if (!isShareLink(next)) return json({ error: "That link didn't lead to a Google Maps place" }, 502)
    current = next
  }
  return json({ error: 'Too many redirects' }, 502)
}
