import type { Profile } from '../lib/types'
import { rowToProfile } from './mappers'
import { supabase } from './supabase'

export async function getProfile(): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('*').maybeSingle()
  if (error) throw error
  return rowToProfile(data)
}

export async function saveProfile(p: Profile): Promise<void> {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Not signed in')
  const { error } = await supabase.from('profiles').upsert({
    user_id: auth.user.id, budget_rm: p.budgetRm, max_distance_km: p.maxDistanceKm, disliked_tags: p.dislikedTags,
  })
  if (error) throw error
}
