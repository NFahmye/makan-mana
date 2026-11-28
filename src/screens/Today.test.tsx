import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROFILE } from '../lib/types'
import { HERE, MONDAY_ONLY, NOW, restaurant } from '../test/fixtures'
import Today from './Today'

const mocks = vi.hoisted(() => ({
  restaurants: [] as any[], location: { status: 'ok', here: null } as any,
  getProfile: vi.fn(), fetchEvents: vi.fn(), logEvent: vi.fn(),
}))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: vi.fn() }) }))
vi.mock('../hooks/useLocation', () => ({ useLocation: () => mocks.location }))
vi.mock('../data/profile', () => ({ getProfile: mocks.getProfile }))
vi.mock('../data/events', () => ({ fetchEvents: mocks.fetchEvents, logEvent: mocks.logEvent }))

const DAILY_11_TO_22 = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: 11, minute: 0 }, close: { day, hour: 22, minute: 0 } }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.spyOn(Math, 'random').mockReturnValue(0)
  vi.spyOn(window, 'open').mockImplementation(() => null)
  mocks.location = { status: 'ok', here: HERE }
  mocks.getProfile.mockResolvedValue(DEFAULT_PROFILE)
  mocks.fetchEvents.mockResolvedValue([])
  mocks.logEvent.mockResolvedValue(undefined)
  mocks.restaurants = [
    restaurant({ id: 'a', name: 'Nasi Kandar Bangi', km: 0.5, openingHours: DAILY_11_TO_22, googlePlaceId: 'gpA' }),
    restaurant({ id: 'b', name: 'Cafe Diplomatik', km: 2 }),
  ]
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

function renderIt() {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/r/:id" element={<p>restaurant page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

describe('Today', () => {
  it('shows the top pick with distance, price, hours, rating and reasons', async () => {
    renderIt()
    expect(await screen.findByRole('heading', { name: 'Nasi Kandar Bangi' })).toBeInTheDocument()
    expect(screen.getByText('~RM10 per person')).toBeInTheDocument()
    expect(screen.getByText('Open until 10:00 pm')).toBeInTheDocument()
    expect(screen.getByText('★ 4.0')).toBeInTheDocument()
    expect(screen.getByText('500 m away · under your RM15 budget · new for you')).toBeInTheDocument()
  })

  it("logs a visit and opens directions on I'm going here", async () => {
    const u = user()
    renderIt()
    await u.click(await screen.findByRole('button', { name: "I'm going here" }))
    expect(mocks.logEvent).toHaveBeenCalledWith('a', 'visit')
    expect(window.open).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=' +
      `${mocks.restaurants[0].lat},${mocks.restaurants[0].lng}&destination_place_id=gpA`, '_blank')
  })

  it('logs a skip and walks the list on Next, then offers to start over', async () => {
    const u = user()
    renderIt()
    await u.click(await screen.findByRole('button', { name: 'Next' }))
    expect(mocks.logEvent).toHaveBeenCalledWith('a', 'skip')
    expect(screen.getByRole('heading', { name: 'Cafe Diplomatik' })).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText("That's everything that fits right now")).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })

  it('opens the restaurant page when the card is tapped', async () => {
    const u = user()
    renderIt()
    await u.click(await screen.findByRole('link', { name: /Nasi Kandar Bangi/ }))
    expect(screen.getByText('restaurant page')).toBeInTheDocument()
  })

  it('asks for location when it is denied', () => {
    mocks.location = { status: 'denied', here: null }
    renderIt()
    expect(screen.getByText('Turn on location to get a pick')).toBeInTheDocument()
  })

  it('says it is finding you while location loads', () => {
    mocks.location = { status: 'loading', here: null }
    renderIt()
    expect(screen.getByText('Finding you…')).toBeInTheDocument()
  })

  it('explains when everything is over budget', async () => {
    mocks.restaurants = [restaurant({ price: 20 }), restaurant({ price: 25 })]
    renderIt()
    expect(await screen.findByText('Nothing fits right now — everything open is over your RM15 budget')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Change budget' })).toHaveAttribute('href', '/me')
  })

  it('suggests a place with unknown hours and says the hours are unknown', async () => {
    mocks.restaurants = [restaurant({ id: 'u', name: 'Warung Tepi Jalan', openingHours: null, googleRating: null })]
    renderIt()
    expect(await screen.findByRole('heading', { name: 'Warung Tepi Jalan' })).toBeInTheDocument()
    expect(screen.getByText('Hours unknown')).toBeInTheDocument()
    expect(screen.queryByText('Open 24 hours')).toBeNull()
  })

  it('shows over-budget places after the budget filter is switched off, and says so', async () => {
    mocks.restaurants = [restaurant({ id: 's', name: 'Steak Corner', price: 20 })]
    renderIt()
    expect(await screen.findByText(/Nothing fits right now/)).toBeInTheDocument()
    await user().click(screen.getByRole('button', { name: 'Ignore budget' }))
    expect(await screen.findByRole('heading', { name: 'Steak Corner' })).toBeInTheDocument()
    expect(screen.getByText('~RM20 per person')).toBeInTheDocument()
    expect(screen.getByText(/over your RM15 budget/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ignore budget' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows places with no menu when that filter is off, without a price', async () => {
    mocks.restaurants = [restaurant({ id: 'n', name: 'Warung Baru', menu: [] })]
    renderIt()
    await user().click(await screen.findByRole('button', { name: 'Ignore menu' }))
    expect(await screen.findByRole('heading', { name: 'Warung Baru' })).toBeInTheDocument()
    expect(screen.getByText('No menu yet')).toBeInTheDocument()
  })

  it('remembers which filters are off', async () => {
    const first = render(<MemoryRouter><Today /></MemoryRouter>)
    await user().click(await screen.findByRole('button', { name: 'Ignore open now' }))
    first.unmount()
    renderIt()
    expect(await screen.findByRole('button', { name: 'Ignore open now' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Ignore distance' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('explains when nothing is open', async () => {
    mocks.restaurants = [restaurant({ openingHours: MONDAY_ONLY })]
    renderIt()
    expect(await screen.findByText('Nothing fits right now — nothing nearby is open right now')).toBeInTheDocument()
  })

  it('explains when everything is too far', async () => {
    mocks.restaurants = [restaurant({ km: 9 })]
    renderIt()
    expect(await screen.findByText('Nothing fits right now — nothing open within 5 km')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Change distance' })).toHaveAttribute('href', '/me')
  })

  it('invites adding a restaurant when the catalog is empty', async () => {
    mocks.restaurants = []
    renderIt()
    expect(await screen.findByText('No restaurants yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add restaurant' })).toHaveAttribute('href', '/add')
  })

  it('drops a pick that closed while the app was open, when you come back to it', async () => {
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 28, 13, 55))) // 9:55 pm Malaysia time
    renderIt()
    expect(await screen.findByRole('heading', { name: 'Nasi Kandar Bangi' })).toBeInTheDocument()
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 28, 14, 5))) // 10:05 pm, it has closed
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(await screen.findByRole('heading', { name: 'Cafe Diplomatik' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Nasi Kandar Bangi' })).toBeNull()
  })
})
