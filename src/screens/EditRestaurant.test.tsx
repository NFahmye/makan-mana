import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restaurant } from '../test/fixtures'
import EditRestaurant from './EditRestaurant'

const mocks = vi.hoisted(() => ({ searchOsm: vi.fn(), readMapsLink: vi.fn(), saveRestaurant: vi.fn(), reload: vi.fn(), restaurants: [] as any[] }))
vi.mock('../data/osm', () => ({ searchOsm: mocks.searchOsm }))
vi.mock('../data/mapsLink', () => ({ readMapsLink: mocks.readMapsLink }))
vi.mock('../data/catalog', () => ({ saveRestaurant: mocks.saveRestaurant }))
vi.mock('../hooks/useCatalog', () => ({ useCatalog: () => ({ restaurants: mocks.restaurants, loading: false, error: null, reload: mocks.reload }) }))
vi.mock('./LocationPicker', () => ({ default: () => <div data-testid="location-picker" /> }))

const osmHit = { name: 'Kedai Kopi Diplomatik', address: 'Jalan Diplomatik, Presint 15, Putrajaya', lat: 2.95, lng: 101.7 }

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

async function typeBasics(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Name'), 'Warung Tepi Jalan')
  await user.type(screen.getByLabelText('Coordinates or Google Maps link'), '2.9628, 101.7592')
}

beforeEach(() => { vi.clearAllMocks(); mocks.restaurants = [] })
afterEach(() => vi.unstubAllGlobals())

