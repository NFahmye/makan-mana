# Lunch Picker ("Makan Mana") — Design

Date: 2026-11-28
Status: draft, awaiting approval

## Intent and the why

Every day, the user and their friends around UNITEN lose time deciding what to eat. There are too many options, nobody knows what things cost, some don't care where they go, and some worry whether a place is any good.

The app answers the question **for them**. You open it and it says "today: X". It shows why X fits (open now, close by, within budget, decent rating, not eaten recently) and gives the menu with prices. Behind the pick there is a browsable catalog of restaurants with full menus and prices, searchable by location (the main way) or by food.

First version: a **personal app**. Each person has their own profile, budget and history, and the app picks for that one person.

## Goals

1. **Decide for me.** One tap gives a single suggestion for right now, chosen from open restaurants near the user, within their budget, avoiding their dislikes and recent repeats.
2. **Learn quietly.** The app learns only from what the user does: tapping "I'm going here" counts as a visit, tapping "Next" counts as a skip. Places visited often rank higher and places skipped often rank lower. No rating step is required.
3. **Catalog with real prices.** Every restaurant shows its location, its distance from the user, its opening hours, its Google rating, a short summary of what it sells, and its full menu with prices in RM.
4. **Search.** Location-based search is primary: a list or map of places sorted by distance from the user. Food-based search is secondary: search for "nasi lemak" and see which places sell it and at what price.
5. **Fast data entry.** Adding a restaurant should take a couple of minutes, because the user and their friend will enter every menu by hand, mostly from Google Maps.

## Non-goals (this version)

- **Group mode**, meaning a combined pick for several people. It is planned as a later update and is left out of this design entirely. (The shared catalog does keep that door open.)
- Native app store apps.
- Ordering, delivery or payment.
- Automatically scraping menus from Google Maps, GrabFood or Foodpanda.
- Public launch. The users are the user and their friends.

## Anti-goals (failure even if it "works")

- The pick feels random or ignores obvious things: suggesting a closed place, a place 20 km away, or something far over budget.
- Adding a restaurant is so tedious that the catalog stops growing after the first week.
- The app nags for ratings or feedback after every meal.
- Day-to-day use costs money in API fees.

## Constraints

- **Area.** Start with **Bangi Sentral** and **Jalan Diplomatik (Putrajaya)**. Later: the rest of Bangi, Sungai Merab, Putrajaya, Cyberjaya and Kajang. The data model must not assume a fixed area.
- **Data source.** Menus and prices are entered by hand by the users, mostly read from Google Maps (menu photos, listed items, reviews). Prices change, so each menu records when it was last checked.
- **Platforms.** Android and iPhone, with no app store.
- **Cost.** Must run on free tiers at this scale.
- **Locale.** Malaysia: prices in RM. Halal status matters to many users, so it is a field on each restaurant.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Installable web app (PWA) + Supabase + Google Maps** | One codebase for Android and iPhone, no store, free at this scale, and the pick logic is plain code. Slightly less polished than native, and push notifications on iPhone are limited. | **Chosen by the user** |
| B. Native app (Flutter / React Native) + Supabase/Firebase | Native feel, can go to the Play Store later. More setup and slower to get running, and iPhone builds need a Mac. | Not chosen; possible later move |
| C. No-code (Glide / FlutterFlow + Sheets) | Fastest to a catalog, but the pick logic (budget, distance, variety, learning) is hard to express in it, and that logic is the core of the app. | Rejected |

## What was decided

- **Personal app first**; group mode is a future update and is ignored for now. *(user)*
- **Approach A:** PWA + Supabase + Google Maps. *(user)*
- **Starting area:** Bangi Sentral and Jalan Diplomatik. *(user)*
- **Primary search is location-based**, sorted by distance from the current location. Food search is secondary. *(user)*
- **Each restaurant has its full menu with prices** and a summary of what it sells. *(user)*
- **"App decides for me"** is the headline feature, and it learns from the user's data over time. *(user)*
- **Learning from taps only** ("I'm going here" / "Next"), with no required ratings. The user liked the idea of learning from behaviour but was unsure about likes/ratings, so ratings are left out of this version. *(proposed by Claude, not explicitly confirmed; the user was unsure about likes)*

## Design

### Screens

1. **Today** (home)
   - A big card: restaurant name, distance, price range per person, "open until 10pm", Google rating, and one line on why it was picked ("close by, under your RM12 budget, haven't been in 5 days").
   - Buttons: **I'm going here**, which logs a visit and opens directions in Google Maps, and **Next**, which logs a skip and shows another pick.
   - Tapping the card opens the restaurant page.
2. **Nearby** — restaurants sorted by distance from the current location, as a list with an optional map view. Filters: open now, max price, cuisine, halal.
3. **Search food** — type a dish or cuisine and see the matching menu items across restaurants, with price and distance.
4. **Restaurant page** — summary, cuisine tags, halal status, hours, Google rating, a link to Google Maps, the full menu grouped by section with prices, and "menu last checked on <date>".
5. **Add / edit restaurant** — search Google Places by name, and the name, coordinates, address, hours, rating and place ID fill in automatically. Then type the summary, tags, halal status and menu items. Menu entry should be fast: one row per item (name, price, optional section), and pressing Enter adds the next row.
6. **Me** — budget per meal (RM), disliked cuisines or tags, maximum distance, and history of visits.

### Data (Supabase / Postgres)

- `restaurants`: id, google_place_id, name, lat, lng, address, area (e.g. "Bangi Sentral"), opening_hours (from Google, stored), google_rating, summary, cuisine_tags[], halal (yes / no / unknown), menu_checked_at, created_by
- `menu_items`: id, restaurant_id, section, name, price_rm, tags[]
- `profiles`: user_id, budget_rm, max_distance_km, disliked_tags[]
- `events`: user_id, restaurant_id, type (`visit` | `skip`), created_at

The catalog (`restaurants`, `menu_items`) is shared by all users. `profiles` and `events` are private to each user.

### How the pick works

1. **Hard filters:** open now, within max distance, typical price ≤ budget, and none of the user's disliked tags.
2. **Score** each remaining place using:
   - closeness (nearer is better)
   - Google rating
   - the user's own history: past visits raise the score, recent skips lower it
   - variety: a strong penalty if visited in the last few days, a milder one if the same cuisine was eaten yesterday
   - a little randomness, so the app doesn't always say the same thing
3. Show the top pick. **Next** shows the next one and logs a skip.
4. **Typical price** of a restaurant = the median price of its main-dish menu items.

### Logins

Each person signs in (Supabase Auth, Google sign-in) so their profile and history follow them across devices. Any signed-in user can add or edit restaurants.

## Left to the builder

- Frontend framework and UI library, as long as the result is an installable PWA.
- The exact scoring weights and the variety window. Start simple and tune them by using the app.
- How "main dish" is decided for typical price (a section name, a tag, or a price threshold).
- Map library for the Nearby map view.
- How opening hours from Google are stored and refreshed.
- Visual design.

## Calls Claude made (check these)

- Working name "Makan Mana". It's a placeholder.
- Halal status as a restaurant field.
- Google sign-in for logins.
- Distance calculated on the phone from stored coordinates (no Maps API call per use), with Google Places called only when adding a restaurant.
- "I'm going here" also opens Google Maps directions.
- English UI.
