# Makan Mana

Can't decide where to eat? Open the app and it picks one place for you: open now, close by, within your budget, and not somewhere you went in the last few days. It learns from what you tap: **I'm going here** counts as a visit, **Next** counts as a skip.

The catalog of restaurants, menus and prices is shared. You and your friends add places by hand. Your budget, dislikes and history are private to you.

## Run it locally

Needs Node 20+.

```bash
npm install
cp .env.example .env.local   # then fill in the three values (see below)
npm run dev
npm test                     # unit and screen tests
```

## One-time setup

### 1. Supabase (database and login)

1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste `supabase/migrations/001_init.sql`, and run it.
3. Under **Project Settings → API**, copy the **Project URL** and the **anon public** key into `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Under **Authentication → Providers**, turn on **Google**. Supabase's guide shows how to create the Google OAuth client ID and secret.
5. Under **Authentication → URL Configuration**, add `http://localhost:5173` and, later, your Vercel URL to **Redirect URLs**.

6. **Keep strangers out.** Anyone who signs in can edit the shared catalog, and there is no undo. Once you and your friends have signed in once, go to **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. To add a friend later, turn it on for a minute while they sign in.

### 2. Google Maps key (only used when adding a restaurant)

1. In Google Cloud Console, enable **Places API (New)**.
2. Create an API key. Restrict it:
   - **Application restriction:** websites. Add `http://localhost:5173/*` and `https://<your-app>.vercel.app/*`.
   - **API restriction:** Places API (New) only.
3. Put it in `.env.local` as `VITE_GOOGLE_MAPS_KEY`.

Day-to-day use (Today, Nearby, Search) makes no Google calls. Distances are worked out on the phone.

### 3. Deploy (Vercel)

1. Push this repo to GitHub, then import it in Vercel (framework: Vite).
2. Add the same three environment variables in Vercel.
3. Add the Vercel URL to Supabase redirect URLs and to the Google key's allowed websites.

### 4. Install on your phone

Open the Vercel URL, then:
- **Android (Chrome):** menu → *Add to Home screen* / *Install app*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

## Adding a restaurant

Nearby → **Add restaurant** → search the place name → pick it (this fills in location, hours and rating) → write a short summary, tags, halal → type the menu. Press **Enter** in a price to jump to the next item.

Tags matter: the app avoids the cuisine you had yesterday, and you can tell it to never suggest a tag (Me → Never suggest).

A place only shows up as **Today's pick** once it has opening hours (from Google) and at least one main dish with a price.

## How the pick works

`src/lib/pick.ts`. Places are filtered (open now, within your max distance, typical price ≤ budget, none of your disliked tags), then scored on closeness, Google rating, how often you go back, recent skips, a big penalty for anything visited in the last 3 days, a smaller one for yesterday's cuisine, and a little randomness. "Typical price" is the median price of main dishes (drinks and sides don't count).
