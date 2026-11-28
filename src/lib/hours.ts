import type { OpeningPeriod, OpeningPoint } from './types'

const DAY = 24 * 60
const WEEK = 7 * DAY
const MYT_OFFSET_MS = 8 * 3600_000

/** Minutes since Sunday 00:00, Malaysia time (UTC+8, no DST). */
function mytWeekMinutes(d: Date): number {
  const t = new Date(d.getTime() + MYT_OFFSET_MS)
  return t.getUTCDay() * DAY + t.getUTCHours() * 60 + t.getUTCMinutes()
}

const wm = (p: OpeningPoint) => p.day * DAY + p.hour * 60 + p.minute

/** The period open at `now`, if any. Handles overnight and Saturday-to-Sunday periods. */
function currentPeriod(periods: OpeningPeriod[], now: Date): OpeningPeriod | undefined {
  const n = mytWeekMinutes(now)
  return periods.find((p) => {
    if (!p.close) return true
    const start = wm(p.open)
    let end = wm(p.close)
    if (end <= start) end += WEEK
    return (start <= n && n < end) || (start <= n + WEEK && n + WEEK < end)
  })
}

/** true/false, or null when the hours are not known. */
export function isOpenNow(periods: OpeningPeriod[] | null, now: Date): boolean | null {
  if (periods === null) return null
  return currentPeriod(periods, now) !== undefined
}

/** "10:00 pm" for the period open now; null when unknown, closed, or open 24 hours. */
export function closesAt(periods: OpeningPeriod[] | null, now: Date): string | null {
  if (periods === null) return null
  const close = currentPeriod(periods, now)?.close
  if (!close) return null
  const h12 = close.hour % 12 === 0 ? 12 : close.hour % 12
  return `${h12}:${String(close.minute).padStart(2, '0')} ${close.hour < 12 ? 'am' : 'pm'}`
}
