import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { restaurant } from '../test/fixtures'
import Me from './Me'

const mocks = vi.hoisted(() => ({
  getProfile: vi.fn(), saveProfile: vi.fn(), fetchEvents: vi.fn(), signOut: vi.fn(), restaurants: [] as any[],
}))
vi.mock('../data/profile', () => ({ getProfile: mocks.getProfile, saveProfile: mocks.saveProfile }))
vi.mock('../data/events', () => ({ fetchEvents: mocks.fetchEvents }))
vi.mock('../data/supabase', () => ({ supabase: { auth: { signOut: mocks.signOut } } }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: vi.fn() }) }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getProfile.mockResolvedValue({ budgetRm: 12, maxDistanceKm: 4, dislikedTags: ['spicy'] })
  mocks.saveProfile.mockResolvedValue(undefined)
  mocks.fetchEvents.mockResolvedValue([
    { restaurantId: 'a', type: 'visit', createdAt: '2026-11-27T05:00:00Z' },
    { restaurantId: 'b', type: 'skip', createdAt: '2026-11-26T05:00:00Z' },
    { restaurantId: 'b', type: 'visit', createdAt: '2026-11-20T05:00:00Z' },
  ])
  mocks.restaurants = [
    restaurant({ id: 'a', name: 'Warung A', cuisineTags: ['Spicy', 'Malay'] }),
    restaurant({ id: 'b', name: 'Cafe B', cuisineTags: ['western'] }),
  ]
})
const renderIt = () => render(<MemoryRouter><Me /></MemoryRouter>)

describe('Me', () => {
  it('loads the profile', async () => {
    renderIt()
    expect(await screen.findByLabelText('Budget per meal (RM)')).toHaveValue(12)
    expect(screen.getByLabelText('Max distance (km)')).toHaveValue(4)
    expect(screen.getByRole('button', { name: 'spicy' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'western' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('saves changes as numbers', async () => {
    const user = userEvent.setup()
    renderIt()
    const budget = await screen.findByLabelText('Budget per meal (RM)')
    await user.clear(budget)
    await user.type(budget, '18')
    await user.click(screen.getByRole('button', { name: 'western' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveProfile).toHaveBeenCalledWith({ budgetRm: 18, maxDistanceKm: 4, dislikedTags: ['spicy', 'western'] })
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it('blocks saving a zero or empty budget', async () => {
    const user = userEvent.setup()
    renderIt()
    const budget = await screen.findByLabelText('Budget per meal (RM)')
    await user.clear(budget)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(budget, '0')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('lists visits newest first, without skips', async () => {
    renderIt()
    const items = await screen.findAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual(['Warung A · 27 Nov 2026', 'Cafe B · 20 Nov 2026'])
  })

  it('signs out', async () => {
    const user = userEvent.setup()
    renderIt()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(mocks.signOut).toHaveBeenCalled()
  })
})
