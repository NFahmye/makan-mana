# Makan Mana

Can't decide where to eat? Open the app and it picks one place for you: open now, close by, within your budget, and not somewhere you went in the last few days. It learns from what you tap: **I'm going here** counts as a visit, **Next** counts as a skip.

The catalog of restaurants, menus and prices is shared. You and your friends add places by hand. Your budget, dislikes and history are private to you.

## Run it locally

Needs Node 20+.

```bash
npm install
cp .env.example .env.local   # then fill in the two values (see below)
npm run dev
npm test                     # unit and screen tests
```

## One-time setup

### 1. Supabase (database and login)

1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste `supabase/migrations/001_init.sql`, and run it. Then do the same with `supabase/migrations/002_grants.sql` (without it, saving fails with "permission denied").
3. Under **Project Settings → API**, copy the **Project URL** and the **anon public** key into `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Under **Authentication → Providers**, turn on **Google**. Supabase's guide shows how to create the Google OAuth client ID and secret.
5. Under **Authentication → URL Configuration**, add `http://localhost:5173` and, later, your Vercel URL to **Redirect URLs**.

6. **Keep strangers out.** Anyone who signs in can edit the shared catalog, and there is no undo. Once you and your friends have signed in once, go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. To add a friend later, turn it on for a minute while they sign in.

### 2. No map key needed

The app uses free OpenStreetMap for the map and for the optional place search, so there is no Google Maps key, no billing and no card. (Google sign-in in step 1.4 is separate and free: it needs an OAuth client, not billing.)

### 3. Deploy (Vercel)

1. Push this repo to GitHub, then import it in Vercel (framework: Vite).
2. Add the same two environment variables in Vercel.
3. Add the Vercel URL to Supabase redirect URLs, and set it as the Site URL.

### 4. Install on your phone

Open the Vercel URL, then:
- **Android (Chrome):** menu → *Add to Home screen* / *Install app*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

## Starter catalog (optional)

`supabase/seed/starter_places.sql` adds about 85 places around Bangi Sentral and Jalan Diplomatik from OpenStreetMap: name, location, address, and cuisine, halal and hours where OpenStreetMap has them. Paste it into the Supabase **SQL Editor** and run it once. It skips anything already in your catalog. The same list is in `data/starter-places.csv` to read.

Menus are not included. Add them in the app (Edit → *Paste menu text from a photo*). A place shows up as Today's pick once it has a priced main dish.

**Chain menus.** After that, run `supabase/seed/chain_menus.sql` the same way. It gives every KFC, Pizza Hut, Domino's, 4Fingers, Marrybrown and KyoChon branch in your catalog the chain's menu with prices (from their own websites or online ordering pages, where prices can be a little higher than at the counter; listed in `data/chain-menus.csv` with the source and date). It only fills branches with no menu yet. To add another chain, add its rows to the CSV and run `node scripts/chain-menus-sql.mjs`.

For more areas, add them to `AREAS` in `scripts/osm-starter.mjs` and run `node scripts/osm-starter.mjs`. Data © OpenStreetMap contributors (ODbL).

## Adding a restaurant

Nearby → **Add restaurant**, then:

1. **Paste the Google Maps share link.** In Google Maps, open the place → **Share** → **Copy link**, paste it, tap **Fill in**. This fills in the name and location. (Share links only work on the live Vercel app, not on localhost.)
   No link? **Search OpenStreetMap** by name instead, or type the details.
2. **Location**, if the link didn't set it: tap **I'm here now** while at the shop, paste coordinates (long-press the spot in Google Maps and copy the numbers like `2.9628, 101.7592`), or tap the map.
3. **Opening hours.** Choose *Set hours*, pick the opening and closing times, and untick the days it's closed. A closing time after midnight is fine. Choose *Not sure* if you don't know yet.
4. Write a short summary, tags and halal.
5. **Menu.** Open **Paste menu text from a photo**. Open a menu photo (the Menu photos on the Google Maps listing, or one you took), copy its text, and paste:
   - **iPhone:** press and hold the text in the photo → **Select All** → **Copy**.
   - **Android:** tap **Lens** → **Text** → **Select all** → **Copy**.
   Tap **Add to menu**. The app splits it into items, prices and sections. Check them, fix anything misread, then **Save**. You can also type items by hand: press **Enter** in a price to jump to the next item.

Tags matter: the app avoids the cuisine you had yesterday, and you can tell it to never suggest a tag (Me → Never suggest).

A place shows up as **Today's pick** once it has at least one main dish with a price. Places with unknown hours can still be picked, but rank a little lower and say "hours unknown".

## How the pick works

`src/lib/pick.ts`. Places are filtered (open now or hours unknown, within your max distance, typical price ≤ budget, none of your disliked tags), then scored on closeness, rating (if any), how often you go back, recent skips, a big penalty for anything visited in the last 3 days, a smaller one for yesterday's cuisine, and a little randomness. "Typical price" is the median price of main dishes (drinks and sides don't count).
