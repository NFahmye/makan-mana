// Builds a starter catalog from OpenStreetMap: names, locations, cuisine, halal and (rarely) hours.
// Menus are not in OpenStreetMap; add them in the app with "Paste menu text from a photo".
//
//   node scripts/osm-starter.mjs
//
// Writes data/starter-places.csv (to read) and supabase/seed/starter_places.sql (run once in the
// Supabase SQL Editor). The SQL skips any place already in the catalog with the same name within ~300 m,
// so running it twice, or after adding places by hand, does not create duplicates.
// Data © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright).

import { mkdirSync, writeFileSync } from 'node:fs'

const AREAS = [
  { area: 'Bangi Sentral', lat: 2.9628, lng: 101.7592, radiusM: 1500 },
  { area: 'Jalan Diplomatik', lat: 2.946, lng: 101.723, radiusM: 1500 },
]
// Not places to eat out, or not open to the public.
const SKIP = [/school/i, /students? cafeteria/i, /halal mart$/i, /kantin/i]
const UA = 'makan-mana starter catalog (personal project)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function overpass() {
  const parts = AREAS.map((a) => `nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"](around:${a.radiusM},${a.lat},${a.lng});`)
  const q = `[out:json][timeout:60];(${parts.join('')});out center tags;`
  for (const host of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(host, { method: 'POST', headers: { 'user-agent': UA }, body: new URLSearchParams({ data: q }) })
      if (res.ok) return (await res.json()).elements
      await sleep(5000)
    }
  }
  throw new Error('OpenStreetMap (Overpass) is busy, try again in a minute')
}

// Nominatim allows 1 request per second.
async function reverse(lat, lng) {
  await sleep(1100)
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&zoom=17&accept-language=en`
  const res = await fetch(url, { headers: { 'user-agent': UA } })
  if (!res.ok) return ''
  const a = (await res.json()).address ?? {}
  const city = (a.city ?? a.town ?? a.village ?? '').replace('Kajang Municipal Council', 'Bangi')
  return [a.road, a.neighbourhood ?? a.quarter ?? a.suburb, city].filter(Boolean).join(', ')
}

const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lng - b.lng) * 111.2 * Math.cos((a.lat * Math.PI) / 180))

// Simple OSM opening_hours only ("Mo-Sa 10:00-22:00; Su 12:00-20:00", "24/7"). Anything else -> unknown.
const DAY = { Su: 0, Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6 }
const ORDER = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
function parseHours(s) {
  if (!s) return null
  if (s.trim() === '24/7') return [{ open: { day: 0, hour: 0, minute: 0 } }]
  const periods = []
  for (const rule of s.split(';').map((r) => r.trim()).filter(Boolean)) {
    const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)\s+(off|(\d{2}):(\d{2})-(\d{2}):(\d{2}))$/.exec(rule)
    if (!m) return null
    if (m[2] === 'off') continue
    const days = []
    for (const part of m[1].split(',').filter(Boolean)) {
      const [a, b] = part.split('-')
      const i = ORDER.indexOf(a), j = ORDER.indexOf(b ?? a)
      for (let k = i; ; k = (k + 1) % 7) { days.push(DAY[ORDER[k]]); if (k === j) break }
    }
    const [oh, om, ch, cm] = [m[3], m[4], m[5], m[6]].map(Number)
    const overnight = ch * 60 + cm <= oh * 60 + om
    const closeHour = ch === 24 ? 0 : ch
    for (const d of days) {
      periods.push({ open: { day: d, hour: oh, minute: om }, close: { day: overnight || ch === 24 ? (d + 1) % 7 : d, hour: closeHour, minute: cm } })
    }
  }
  return periods.length ? periods : null
}

const halal = (t) => (['yes', 'only'].includes(t['diet:halal']) ? 'yes' : t['diet:halal'] === 'no' ? 'no' : 'unknown')
const tags = (t) => [...new Set((t.cuisine ?? '').split(/[;,]/).map((c) => c.trim().replace(/_/g, ' ').toLowerCase()).filter(Boolean))]
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))

const elements = await overpass()
const places = []
for (const e of elements) {
  const t = e.tags ?? {}
  const name = (t.name ?? '').trim()
  if (!name || SKIP.some((r) => r.test(name))) continue
  const at = { lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon }
  const home = AREAS.map((a) => ({ a, d: km(at, a) })).sort((x, y) => x.d - y.d)[0].a
  const street = [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(', ')
  places.push({
    name, area: home.area, lat: +at.lat.toFixed(7), lng: +at.lng.toFixed(7), address: street,
    cuisineTags: tags(t), halal: halal(t), hoursText: t.opening_hours ?? '', openingHours: parseHours(t.opening_hours),
    website: t.website ?? t['contact:website'] ?? '', osm: `${e.type}/${e.id}`,
  })
}
places.sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name))
console.log(`${places.length} places; looking up addresses (about ${Math.round(places.length * 1.1)}s)…`)
for (const p of places) if (!p.address) p.address = await reverse(p.lat, p.lng)

mkdirSync('data', { recursive: true })
mkdirSync('supabase/seed', { recursive: true })
const header = ['name', 'area', 'lat', 'lng', 'address', 'cuisine_tags', 'halal', 'opening_hours_osm', 'hours_imported', 'website', 'osm_id']
const rows = places.map((p) => [p.name, p.area, p.lat, p.lng, p.address, p.cuisineTags.join('; '), p.halal, p.hoursText, p.openingHours ? 'yes' : 'no', p.website, p.osm])
writeFileSync('data/starter-places.csv', [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n')

const sql = [
  '-- Starter catalog from OpenStreetMap (© OpenStreetMap contributors, ODbL). Generated by scripts/osm-starter.mjs.',
  '-- Run once in the Supabase SQL Editor. Skips places already in the catalog (same name within ~300 m).',
  '-- Menus are empty: add them in the app. A place shows up as Today\'s pick once it has a priced main dish.',
  'do $seed$',
  'begin',
  ...places.map((p) => {
    const row = {
      google_place_id: null, name: p.name, lat: p.lat, lng: p.lng, address: p.address, area: p.area,
      opening_hours: p.openingHours, google_rating: null, summary: '', cuisine_tags: p.cuisineTags, halal: p.halal,
    }
    const nameLit = `$n$${p.name}$n$`
    return `  if not exists (select 1 from restaurants where lower(trim(name)) = lower(trim(${nameLit})) and abs(lat - ${p.lat}) < 0.003 and abs(lng - ${p.lng}) < 0.003) then\n` +
      `    perform save_restaurant($j$${JSON.stringify(row)}$j$::jsonb, '[]'::jsonb);\n  end if;`
  }),
  'end',
  '$seed$;',
  '',
].join('\n')
writeFileSync('supabase/seed/starter_places.sql', sql)

const by = (k) => places.filter((p) => p.area === k).length
console.log(`Wrote data/starter-places.csv and supabase/seed/starter_places.sql: ${AREAS.map((a) => `${a.area} ${by(a.area)}`).join(', ')}; hours for ${places.filter((p) => p.openingHours).length}.`)
