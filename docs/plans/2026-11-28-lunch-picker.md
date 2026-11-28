# Makan Mana (Lunch Picker) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A personal, installable web app that picks one place to eat right now (open, near, within budget, not repeated) from a hand-entered catalog of restaurants and menus around Bangi Sentral and Jalan Diplomatik, and learns from "I'm going here" / "Next" taps.

**Architecture:** React single-page app built as a PWA. Supabase (Postgres + Auth) holds the shared catalog and each user's private profile and events. All pick, distance, opening-hours and search logic is pure TypeScript in `src/lib/`, unit-tested, and runs on the phone. Google Places (New) is called only from the Add/Edit restaurant screen.

**Tech Stack:** Vite + React 18 + TypeScript, react-router-dom 6, vite-plugin-pwa, @supabase/supabase-js 2, react-leaflet + OpenStreetMap tiles (map view), Vitest + @testing-library/react + jsdom. Hosted on Vercel (free tier).

**Spec:** `docs/superpowers/specs/2026-11-28-lunch-picker-design.md`

## Global Constraints

- App lives in `C:\Users\naqib\Documents\Claude CoWork\makan-mana\` as its own git repo. All paths below are relative to it.
- Personal app only. No group mode, no ordering/payment, no scraping.
- Prices in RM, stored as numbers with 2 decimals (`price_rm numeric(6,2)`).
- Time zone for opening hours: Asia/Kuala_Lumpur (UTC+8, no DST).
- Day-to-day use (Today, Nearby, Search, Restaurant page) makes **no** Google API calls. Distance is computed on the phone from stored `lat`/`lng`.
- Learning comes only from `visit` and `skip` events. No rating prompts.
- Halal is one of `'yes' | 'no' | 'unknown'`.
- UI copy is in English.
- Default profile: `budget_rm = 15`, `max_distance_km = 5`, `disliked_tags = []`.
- Secrets come from env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_MAPS_KEY` (browser key restricted to the app's domains and to Places API (New)). Committed `.env.example` lists them; `.env.local` is gitignored.

## Review Focus

1. **Late-night / overnight hours** (mamak open 7pm–3am, a Saturday-night period that closes Sunday): "open now" must be true at 1am. → `hours.test.ts` overnight and week-wrap cases (Task 3).
2. **Location denied or unavailable**: Today and Nearby must say "Turn on location to get a pick" instead of crashing or showing nothing. → `Today.test.tsx` denied case (Task 11), `Nearby.test.tsx` denied case (Task 8).
3. **Nothing fits** (late at night, everything over budget or too far): Today shows "Nothing fits right now", names the filter that removed the most places, and offers to raise the budget or distance. → `pick.test.ts` empty + `emptyReason` (Task 4), `Today.test.tsx` empty case (Task 11).
4. **Messy price typing** ("RM 8.50", "8,50", "  7 ", "", "abc"): only valid positive numbers become prices; bad rows are flagged, never saved as 0. → `price.test.ts` `parsePrice` cases (Task 2), `EditRestaurant.test.tsx` invalid-price case (Task 7).
5. **Restaurant with no menu, no rating, or no hours yet**: it still appears in Nearby and on its page, but is never the Today pick (price/hours unknown), and pages show "Menu not added yet". → `pick.test.ts` unknown-data cases (Task 4), `RestaurantPage.test.tsx` (Task 8).

---

## File Structure

```
makan-mana/
  index.html
  vite.config.ts                 # React + PWA plugin + vitest config
  .env.example
  supabase/migrations/001_init.sql
  src/
    main.tsx                     # router + AuthGate
    App.tsx                      # layout + bottom tabs (Today, Nearby, Search, Me)
    lib/
      types.ts                   # shared domain types
      geo.ts                     # distanceKm, formatDistance
      price.ts                   # parsePrice, typicalPrice, priceRange
      hours.ts                   # isOpenNow, closesAt
      pick.ts                    # rankPicks, emptyReason
      search.ts                  # nearbySorted, searchFood
    data/
      supabase.ts                # client singleton
      mappers.ts                 # DB row <-> domain, Places result -> draft
      catalog.ts                 # fetchCatalog, saveRestaurant
      profile.ts                 # getProfile, saveProfile
      events.ts                  # logEvent, fetchEvents
      places.ts                  # searchPlaces (Google Places New)
    hooks/
      useLocation.ts
      useCatalog.ts
    screens/
      SignIn.tsx  Today.tsx  Nearby.tsx  SearchFood.tsx
      RestaurantPage.tsx  EditRestaurant.tsx  Me.tsx
    test/setup.ts                # jest-dom matchers
  tests are colocated: src/**/X.test.ts(x)
```

---

### Task 1: Project scaffold, PWA shell, tab navigation

**Files:**
- Create: `package.json`, `vite.config.ts`, `index.html`, `tsconfig.json`, `.gitignore`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`, `public/icon-192.png`, `public/icon-512.png`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: routes `/` (Today), `/nearby`, `/search`, `/me`, `/r/:id` (RestaurantPage), `/add`, `/r/:id/edit`. Screens are placeholder components exporting `default function <Name>()` until their task.

- [ ] **Step 1:** `git init`, scaffold with `npm create vite@latest makan-mana -- --template react-ts`, install `react-router-dom vite-plugin-pwa @supabase/supabase-js react-leaflet leaflet` and dev `vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Add `"test": "vitest run"` script. Configure vitest in `vite.config.ts` (`environment: 'jsdom'`, `setupFiles: 'src/test/setup.ts'`). PWA manifest: `name: "Makan Mana"`, `short_name: "Makan Mana"`, `display: "standalone"`, `theme_color: "#e4572e"`, icons 192/512.
- [ ] **Step 2: Write failing test** `src/App.test.tsx`: renders `<App/>` in a `MemoryRouter`; `expect(screen.getByRole('link', {name: 'Today'}))`, same for `Nearby`, `Search`, `Me`.
- [ ] **Step 3:** Run `npm test` → FAIL (links missing).
- [ ] **Step 4:** Implement `App.tsx` layout with `<Outlet/>` and a bottom nav of the four `NavLink`s; wire routes in `main.tsx`.
- [ ] **Step 5:** Run `npm test` → PASS. Run `npm run build` → succeeds and `dist/manifest.webmanifest` exists.
- [ ] **Step 6:** Commit `chore: scaffold PWA with tab navigation`.

---

### Task 2: Domain types, distance, prices

**Files:**
- Create: `src/lib/types.ts`, `src/lib/geo.ts`, `src/lib/price.ts`
- Test: `src/lib/geo.test.ts`, `src/lib/price.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type LatLng = { lat: number; lng: number };
  export type Halal = 'yes' | 'no' | 'unknown';
  export type OpeningPoint = { day: number; hour: number; minute: number }; // day 0 = Sunday
  export type OpeningPeriod = { open: OpeningPoint; close?: OpeningPoint }; // no close = open 24h
  export type MenuItem = { id: string; restaurantId: string; section: string; name: string; priceRm: number; tags: string[] };
  export type Restaurant = {
    id: string; googlePlaceId: string | null; name: string; lat: number; lng: number;
    address: string; area: string; openingHours: OpeningPeriod[] | null; googleRating: number | null;
    summary: string; cuisineTags: string[]; halal: Halal; menuCheckedAt: string | null; menu: MenuItem[];
  };
  export type Profile = { budgetRm: number; maxDistanceKm: number; dislikedTags: string[] };
  export type PickEvent = { restaurantId: string; type: 'visit' | 'skip'; createdAt: string };
  export const DEFAULT_PROFILE: Profile = { budgetRm: 15, maxDistanceKm: 5, dislikedTags: [] };
  ```
- Produces: `distanceKm(a: LatLng, b: LatLng): number` (haversine, R = 6371), `formatDistance(km: number): string` ("850 m" under 1 km, else "2.3 km").
- Produces: `parsePrice(input: string): number | null`, `typicalPrice(menu: MenuItem[]): number | null`, `priceRange(menu: MenuItem[]): { min: number; max: number } | null`.

- [ ] **Step 1: Write failing tests.**
  - `geo.test.ts`: `distanceKm({lat:2.9727,lng:101.7286},{lat:2.9727,lng:101.7286}) === 0`; UNITEN→Bangi Sentral (`{lat:2.9628,lng:101.7592}`) is between 3.3 and 3.7; `formatDistance(0.85) === '850 m'`; `formatDistance(2.345) === '2.3 km'`.
  - `price.test.ts`: `parsePrice('RM 8.50') === 8.5`, `parsePrice('8,50') === 8.5`, `parsePrice('  7 ') === 7`, `parsePrice('') === null`, `parsePrice('abc') === null`, `parsePrice('0') === null`, `parsePrice('-3') === null`.
  - `typicalPrice`: items in sections `Nasi` (8, 10, 12) and `Minuman` (2, 3) → `10`; only drinks → `null`; empty → `null`; even count of mains (8, 10) → `9`. `priceRange` over all items → `{min:2,max:12}`; empty → `null`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Main dishes = items whose `section` does **not** match `/drink|minuman|air|beverage|side|tambah|add.?on|dessert|pencuci/i`. Typical price = median of main-dish prices, rounded to 2 dp.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: domain types, distance and price helpers`.

---

### Task 3: Opening hours

**Files:**
- Create: `src/lib/hours.ts`
- Test: `src/lib/hours.test.ts`

**Interfaces:**
- Consumes: `OpeningPeriod` (Task 2).
- Produces: `isOpenNow(periods: OpeningPeriod[] | null, now: Date): boolean | null` (null = hours unknown), `closesAt(periods: OpeningPeriod[] | null, now: Date): string | null` (e.g. `"10:00 pm"`, `"3:00 am"`; null if unknown, closed, or 24h).

- [ ] **Step 1: Write failing tests** (all `now` values built from UTC so they are MYT-correct: MYT = UTC+8):
  - Mon 11:00–22:00 period; Monday 12:00 MYT → `true`; Monday 22:30 MYT → `false`.
  - Overnight: Fri open 19:00, close Sat 03:00 → Saturday 01:00 MYT `true`, `closesAt` = `"3:00 am"`.
  - Week wrap: Sat open 20:00, close Sun 02:00 → Sunday 01:30 MYT `true`.
  - 24h: `[{open:{day:0,hour:0,minute:0}}]` → any time `true`, `closesAt` null.
  - `null` periods → `isOpenNow` returns `null`.
  - Empty array `[]` → `false`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement with week-minutes in MYT:
  ```ts
  const WEEK = 7 * 24 * 60;
  const myt = (d: Date) => { const t = new Date(d.getTime() + 8 * 3600_000);
    return t.getUTCDay() * 1440 + t.getUTCHours() * 60 + t.getUTCMinutes(); };
  const wm = (p: OpeningPoint) => p.day * 1440 + p.hour * 60 + p.minute;
  // open if for some period: start = wm(open), end = wm(close); if end <= start, end += WEEK;
  // n = myt(now); open when (start <= n && n < end) || (start <= n + WEEK && n + WEEK < end)
  ```
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: opening hours in Malaysia time`.

---

### Task 4: Pick engine

**Files:**
- Create: `src/lib/pick.ts`
- Test: `src/lib/pick.test.ts`

**Interfaces:**
- Consumes: `Restaurant`, `Profile`, `PickEvent`, `LatLng` (Task 2); `distanceKm`, `typicalPrice` (Task 2); `isOpenNow`, `closesAt` (Task 3).
- Produces:
  ```ts
  export type Suggestion = { restaurant: Restaurant; distanceKm: number; typicalPriceRm: number; score: number; reasons: string[] };
  export type PickContext = { here: LatLng; now: Date; profile: Profile; events: PickEvent[]; rng?: () => number };
  export function rankPicks(restaurants: Restaurant[], ctx: PickContext): Suggestion[];
  export type EmptyReason = 'closed' | 'too_far' | 'over_budget' | 'disliked' | 'no_data' | 'no_restaurants';
  export function emptyReason(restaurants: Restaurant[], ctx: PickContext): EmptyReason;
  ```

- [ ] **Step 1: Write failing tests** (use a fixed `rng: () => 0` and a fixture builder `r(overrides)` with a Nasi section priced 10, open 24h, rating 4.0, 1 km away):
  - excludes closed (`isOpenNow === false`), unknown hours (`null`), farther than `maxDistanceKm`, `typicalPrice > budgetRm`, `typicalPrice === null`, any `cuisineTag` in `dislikedTags` (case-insensitive).
  - nearer beats farther when all else equal.
  - higher rating beats lower when all else equal; `googleRating: null` is treated as 3.5.
  - a place visited 2 days ago ranks below an equal place never visited.
  - a place with 3 skips in the last 14 days ranks below an equal place with none.
  - a place visited 4 times more than 3 days ago ranks above an equal place never visited.
  - same cuisine as yesterday's visit ranks below an otherwise equal different-cuisine place.
  - `reasons` for a 1 km, RM10 pick with budget 15 includes `"1.0 km away"` and `"under your RM15 budget"`; when last visit was 5 days ago includes `"haven't been in 5 days"`; never visited → `"new for you"`.
  - empty catalog → `rankPicks` returns `[]` and `emptyReason` = `'no_restaurants'`; all closed → `'closed'`; all within hours but over budget → `'over_budget'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Filters in this order (`emptyReason` returns the filter that removed the most places; ties go to the earlier filter in this order): `no_data` (hours null or price null), `closed`, `too_far`, `over_budget`, `disliked`. Score:
  ```ts
  const DAY = 86_400_000;
  closeness  = 3 * (1 - d / profile.maxDistanceKm)
  rating     = 2 * clamp(((googleRating ?? 3.5) - 3) / 2, 0, 1)
  loyalty    = 0.3 * min(visitsOlderThan3Days, 5)
  skips      = -0.5 * skipsInLast14Days
  recent     = visitedInLast3Days ? -5 : 0
  sameCuisine= cuisineTags overlap tags of any place visited in last 24h ? -1.5 : 0
  noise      = (ctx.rng ?? Math.random)() * 1.0
  ```
  Sort by score descending.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: pick engine with filters, scoring and reasons`.

---

### Task 5: Nearby sorting and food search

**Files:**
- Create: `src/lib/search.ts`
- Test: `src/lib/search.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `distanceKm`, `typicalPrice`; `isOpenNow`.
- Produces:
  ```ts
  export type NearbyFilters = { openNow: boolean; maxPriceRm: number | null; cuisine: string | null; halalOnly: boolean };
  export type NearbyRow = { restaurant: Restaurant; distanceKm: number | null; openNow: boolean | null; typicalPriceRm: number | null };
  export function nearbySorted(rs: Restaurant[], here: LatLng | null, now: Date, f: NearbyFilters): NearbyRow[];
  export type FoodHit = { item: MenuItem; restaurant: Restaurant; distanceKm: number | null };
  export function searchFood(query: string, rs: Restaurant[], here: LatLng | null): FoodHit[];
  ```

- [ ] **Step 1: Write failing tests:** `nearbySorted` sorts by distance ascending; with `here: null` sorts by `name` and `distanceKm` is null; `openNow` filter keeps only `true`; `maxPriceRm` drops places whose typical price is higher (keeps unknown-price places); `halalOnly` keeps only `'yes'`. `searchFood('nasi lemak', …)` matches item name case-insensitively and ignores extra spaces, also matches `cuisineTags`/`item.tags`; results sorted by distance then price; empty or whitespace query → `[]`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: nearby sorting and food search`.

---

### Task 6: Supabase schema, data layer, sign-in

**Files:**
- Create: `supabase/migrations/001_init.sql`, `src/data/supabase.ts`, `src/data/mappers.ts`, `src/data/catalog.ts`, `src/data/profile.ts`, `src/data/events.ts`, `src/hooks/useCatalog.ts`, `src/screens/SignIn.tsx`
- Modify: `src/main.tsx` (wrap routes in `AuthGate`)
- Test: `src/data/mappers.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `DEFAULT_PROFILE`.
- Produces:
  - `rowToRestaurant(row: RestaurantRow & { menu_items: MenuItemRow[] }): Restaurant`, `restaurantToRow(r: Omit<Restaurant,'id'|'menu'> & {id?: string}): Partial<RestaurantRow>`, `rowToProfile(row: ProfileRow | null): Profile`.
  - `fetchCatalog(): Promise<Restaurant[]>` (restaurants with `menu_items`).
  - `saveRestaurant(r: Omit<Restaurant,'id'> & { id?: string }): Promise<string>` (upsert restaurant, then replace its menu items; returns id; sets `menu_checked_at = now()`, `created_by = auth.uid()` on insert).
  - `getProfile(): Promise<Profile>`, `saveProfile(p: Profile): Promise<void>`.
  - `logEvent(restaurantId: string, type: 'visit' | 'skip'): Promise<void>`, `fetchEvents(sinceDays = 60): Promise<PickEvent[]>`.
  - `useCatalog(): { restaurants: Restaurant[]; loading: boolean; error: string | null; reload(): void }`.

- [ ] **Step 1:** Write `001_init.sql` with the four tables from the spec (`restaurants`, `menu_items` with `on delete cascade`, `profiles` keyed by `user_id uuid references auth.users`, `events`), `opening_hours jsonb`, `cuisine_tags text[]`, `halal text check (halal in ('yes','no','unknown')) default 'unknown'`, index `events(user_id, created_at desc)`. RLS: `restaurants`/`menu_items` select/insert/update for `authenticated`; `profiles`/`events` all operations only where `user_id = auth.uid()`.
- [ ] **Step 2: Write failing tests** `mappers.test.ts`: snake_case row → camelCase `Restaurant` with `menu` mapped and `price_rm` string `"8.50"` → number `8.5`; `restaurantToRow` round-trips; `rowToProfile(null)` equals `DEFAULT_PROFILE`.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implement mappers and data functions. `SignIn.tsx` shows a "Sign in with Google" button (`supabase.auth.signInWithOAuth({ provider: 'google' })`); `AuthGate` renders `SignIn` when there is no session.
- [ ] **Step 5:** `npm test` → PASS. Manual: create a Supabase project, enable Google provider, run the migration in SQL editor, put keys in `.env.local`, `npm run dev`, sign in → tabs appear.
- [ ] **Step 6:** Commit `feat: supabase schema, data layer and Google sign-in`.

---

### Task 7: Add / edit restaurant (with Google Places)

**Files:**
- Create: `src/data/places.ts`, `src/screens/EditRestaurant.tsx`
- Test: `src/data/places.test.ts`, `src/screens/EditRestaurant.test.tsx`

**Interfaces:**
- Consumes: `saveRestaurant`, `Restaurant`, `OpeningPeriod`, `parsePrice`.
- Produces:
  - `type PlaceDraft = Pick<Restaurant,'googlePlaceId'|'name'|'lat'|'lng'|'address'|'openingHours'|'googleRating'>`
  - `placeToDraft(p: GooglePlace): PlaceDraft`
  - `searchPlaces(query: string): Promise<PlaceDraft[]>` — `POST https://places.googleapis.com/v1/places:searchText`, headers `X-Goog-Api-Key: VITE_GOOGLE_MAPS_KEY`, `X-Goog-FieldMask: places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.regularOpeningHours`, body `{ textQuery, locationBias: { circle: { center: { latitude: 2.9727, longitude: 101.7286 }, radius: 20000 } } }`.

- [ ] **Step 1: Write failing tests:**
  - `places.test.ts`: `placeToDraft` maps `displayName.text`, `location.latitude/longitude`, `rating`, `regularOpeningHours.periods` → `OpeningPeriod[]`; missing `regularOpeningHours` → `openingHours: null`; missing `rating` → `null`.
  - `EditRestaurant.test.tsx` (mock `searchPlaces` and `saveRestaurant`): choosing a place result fills name and address; typing a menu row name + price and pressing Enter in the price field adds a new empty row with focus on its name field; a row with price `"abc"` shows "Check this price" and the Save button is disabled; Save calls `saveRestaurant` with `menu` prices as numbers and `area` from the Area select (`Bangi Sentral`, `Jalan Diplomatik`, `Other`), blank rows dropped.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Form fields: place search, Area select, summary (textarea), cuisine tags (comma separated), halal (yes/no/unknown), menu rows (section, name, price). Section field remembers the last typed section for new rows. `/r/:id/edit` loads the existing restaurant from `useCatalog`. After save, navigate to `/r/:id` and call `reload()`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: add and edit restaurants with Google Places autofill`.

---

### Task 8: Location hook, Nearby screen, Restaurant page

**Files:**
- Create: `src/hooks/useLocation.ts`, `src/screens/Nearby.tsx`, `src/screens/RestaurantPage.tsx`
- Test: `src/screens/Nearby.test.tsx`, `src/screens/RestaurantPage.test.tsx`

**Interfaces:**
- Consumes: `useCatalog`, `nearbySorted`, `formatDistance`, `typicalPrice`, `priceRange`, `isOpenNow`, `closesAt`.
- Produces: `useLocation(): { status: 'loading' | 'ok' | 'denied' | 'unavailable'; here: LatLng | null }` (uses `navigator.geolocation.watchPosition`, `enableHighAccuracy: false`, `maximumAge: 60000`).

- [ ] **Step 1: Write failing tests** (mock `useCatalog` and `useLocation`):
  - Nearby: rows in distance order showing name, `formatDistance`, "Open"/"Closed", and price "~RM10"; toggling "Open now" hides closed rows; with `status: 'denied'` shows "Turn on location to see distances" and rows still listed by name; "Add restaurant" button links to `/add`; "Map" toggle renders the map container.
  - RestaurantPage: shows summary, halal label, "Open until 10:00 pm", Google rating, a "Open in Google Maps" link to `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>&query_place_id=<googlePlaceId>`, menu grouped by section with `RM8.50` formatting, "Menu last checked 3 Nov 2026"; with empty menu shows "Menu not added yet" and an "Add menu" link to `/r/:id/edit`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Map view uses react-leaflet with OSM tiles, a marker per row and a "you are here" marker; tapping a marker opens `/r/:id`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: nearby list and map, restaurant page`.

---

### Task 9: Search food screen

**Files:**
- Create: `src/screens/SearchFood.tsx`
- Test: `src/screens/SearchFood.test.tsx`

**Interfaces:**
- Consumes: `searchFood`, `useCatalog`, `useLocation`, `formatDistance`.

- [ ] **Step 1: Write failing test:** typing "nasi lemak" lists hits as "<item> · RM<price> · <restaurant> · <distance>", each linking to `/r/:id`; no hits shows "No one sells that yet"; empty input shows nothing.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement with a 200 ms debounce.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: food search screen`.

---

### Task 10: Me screen (profile and history)

**Files:**
- Create: `src/screens/Me.tsx`
- Test: `src/screens/Me.test.tsx`

**Interfaces:**
- Consumes: `getProfile`, `saveProfile`, `fetchEvents`, `useCatalog`.

- [ ] **Step 1: Write failing test** (mock data layer): loads profile into Budget (RM), Max distance (km) and Disliked tags (chips built from all `cuisineTags` in the catalog); Save calls `saveProfile` with numbers; budget `0` or empty disables Save; History lists visits newest first as "<restaurant> · <date>" (skips not listed); "Sign out" calls `supabase.auth.signOut`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: profile settings and visit history`.

---

### Task 11: Today screen

**Files:**
- Create: `src/screens/Today.tsx`
- Test: `src/screens/Today.test.tsx`

**Interfaces:**
- Consumes: `rankPicks`, `emptyReason`, `useCatalog`, `useLocation`, `getProfile`, `fetchEvents`, `logEvent`, `formatDistance`, `closesAt`.

- [ ] **Step 1: Write failing tests** (mock hooks and data layer, fixed `Date`):
  - shows the top pick card: name, distance, "~RM10 per person", "Open until 10:00 pm", rating, and reasons joined with " · ".
  - "I'm going here" calls `logEvent(id, 'visit')` and opens `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>&destination_place_id=<googlePlaceId>` via `window.open`.
  - "Next" calls `logEvent(id, 'skip')` and shows the second pick; after the last pick shows "That's everything that fits right now" with a "Start over" button.
  - tapping the card navigates to `/r/:id`.
  - location `denied` → "Turn on location to get a pick"; `loading` → "Finding you…".
  - no picks with `emptyReason = 'over_budget'` → "Nothing fits right now — everything open is over your RM15 budget" plus a "Change budget" link to `/me`; `'closed'` → "…nothing nearby is open right now"; `'too_far'` → "…nothing open within 5 km" with "Change distance"; `'no_restaurants'` → "No restaurants yet" with "Add restaurant" link.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Ranking is computed once per screen load (and on "Start over"), not after each tap, so "Next" walks the list.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: today pick screen`.

---

### Task 12: Deploy and phone check

**Files:**
- Create: `vercel.json` (SPA rewrite: all routes → `/index.html`), `README.md` (setup: Supabase project, migration, Google OAuth, Places key restrictions, env vars, deploy)

- [ ] **Step 1:** `npm test` → all PASS; `npm run build` → succeeds.
- [ ] **Step 2:** Deploy to Vercel with the three env vars; add the Vercel URL to Supabase Auth redirect URLs and to the Google key's allowed referrers.
- [ ] **Step 3:** Manual check on an Android phone and an iPhone: install to home screen; sign in; add one real restaurant at Bangi Sentral with 5+ menu items; Today shows a pick with distance and price; "I'm going here" opens Google Maps directions; "Next" moves on; Nearby map shows the pin; airplane mode after load still shows the app shell.
- [ ] **Step 4:** Commit `chore: deploy config and setup readme`.
