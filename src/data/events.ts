import type { PickEvent } from '../lib/types'
import { rowToEvent } from './mappers'
import { supabase } from './supabase'

export async function logEvent(restaurantId: string, type: 'visit' | 'skip'): Promise<void> {
  const { error } = await supabase.from('events').insert({ restaurant_id: restaurantId, type })
  if (error) throw error
}

export async function fetchEvents(sinceDays = 60): Promise<PickEvent[]> {
  const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from('events')
    .select('restaurant_id, type, created_at')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(rowToEvent)
}
