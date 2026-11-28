import { parsePrice } from './price'

export type ParsedItem = { section: string; name: string; priceRm: number }

const PRICE = String.raw`(?:RM\s*)?(\d{1,5}(?:[.,]\d{1,2})?)`
const PRICE_ONLY = new RegExp(`^${PRICE}$`, 'i')
const WITH_PRICE = new RegExp(String.raw`^(.*?[A-Za-z].*?)[\s.:\-–—_…·]+${PRICE}$`, 'i')
// Phone numbers, postcodes and similar: three or more digits in a row in the name part.
const NOISE = /\d{3,}/

/**
 * Splits menu text copied from a photo (iPhone Live Text, Google Lens) into items.
 * - "Nasi Lemak RM 6.50" on one line, or the name and price on consecutive lines.
 * - Names and prices copied as two separate columns are paired in order.
 * - A line without a price, right before priced items, becomes their section.
 * The person checks the result before saving, so this aims to be helpful, not perfect.
 */
export function parseMenuText(text: string): ParsedItem[] {
  const items: ParsedItem[] = []
  let section = ''
  let pending: string[] = []

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue

    const priceOnly = PRICE_ONLY.exec(line)
    if (priceOnly) {
      const priceRm = parsePrice(priceOnly[1])
      const name = pending.shift()
      if (priceRm !== null && name) items.push({ section, name, priceRm })
      continue
    }

    const withPrice = WITH_PRICE.exec(line)
    if (withPrice) {
      const name = withPrice[1].trim()
      const priceRm = parsePrice(withPrice[2])
      if (priceRm === null || NOISE.test(name)) continue
      if (pending.length) section = pending[pending.length - 1]
      pending = []
      items.push({ section, name, priceRm })
      continue
    }

    if (!NOISE.test(line)) pending.push(line)
  }
  return items
}
