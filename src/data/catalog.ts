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

/** Creates or updates a restaurant and replaces its menu. Returns the restaurant id. */
export async function saveRestaurant(r: RestaurantFields & { menu: Restaurant['menu'] }): Promise<string> {
  const { menu, ...fields } = r
  const { data, error } = await supabase.from('restaurants').upsert(restaurantToRow(fields)).select('id').single()
  if (error) throw error
  const items = menu.map((m) => ({ section: m.section, name: m.name, price_rm: m.priceRm, tags: m.tags }))
  const { error: menuError } = await supabase.rpc('replace_menu', { p_restaurant_id: data.id, p_items: items })
  if (menuError) throw menuError
  return data.id as string
}