describe('EditRestaurant', () => {
  it('fills name, address and location from an OpenStreetMap result', async () => {
    const user = userEvent.setup()
    mocks.searchOsm.mockResolvedValue([osmHit])
    renderAt('/add')
    await user.type(screen.getByLabelText('Find on OpenStreetMap (optional)'), 'kedai kopi')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await user.click(await screen.findByRole('button', { name: /Kedai Kopi Diplomatik/ }))
    expect(screen.getByLabelText('Name')).toHaveValue('Kedai Kopi Diplomatik')
    expect(screen.getByLabelText('Address')).toHaveValue('Jalan Diplomatik, Presint 15, Putrajaya')
    expect(screen.getByText('Location set')).toBeInTheDocument()
  })

  it('says when OpenStreetMap has nothing, so you type it in', async () => {
    const user = userEvent.setup()
    mocks.searchOsm.mockResolvedValue([])
    renderAt('/add')
    await user.type(screen.getByLabelText('Find on OpenStreetMap (optional)'), 'warung')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByText('Not on OpenStreetMap. Type the details below.')).toBeInTheDocument()
  })

  it('sets the location from your phone', async () => {
    const user = userEvent.setup()
    const getCurrentPosition = (ok: PositionCallback) => ok({ coords: { latitude: 2.96, longitude: 101.75 } } as GeolocationPosition)
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
    renderAt('/add')
    expect(screen.getByText('No location yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: "I'm here now" }))
    expect(screen.getByText('Location set')).toBeInTheDocument()
  })

  it('flags coordinates it cannot read', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    await user.type(screen.getByLabelText('Coordinates or Google Maps link'), 'https://maps.app.goo.gl/abc')
    expect(screen.getByText(/read a location from that/)).toBeInTheDocument()
  })

  it('needs a name and a location before saving', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(screen.getByLabelText('Name'), 'Warung Tepi Jalan')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(screen.getByLabelText('Coordinates or Google Maps link'), '2.9628, 101.7592')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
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
    await typeBasics(user)
    await user.type(screen.getByLabelText('Item 1'), 'Teh Tarik')
    await user.type(screen.getByLabelText('Price 1'), 'abc')
    expect(screen.getByText('Check this price')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('saves a hand-entered place with hours, prices as numbers, and opens its page', async () => {
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('new-id')
    renderAt('/add')
    await typeBasics(user)
    await user.selectOptions(screen.getByLabelText('Area'), 'Jalan Diplomatik')
    await user.type(screen.getByLabelText('Cuisine tags'), 'Mamak, Malay ')
    await user.selectOptions(screen.getByLabelText('Halal'), 'yes')
    await user.selectOptions(screen.getByLabelText('Opening hours'), 'set')
    await user.click(screen.getByRole('button', { name: 'Sun' })) // closed Sundays
    await user.type(screen.getByLabelText('Item 1'), 'Roti Canai')
    await user.type(screen.getByLabelText('Price 1'), 'RM 1.80{Enter}')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const saved = mocks.saveRestaurant.mock.calls[0][0]
    expect(saved).toMatchObject({
      name: 'Warung Tepi Jalan', lat: 2.9628, lng: 101.7592, area: 'Jalan Diplomatik', cuisineTags: ['Mamak', 'Malay'], halal: 'yes',
      googlePlaceId: null, googleRating: null,
      menu: [expect.objectContaining({ name: 'Roti Canai', priceRm: 1.8, section: '' })],
    })
    expect(saved.openingHours).toHaveLength(6)
    expect(saved.openingHours[0]).toEqual({ open: { day: 1, hour: 11, minute: 0 }, close: { day: 1, hour: 22, minute: 0 } })
    expect(await screen.findByText('restaurant page')).toBeInTheDocument()
    expect(mocks.reload).toHaveBeenCalled()
  })

  it('saves unknown hours as null', async () => {
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('new-id')
    renderAt('/add')
    await typeBasics(user)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveRestaurant).toHaveBeenCalledWith(expect.objectContaining({ openingHours: null }))
  })

  it('loads an existing restaurant for editing and keeps its location, hours and rating', async () => {
    mocks.restaurants = [restaurant({ id: 'r1', name: 'Warung Pak Abu', summary: 'Nasi campur', googleRating: 4.2 })]
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('r1')
    renderAt('/r/r1/edit')
    expect(screen.getByLabelText('Name')).toHaveValue('Warung Pak Abu')
    expect(screen.getByLabelText('Item 1')).toHaveValue('Nasi Ayam')
    expect(screen.getByLabelText('Price 1')).toHaveValue('10')
    expect(screen.getByLabelText('Opening hours')).toHaveValue('24h')
    expect(screen.getByText('Location set')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveRestaurant).toHaveBeenCalledWith(expect.objectContaining({
      id: 'r1', googleRating: 4.2, openingHours: [{ open: { day: 0, hour: 0, minute: 0 } }], lat: mocks.restaurants[0].lat,
    }))
  })

  it('fills the name and location from a Google Maps share link', async () => {
    const user = userEvent.setup()
    mocks.readMapsLink.mockResolvedValue({ name: 'Restoran Amir', location: { lat: 2.9628, lng: 101.7592 } })
    renderAt('/add')
    await user.type(screen.getByLabelText('Google Maps share link'), 'https://maps.app.goo.gl/AbC123')
    await user.click(screen.getByRole('button', { name: 'Fill in' }))
    expect(mocks.readMapsLink).toHaveBeenCalledWith('https://maps.app.goo.gl/AbC123')
    expect(await screen.findByText('Location set')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Restoran Amir')
  })

  it('says when a share link has a name but no pin', async () => {
    const user = userEvent.setup()
    mocks.readMapsLink.mockResolvedValue({ name: 'Warung Kak Na', location: null })
    renderAt('/add')
    await user.type(screen.getByLabelText('Google Maps share link'), 'https://maps.app.goo.gl/x')
    await user.click(screen.getByRole('button', { name: 'Fill in' }))
    expect(await screen.findByText(/Got the name, but this link has no pin/)).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Warung Kak Na')
    expect(screen.getByText('No location yet')).toBeInTheDocument()
  })

  it('shows why a share link could not be read', async () => {
    const user = userEvent.setup()
    mocks.readMapsLink.mockRejectedValue(new Error("That link didn't lead to a place"))
    renderAt('/add')
    await user.type(screen.getByLabelText('Google Maps share link'), 'https://maps.app.goo.gl/x')
    await user.click(screen.getByRole('button', { name: 'Fill in' }))
    expect(await screen.findByText("That link didn't lead to a place")).toBeInTheDocument()
  })

  it('turns pasted menu text into menu rows you can check', async () => {
    const user = userEvent.setup()
    mocks.saveRestaurant.mockResolvedValue('new-id')
    renderAt('/add')
    await typeBasics(user)
    await user.click(screen.getByLabelText('Menu text'))
    await user.paste('NASI\nNasi Goreng 7.00\nMINUMAN\nTeh Ais RM2.80')
    await user.click(screen.getByRole('button', { name: 'Add to menu' }))
    expect(screen.getByText('Added 2 items. Check them below.')).toBeInTheDocument()
    expect(screen.getByLabelText('Item 1')).toHaveValue('Nasi Goreng')
    expect(screen.getByLabelText('Section 1')).toHaveValue('NASI')
    expect(screen.getByLabelText('Price 2')).toHaveValue('2.8')
    expect(screen.getByLabelText('Section 2')).toHaveValue('MINUMAN')
    expect(screen.getByLabelText('Menu text')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(mocks.saveRestaurant.mock.calls[0][0].menu.map((m: any) => [m.section, m.name, m.priceRm]))
      .toEqual([['NASI', 'Nasi Goreng', 7], ['MINUMAN', 'Teh Ais', 2.8]])
  })

  it('says when pasted text has no prices', async () => {
    const user = userEvent.setup()
    renderAt('/add')
    await user.click(screen.getByLabelText('Menu text'))
    await user.paste('Welcome to our restaurant')
    await user.click(screen.getByRole('button', { name: 'Add to menu' }))
    expect(screen.getByText(/Couldn't find any items with prices/)).toBeInTheDocument()
    expect(screen.getByLabelText('Item 1')).toHaveValue('')
  })

  it('points to the existing entry when a place with the same name is already there', async () => {
    mocks.restaurants = [restaurant({ id: 'dup', name: 'Warung Tepi Jalan', lat: 2.9629, lng: 101.7592 })]
    const user = userEvent.setup()
    renderAt('/add')
    await user.type(screen.getByLabelText('Name'), 'warung tepi jalan ')
    await user.type(screen.getByLabelText('Coordinates or Google Maps link'), '2.9628, 101.7592')
    expect(screen.getByText('This place is already in the catalog.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit it instead' })).toHaveAttribute('href', '/r/dup/edit')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
