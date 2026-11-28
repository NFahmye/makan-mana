import { beforeEach, describe, expect, it, vi } from 'vitest'
import { restaurant } from '../test/fixtures'
import { saveRestaurant } from './catalog'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: { rpc: mocks.rpc, from: mocks.from } }))

beforeEach(() => vi.clearAllMocks())

describe('saveRestaurant', () => {
  it('saves the restaurant and its menu in one database call', async () => {
    mocks.rpc.mockResolvedValue({ data: 'new-id', error: null })
    const { id: _id, ...fresh } = restaurant({ name: 'Warung Baru' })
    expect(await saveRestaurant(fresh)).toBe('new-id')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('save_restaurant', {
      p_restaurant: expect.objectContaining({ name: 'Warung Baru', google_place_id: fresh.googlePlaceId }),
      p_items: [{ section: 'Nasi', name: 'Nasi Ayam', price_rm: 10, tags: [] }],
    })
    expect(mocks.rpc.mock.calls[0][1].p_restaurant).not.toHaveProperty('id')
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('explains a duplicate place in plain words', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } })
    await expect(saveRestaurant(restaurant())).rejects.toThrow('This place is already in the catalog. Find it in Nearby and edit it there.')
  })
})
