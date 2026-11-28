import type { MenuItem } from './types'

// Not a one-person meal: drinks, sides, desserts, and food to share (buckets, platters).
const NOT_MAIN = /drink|minuman|air|beverage|side|tambah|add.?on|dessert|pencuci|sharing|party|platter|bucket/i

/** Reads what someone typed as a price ("RM 8.50", "8,50"). Returns null unless it is a positive number. */
export function parsePrice(input: string): number | null {
  const s = input.trim().replace(/^rm\s*/i, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  // The database column is numeric(6,2), so 9999.99 is the most it can hold.
  return n > 0 && n < 10000 ? n : null
}

export const isMainDish = (item: MenuItem) => !NOT_MAIN.test(item.section)

/** Median price of main dishes (only those within `budgetRm`, if given), or null when there are none. */
export function typicalPrice(menu: MenuItem[], budgetRm?: number): number | null {
  const prices = menu
    .filter((i) => isMainDish(i) && (budgetRm === undefined || i.priceRm <= budgetRm))
    .map((i) => i.priceRm)
    .sort((a, b) => a - b)
  if (prices.length === 0) return null
  const mid = Math.floor(prices.length / 2)
  const m = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2
  return Math.round(m * 100) / 100
}

export function priceRange(menu: MenuItem[]): { min: number; max: number } | null {
  if (menu.length === 0) return null
  const prices = menu.map((i) => i.priceRm)
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export const formatRm = (n: number) => `RM${Number.isInteger(n) ? n : n.toFixed(2)}`
