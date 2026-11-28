import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, item, restaurant } from '../test/fixtures'
import RestaurantPage from './RestaurantPage'

const mocks = vi.hoisted(() => ({ restaurants: [] as any[] }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: vi.fn() }) }))

const ELEVEN_TO_TEN = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: 11, minute: 0 }, close: { day, hour: 22, minute: 0 } }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

const renderAt = (id: string) =>
  render(
    <MemoryRouter initialEntries={[`/r/${id}`]}>
      <Routes><Route path="/r/:id" element={<RestaurantPage />} /></Routes>
    </MemoryRouter>,
  )

describe('RestaurantPage', () => {
  it('shows the details and the menu grouped by section', () => {
    mocks.restaurants = [restaurant({
      id: 'r1', name: 'Restoran Pak Li', summary: 'Nasi campur and goreng', halal: 'yes', googleRating: 4.3,
      googlePlaceId: 'gp1', lat: 2.96, lng: 101.75, openingHours: ELEVEN_TO_TEN, menuCheckedAt: '2026-11-03T04:00:00Z',
      menu: [item('r1', 'Nasi Goreng', 8.5, 'Goreng'), item('r1', 'Teh Ais', 2.5, 'Minuman'), item('r1', 'Mee Goreng', 7, 'Goreng')],
    })]
    renderAt('r1')
    expect(screen.getByRole('heading', { name: 'Restoran Pak Li' })).toBeInTheDocument()
    expect(screen.getByText('Nasi campur and goreng')).toBeInTheDocument()
    expect(screen.getByText('Halal')).toBeInTheDocument()
    expect(screen.getByText('Open until 10:00 pm')).toBeInTheDocument()
    expect(screen.getByText('★ 4.3 on Google')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in Google Maps' }))
      .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=2.96,101.75&query_place_id=gp1')
    expect(screen.getByRole('heading', { name: 'Goreng' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Minuman' })).toBeInTheDocument()
    expect(screen.getByText('RM8.50')).toBeInTheDocument()
    expect(screen.getByText('RM7')).toBeInTheDocument()
    expect(screen.getByText('Menu last checked 3 Nov 2026')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/r/r1/edit')
  })

  it('says when there is no menu yet', () => {
    mocks.restaurants = [restaurant({ id: 'r2', menu: [], googleRating: null, openingHours: null })]
    renderAt('r2')
    expect(screen.getByText('Menu not added yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add menu' })).toHaveAttribute('href', '/r/r2/edit')
    expect(screen.getByText('Hours unknown')).toBeInTheDocument()
  })

  it('handles an unknown id', () => {
    mocks.restaurants = []
    renderAt('nope')
    expect(screen.getByText('Restaurant not found')).toBeInTheDocument()
  })
})
