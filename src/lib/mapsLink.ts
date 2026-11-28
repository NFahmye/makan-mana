import { parseLatLng } from './geo'
import type { LatLng } from './types'

const GOOGLE_HOST = /^(www\.|maps\.)?google\.[a-z.]+$/

/** A Google Maps share link (maps.app.goo.gl/…), which hides the place until it is opened. */
export function isShortMapsLink(text: string): boolean {
  try {
    const u = new URL(text.trim())
    return u.hostname === 'maps.app.goo.gl' || (u.hostname === 'goo.gl' && u.pathname.startsWith('/maps'))
  } catch {
    return false
  }
}

/** Name and pin from a full Google Maps link; either may be missing. null when it isn't a Google Maps link. */
export function parseMapsLink(text: string): { name: string | null; location: LatLng | null } | null {
  let u: URL
  try {
    u = new URL(text.trim())
  } catch {
    return null
  }
  if (!GOOGLE_HOST.test(u.hostname) || !(u.hostname.startsWith('maps.') || u.pathname.startsWith('/maps'))) return null

  const place = /\/maps\/place\/([^/]+)/.exec(u.pathname)
  const q = u.searchParams.get('q')?.trim() ?? ''
  const qLocation = q ? parseLatLng(q) : null

  let name: string | null = null
  if (place) name = decodeURIComponent(place[1].replace(/\+/g, ' ')).trim() || null
  else if (q && !qLocation) name = q.split(',')[0].trim() || null

  return { name, location: parseLatLng(u.toString()) ?? qLocation }
}
