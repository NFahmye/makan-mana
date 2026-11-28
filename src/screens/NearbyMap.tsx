import L from 'leaflet'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { Link } from 'react-router-dom'
import type { NearbyRow } from '../lib/search'
import type { LatLng } from '../lib/types'

// Bangi Sentral, used to centre the map when location is off.
const FALLBACK: LatLng = { lat: 2.9628, lng: 101.7592 }

const pin = L.divIcon({
  className: '',
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#e4572e;border:2px solid white;box-shadow:0 1px 3px #0006"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

export default function NearbyMap({ rows, here }: { rows: NearbyRow[]; here: LatLng | null }) {
  const centre = here ?? FALLBACK
  return (
    <div className="map">
      <MapContainer center={[centre.lat, centre.lng]} zoom={14} style={{ height: '100%' }}>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {here && <CircleMarker center={[here.lat, here.lng]} radius={7} pathOptions={{ color: '#1e6fd9', fillOpacity: 0.9 }} />}
        {rows.map(({ restaurant: r }) => (
          <Marker key={r.id} position={[r.lat, r.lng]} icon={pin}>
            <Popup><Link to={`/r/${r.id}`}>{r.name}</Link></Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
