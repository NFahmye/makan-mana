import { isShortMapsLink, parseMapsLink } from '../lib/mapsLink'
import type { LatLng } from '../lib/types'

/**
 * Name and pin from a Google Maps link. Share links (maps.app.goo.gl) are opened by this app's own
 * server helper (api/resolve-maps.ts), which only exists on the deployed app, not on localhost.
 */
export async function readMapsLink(text: string): Promise<{ name: string | null; location: LatLng | null }> {
  let url = text.trim()
  if (isShortMapsLink(url)) {
    const res = await fetch(`/api/resolve-maps?url=${encodeURIComponent(url)}`)
    const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null
    if (!body) throw new Error('Share links only work on the live app. Here, paste the coordinates instead.')
    if (!res.ok || !body.url) throw new Error(body.error ?? `Couldn't open that link (${res.status})`)
    url = body.url
  }
  const parsed = parseMapsLink(url)
  if (!parsed) throw new Error("That isn't a Google Maps link")
  return parsed
}
