import { describe, expect, it } from 'vitest'
import { parseMenuText } from './menuText'

describe('parseMenuText', () => {
  it('reads one item and price per line, in the common menu styles', () => {
    expect(parseMenuText('Nasi Lemak Ayam RM 8.50\nTeh Tarik 2.50\nTeh Ais ....... RM2.80\nRoti Canai - 1,80')).toEqual([
      { section: '', name: 'Nasi Lemak Ayam', priceRm: 8.5 },
      { section: '', name: 'Teh Tarik', priceRm: 2.5 },
      { section: '', name: 'Teh Ais', priceRm: 2.8 },
      { section: '', name: 'Roti Canai', priceRm: 1.8 },
    ])
  })

  it('uses a line without a price as the section for the items under it', () => {
    expect(parseMenuText('NASI\nNasi Goreng 7.00\nNasi Pattaya 8.00\n\nMINUMAN\nMilo Ais 3.50')).toEqual([
      { section: 'NASI', name: 'Nasi Goreng', priceRm: 7 },
      { section: 'NASI', name: 'Nasi Pattaya', priceRm: 8 },
      { section: 'MINUMAN', name: 'Milo Ais', priceRm: 3.5 },
    ])
  })

  it('pairs a name with a price on the next line', () => {
    expect(parseMenuText('Mee Goreng Mamak\nRM 7.50')).toEqual([{ section: '', name: 'Mee Goreng Mamak', priceRm: 7.5 }])
  })

  it('pairs names and prices copied as two separate columns', () => {
    expect(parseMenuText('Nasi Lemak\nNasi Kerabu\nLaksa\n6.00\n8.50\n7.00')).toEqual([
      { section: '', name: 'Nasi Lemak', priceRm: 6 },
      { section: '', name: 'Nasi Kerabu', priceRm: 8.5 },
      { section: '', name: 'Laksa', priceRm: 7 },
    ])
  })

  it('skips lines it cannot use and impossible prices', () => {
    expect(parseMenuText('   \n12.00\nTel: 012-345 6789\nSuper Set 99999')).toEqual([])
  })
})
