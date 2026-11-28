import { describe, expect, it } from 'vitest'
import { parsePrice, priceRange, typicalPrice } from './price'
import type { MenuItem } from './types'

const item = (section: string, priceRm: number): MenuItem => ({
  id: `${section}-${priceRm}`, restaurantId: 'r1', section, name: `${section} ${priceRm}`, priceRm, tags: [],
})

describe('parsePrice', () => {
  it.each([
    ['RM 8.50', 8.5],
    ['8,50', 8.5],
    ['  7 ', 7],
    ['rm12', 12],
  ])('reads %j as %d', (input, expected) => expect(parsePrice(input)).toBe(expected))
  it.each(['', 'abc', '0', '-3', '8.5.1', '10000'])('rejects %j', (input) => expect(parsePrice(input)).toBeNull())
})

describe('typicalPrice', () => {
  it('is the median of main dishes, ignoring drinks', () => {
    const menu = [item('Nasi', 8), item('Nasi', 10), item('Nasi', 12), item('Minuman', 2), item('Minuman', 3)]
    expect(typicalPrice(menu)).toBe(10)
  })
  it('averages the middle two for an even count', () => {
    expect(typicalPrice([item('Nasi', 8), item('Nasi', 10)])).toBe(9)
  })
  it('is null when there are only drinks', () => {
    expect(typicalPrice([item('Drinks', 2), item('Air', 3)])).toBeNull()
  })
  it('is null for an empty menu', () => expect(typicalPrice([])).toBeNull())
  it('leaves out sharing buckets and party platters', () => {
    expect(typicalPrice([item('Rice Meals', 10), item('Sharing', 80), item('Party Platter', 200), item('Family Bucket', 60)])).toBe(10)
  })
  it('with a budget, is the median of the mains you can afford', () => {
    expect(typicalPrice([item('Nasi', 8), item('Nasi', 10), item('Nasi', 30), item('Nasi', 40)], 15)).toBe(9)
  })
  it('with a budget, is null when no main fits', () => {
    expect(typicalPrice([item('Nasi', 16), item('Drinks', 3)], 15)).toBeNull()
  })
})

describe('priceRange', () => {
  it('covers every item', () => {
    const menu = [item('Nasi', 8), item('Nasi', 12), item('Minuman', 2)]
    expect(priceRange(menu)).toEqual({ min: 2, max: 12 })
  })
  it('is null for an empty menu', () => expect(priceRange([])).toBeNull())
})
