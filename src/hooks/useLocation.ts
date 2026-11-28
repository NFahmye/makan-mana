import { useEffect, useState } from 'react'
import type { LatLng } from '../lib/types'

export type LocationState = { status: 'loading' | 'ok' | 'denied' | 'unavailable'; here: LatLng | null }

export function useLocation(): LocationState {
  const [state, setState] = useState<LocationState>(() =>
    typeof navigator !== 'undefined' && navigator.geolocation ? { status: 'loading', here: null } : { status: 'unavailable', here: null },
  )
  useEffect(() => {
    if (!navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      (pos) => setState({ status: 'ok', here: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      (err) => setState((s) => (s.here ? s : { status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable', here: null })),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 15_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [])
  return state
}
