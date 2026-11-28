import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HERE, item, restaurant } from '../test/fixtures'
import SearchFood from './SearchFood'

const mocks = vi.hoisted(() => ({ restaurants: [] as any[] }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: vi.fn() }) }))
vi.mock('../hooks/useLocation', () => ({ useLocation: () => ({ status: 'ok', here: HERE }) }))

beforeEach(() => {
  mocks.restaurants = [restaurant({ id: 'r1', name: 'Warung Kak Na', km: 1.2, menu: [item('r1', 'Nasi Lemak Ayam', 9)] })]
})
const renderIt = () => render(<MemoryRouter><SearchFood /></MemoryRouter>)

describe('SearchFood', () => {
  it('lists matching dishes with price, place and distance', async () => {
    const user = userEvent.setup()
    renderIt()
    await user.type(screen.getByLabelText('Search food'), 'nasi lemak')
    const link = await screen.findByRole('link', { name: /Nasi Lemak Ayam/ })
    expect(link).toHaveTextContent('Nasi Lemak Ayam · RM9 · Warung Kak Na · 1.2 km')
    expect(link).toHaveAttribute('href', '/r/r1')
  })

  it('says when nobody sells it', async () => {
    const user = userEvent.setup()
    renderIt()
    await user.type(screen.getByLabelText('Search food'), 'sushi')
    expect(await screen.findByText('No one sells that yet')).toBeInTheDocument()
  })

  it('shows nothing before typing', () => {
    renderIt()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByText('No one sells that yet')).toBeNull()
  })
})
