import { describe, expect, it } from 'vitest'
import { closesAt, isOpenNow } from './hours'
import type { OpeningPeriod } from './types'

// Malaysia time (UTC+8) on dates in the week of Mon 23 Nov 2026.
const myt = (day: number, h: number, m = 0) => new Date(Date.UTC(2026, 10, day, h - 8, m))
const MON = 23, SAT = 28, SUN = 29

const p = (od: number, oh: number, cd: number, ch: number): OpeningPeriod => ({
  open: { day: od, hour: oh, minute: 0 },
  close: { day: cd, hour: ch, minute: 0 },
})

describe('isOpenNow', () => {
  const monday = [p(1, 11, 1, 22)]
  it('is open inside the period', () => expect(isOpenNow(monday, myt(MON, 12))).toBe(true))
  it('is closed after closing time', () => expect(isOpenNow(monday, myt(MON, 22, 30))).toBe(false))
  it('handles overnight periods (Fri 7pm to Sat 3am)', () => {
    expect(isOpenNow([p(5, 19, 6, 3)], myt(SAT, 1))).toBe(true)
  })
  it('handles the Saturday to Sunday week wrap', () => {
    expect(isOpenNow([p(6, 20, 0, 2)], myt(SUN, 1, 30))).toBe(true)
  })
  it('treats a period with no close as 24 hours', () => {
    expect(isOpenNow([{ open: { day: 0, hour: 0, minute: 0 } }], myt(MON, 4))).toBe(true)
  })
  it('returns null when hours are unknown', () => expect(isOpenNow(null, myt(MON, 12))).toBeNull())
  it('is closed with no periods', () => expect(isOpenNow([], myt(MON, 12))).toBe(false))
})

describe('closesAt', () => {
  it('formats an evening closing time', () => {
    expect(closesAt([p(1, 11, 1, 22)], myt(MON, 12))).toBe('10:00 pm')
  })
  it('gives the overnight closing time', () => {
    expect(closesAt([p(5, 19, 6, 3)], myt(SAT, 1))).toBe('3:00 am')
  })
  it('is null when closed, unknown, or 24 hours', () => {
    expect(closesAt([p(1, 11, 1, 22)], myt(MON, 23))).toBeNull()
    expect(closesAt(null, myt(MON, 12))).toBeNull()
    expect(closesAt([{ open: { day: 0, hour: 0, minute: 0 } }], myt(MON, 12))).toBeNull()
  })
})
