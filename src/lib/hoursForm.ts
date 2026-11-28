import type { OpeningPeriod } from './types'

/** The simple hours form: same opening and closing time on every ticked day. days: 0 = Sunday. */
export type HoursForm = { mode: 'unknown' | '24h' | 'set'; days: number[]; open: string; close: string }

const DEFAULT: HoursForm = { mode: 'unknown', days: [0, 1, 2, 3, 4, 5, 6], open: '11:00', close: '22:00' }

function time(t: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim())
  if (!m) return null
  const hour = Number(m[1]), minute = Number(m[2])
  return hour < 24 && minute < 60 ? { hour, minute } : null
}
const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`

/** null means "hours unknown". A closing time at or before the opening time closes the next day. */
export function formToHours(f: HoursForm): OpeningPeriod[] | null {
  if (f.mode === 'unknown') return null
  if (f.mode === '24h') return [{ open: { day: 0, hour: 0, minute: 0 } }]
  const o = time(f.open), c = time(f.close)
  if (!o || !c || f.days.length === 0) return null
  const overnight = c.hour * 60 + c.minute <= o.hour * 60 + o.minute
  return [...f.days].sort((a, b) => a - b).map((day) => ({
    open: { day, ...o },
    close: { day: overnight ? (day + 1) % 7 : day, ...c },
  }))
}

/** Reads saved hours back into the form. Uneven hours (e.g. from Google) show the first day's times. */
export function hoursToForm(periods: OpeningPeriod[] | null): HoursForm {
  if (periods === null || periods.length === 0) return { ...DEFAULT }
  if (periods.some((p) => !p.close)) return { ...DEFAULT, mode: '24h' }
  const first = periods[0]
  return {
    mode: 'set',
    days: [...new Set(periods.map((p) => p.open.day))].sort((a, b) => a - b),
    open: hhmm(first.open.hour, first.open.minute),
    close: hhmm(first.close!.hour, first.close!.minute),
  }
}
