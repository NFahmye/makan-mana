import L from 'leaflet'
import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import type { LatLng } from '../lib/types'

// UNITEN, used to centre the map before a pin is set.
const FALLBACK: LatLng = { lat: 2.9727, lng: 101.7286 }

const pin = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#e4572e;border:2px solid white;box-shadow:0 1px 3px #0006"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

function Follow({ at }: { at: LatLng | null }) {
  const map = useMap()
  useEffect(() => {
    if (at) map.setView([at.lat, at.lng], Math.max(map.getZoom(), 17))
  }, [at, map])
  return null
}

function TapToPick({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

/** Tap the map to put the restaurant's pin there. */
export default function LocationPicker({ value, onPick }: { value: LatLng | null; onPick: (p: LatLng) => void }) {
  const centre = value ?? FALLBACK
  return (
    <div style={{ height: 220, borderRadius: 8, overflow: 'hidden' }}>
      <MapContainer center={[centre.lat, centre.lng]} zoom={value ? 17 : 13} style={{ height: '100%' }}>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Follow at={value} />
        <TapToPick onPick={onPick} />
        {value && <Marker position={[value.lat, value.lng]} icon={pin} />}
      </MapContainer>
    </div>
  )
}
