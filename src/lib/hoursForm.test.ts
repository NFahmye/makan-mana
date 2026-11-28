import { describe, expect, it } from 'vitest'
import { formToHours, hoursToForm } from './hoursForm'
import { isOpenNow } from './hours'

const myt = (day: number, h: number, m = 0) => new Date(Date.UTC(2026, 10, day, h - 8, m)) // week of Mon 23 Nov 2026
const MON = 23, TUE = 24, SUN = 29

describe('formToHours', () => {
  it('gives null when hours are not known', () => {
    expect(formToHours({ mode: 'unknown', days: [], open: '', close: '' })).toBeNull()
  })
  it('gives a single always-open period for 24 hours', () => {
    expect(formToHours({ mode: '24h', days: [], open: '', close: '' })).toEqual([{ open: { day: 0, hour: 0, minute: 0 } }])
  })
  it('makes one period per open day', () => {
    expect(formToHours({ mode: 'set', days: [1, 2], open: '11:00', close: '22:30' })).toEqual([
      { open: { day: 1, hour: 11, minute: 0 }, close: { day: 1, hour: 22, minute: 30 } },
      { open: { day: 2, hour: 11, minute: 0 }, close: { day: 2, hour: 22, minute: 30 } },
    ])
  })
  it('closes on the next day when closing is after midnight', () => {
    const h = formToHours({ mode: 'set', days: [6], open: '18:00', close: '02:00' })
    expect(h).toEqual([{ open: { day: 6, hour: 18, minute: 0 }, close: { day: 0, hour: 2, minute: 0 } }])
    expect(isOpenNow(h, myt(SUN, 1))).toBe(true)
  })
  it('respects closed days', () => {
    const h = formToHours({ mode: 'set', days: [2, 3, 4, 5, 6, 0], open: '08:00', close: '17:00' })
    expect(isOpenNow(h, myt(MON, 12))).toBe(false)
    expect(isOpenNow(h, myt(TUE, 12))).toBe(true)
  })
  it('gives null when a time is missing or no day is ticked', () => {
    expect(formToHours({ mode: 'set', days: [1], open: '', close: '22:00' })).toBeNull()
    expect(formToHours({ mode: 'set', days: [], open: '08:00', close: '22:00' })).toBeNull()
  })
})

describe('hoursToForm', () => {
  it('round-trips hours set in the form', () => {
    const form = { mode: 'set' as const, days: [1, 2, 3], open: '07:30', close: '01:00' }
    expect(hoursToForm(formToHours(form))).toEqual(form)
  })
  it('reads unknown and 24-hour hours', () => {
    expect(hoursToForm(null).mode).toBe('unknown')
    expect(hoursToForm([{ open: { day: 0, hour: 0, minute: 0 } }]).mode).toBe('24h')
  })
  it('defaults to every day 11am to 10pm when unknown', () => {
    expect(hoursToForm(null)).toEqual({ mode: 'unknown', days: [0, 1, 2, 3, 4, 5, 6], open: '11:00', close: '22:00' })
  })
})
