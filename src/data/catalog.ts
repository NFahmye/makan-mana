import type { Restaurant } from '../lib/types'
import { restaurantToRow, rowToRestaurant, type RestaurantFields } from './mappers'
import { supabase } from './supabase'

export async function fetchCatalog(): Promise<Restaurant[]> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('*, menu_items(*)')
    .order('name')
    .order('position', { referencedTable: 'menu_items' })
  if (error) throw error
  return (data ?? []).map(rowToRestaurant)
}

function friendly(error: { code?: string; message: string }): Error {
  if (error.code === '23505') return new Error('This place is already in the catalog. Find it in Nearby and edit it there.')
  return new Error(error.message)
}

/**
 * Creates or updates a restaurant and replaces its menu, in one transaction (save_restaurant in
 * the migration), so a dropped connection can never leave a restaurant without its menu.
 */
export async function saveRestaurant(r: RestaurantFields & { menu: Restaurant['menu'] }): Promise<string> {
  const { menu, ...fields } = r
  const { menu_checked_at: _ignored, ...row } = restaurantToRow(fields)
  const items = menu.map((m) => ({ section: m.section, name: m.name, price_rm: m.priceRm, tags: m.tags }))
  const { data, error } = await supabase.rpc('save_restaurant', { p_restaurant: row, p_items: items })
  if (error) throw friendly(error)
  return data as string
}
