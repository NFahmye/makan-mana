import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { restaurant } from '../test/fixtures'
import EditRestaurant from './EditRestaurant'

const mocks = vi.hoisted(() => ({ searchPlaces: vi.fn(), saveRestaurant: vi.fn(), reload: vi.fn(), restaurants: [] as any[] }))
vi.mock('../data/places', () => ({ searchPlaces: mocks.searchPlaces }))
vi.mock('../data/catalog', () => ({ saveRestaurant: mocks.saveRestaurant }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: mocks.reload }) }))

const draft = { googlePlaceId: 'gp9', name: 'Kedai Kopi Diplomatik', address: 'Jalan Diplomatik, Putrajaya', lat: 2.95, lng: 101.7, googleRating: 4.3, openingHours: null }

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/add" element={<EditRestaurant />} />
        <Route path="/r/:id/edit" element={<EditRestaurant />} />
        <Route path="/r/:id" element={<p>restaurant page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function pickPlace(user: ReturnType<typeof userEvent.setup>) {
  mocks.searchPlaces.mockResolvedValue([draft])
  await user.type(screen.getByLabelText('Find on Google Maps'), 'kedai kopi')
  await user.click(screen.getByRole('button', { name: 'Search' }))
  await user.click(await screen.findByRole('button', { name: /Kedai Kopi Diplomatik/ }))
}

beforeEach(() => { vi.clearAllMocks(); mocks.restaurants = [] })

describe('EditRestaurant', () => {
  it('fills name and address from the chosen place', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    await pickPlace(user)
    expect(screen.getByLabelText('Name')).toHaveValue('Kedai Kopi Diplomatik')
    expect(screen.getByLabelText('Address')).toHaveValue('Jalan Diplomatik, Putrajaya')
  })

  it('adds a new menu row when Enter is pressed in a price, keeping the section', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    await user.type(screen.getByLabelText('Section 1'), 'Nasi')
    await user.type(screen.getByLabelText('Item 1'), 'Nasi Lemak')
    await user.type(screen.getByLabelText('Price 1'), '6.50{Enter}')
    expect(screen.getByLabelText('Item 2')).toHaveFocus()
    expect(screen.getByLabelText('Section 2')).toHaveValue('Nasi')
  })

  it('flags a bad price and blocks saving', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    await pickPlace(user)
    await user.type(screen.getByLabelText('Item 1'), 'Teh Tarik')
    await user.type(screen.getByLabelText('Price 1'), 'abc')
    expect(screen.getByText('Check this price')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('saves prices as numbers, drops blank rows, and opens the restaurant page', async () => {
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('new-id')
    renderAt('/add')
    await pickPlace(user)
    await user.selectOptions(screen.getByLabelText('Area'), 'Jalan Diplomatik')
    await user.type(screen.getByLabelText('Cuisine tags'), 'Mamak, Malay ')
    await user.selectOptions(screen.getByLabelText('Halal'), 'yes')
    await user.type(screen.getByLabelText('Item 1'), 'Roti Canai')
    await user.type(screen.getByLabelText('Price 1'), 'RM 1.80{Enter}')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveRestaurant).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Kedai Kopi Diplomatik', area: 'Jalan Diplomatik', cuisineTags: ['Mamak', 'Malay'], halal: 'yes', googlePlaceId: 'gp9',
      menu: [expect.objectContaining({ name: 'Roti Canai', priceRm: 1.8, section: '' })],
    }))
    expect(await screen.findByText('restaurant page')).toBeInTheDocument()
    expect(mocks.reload).toHaveBeenCalled()
  })

  it('loads an existing restaurant for editing', async () => {
    mocks.restaurants = [restaurant({ id: 'r1', name: 'Warung Pak Abu', summary: 'Nasi campur' })]
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('r1')
    renderAt('/r/r1/edit')
    expect(screen.getByLabelText('Name')).toHaveValue('Warung Pak Abu')
    expect(screen.getByLabelText('Item 1')).toHaveValue('Nasi Ayam')
    expect(screen.getByLabelText('Price 1')).toHaveValue('10')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveRestaurant).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }))
  })

  it('points to the existing entry when the place is already in the catalog', async () => {
    mocks.restaurants = [restaurant({ id: 'dup', name: 'Kedai Kopi Diplomatik', googlePlaceId: 'gp9' })]
    const user = userEvent.setup()
    renderAt('/add')
    await pickPlace(user)
    expect(screen.getByText('This place is already in the catalog.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit it instead' })).toHaveAttribute('href', '/r/dup/edit')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
