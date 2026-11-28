import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HERE, MONDAY_ONLY, NOW, restaurant } from '../test/fixtures'
import Nearby from './Nearby'

const mocks = vi.hoisted(() => ({ restaurants: [] as any[], location: { status: 'ok', here: null } as any }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: vi.fn() }) }))
vi.mock('../hooks/useLocation', () => ({ useLocation: () => mocks.location }))
vi.mock('./NearbyMap', () => ({ default: () => <div data-testid="map" /> }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  mocks.restaurants = [
    restaurant({ id: 'far', name: 'Far Cafe', km: 3, price: 12 }),
    restaurant({ id: 'near', name: 'Near Mamak', km: 0.4, openingHours: MONDAY_ONLY }),
  ]
  mocks.location = { status: 'ok', here: HERE }
})
afterEach(() => vi.useRealTimers())

const renderIt = () => render(<MemoryRouter><Nearby /></MemoryRouter>)
const rowTexts = () => screen.getAllByRole('listitem').map((li) => li.textContent)

describe('Nearby', () => {
  it('lists places nearest first with distance, open status and price', () => {
    renderIt()
    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).getByText('Near Mamak')).toBeInTheDocument()
    expect(items[0]).toHaveTextContent('400 m')
    expect(items[0]).toHaveTextContent('Closed')
    expect(items[1]).toHaveTextContent('3.0 km')
    expect(items[1]).toHaveTextContent('Open')
    expect(items[1]).toHaveTextContent('~RM12')
    expect(within(items[1]).getByRole('link')).toHaveAttribute('href', '/r/far')
  })

  it('hides closed places with Open now', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderIt()
    await user.click(screen.getByLabelText('Open now'))
    expect(rowTexts()).toHaveLength(1)
    expect(rowTexts()[0]).toContain('Far Cafe')
  })

  it('still lists places by name when location is denied', () => {
    mocks.location = { status: 'denied', here: null }
    renderIt()
    expect(screen.getByText('Turn on location to see distances')).toBeInTheDocument()
    expect(rowTexts()[0]).toContain('Far Cafe')
  })

  it('links to add a restaurant', () => {
    renderIt()
    expect(screen.getByRole('link', { name: 'Add restaurant' })).toHaveAttribute('href', '/add')
  })

  it('switches to the map', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderIt()
    await user.click(screen.getByRole('button', { name: 'Map' }))
    expect(await screen.findByTestId('map')).toBeInTheDocument()
  })
})
