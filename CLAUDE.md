# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Cash Pedal is a vehicle financial toolkit at [cashpedal.io](https://cashpedal.io). It helps users make smarter car-buying decisions through calculators, comparisons, checklists, and AI advice. Pro features are gated behind a Stripe purchase (one-time pass or subscription), an email-capture bonus-credit funnel, or promo codes.

**Stack:** React 18 + Vite 5 + Tailwind CSS 3 + React Router DOM v6 + Recharts + Express + PostgreSQL (`pg`) + Stripe
**Deployment:** Railway (via `railway.toml`) with nixpacks builder

---

## Development Commands

```bash
npm install          # Install dependencies
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build → dist/
npm run preview      # Preview production build locally
npm run start        # Start production server (used by Railway)
```

Verification (no unit-test framework — these are the checks that run in CI):

```bash
node scripts/verify-tco.mjs                     # TCO/maintenance accuracy harness (±10% vs AAA/CR benchmarks)
node scripts/verify-lifestyle.mjs               # Lifestyle engine sanity harness (pillars sum, monotonicity, debt/roommate effects)
node scripts/verify-money-values.mjs            # Money values assessment harness (scoring bounds, pure-respondent ranking, budget conservation)
python3 scripts/validate_vehicle_data.py        # Validates src/data/vehicles.json (required for any change to it)
python3 scripts/validate_vehicle_data.py --write-baseline   # Accept verified pricing anomalies
node scripts/smoke-test.mjs [base-url]          # Headless-Chromium smoke test (needs: npm install --no-save playwright && npx playwright install chromium)
```

---

## Architecture

Single deploy unit: `server.js` (Express, ~2,400 lines, no framework beyond Express itself) serves the compiled React SPA from `/dist` and exposes all `/api/*` endpoints. There is no ORM — raw SQL via `pg`, with tables created/migrated idempotently at boot (`CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`; no migration files). Most calculation logic lives **client-side** in React components and `src/utils/vehicleCosts.js`; the server handles payments, entitlements, analytics ingestion, and third-party API proxying/caching.

```
src/
├── main.jsx                  # React entry point
├── App.jsx                   # Router — all routes; every page except Landing is lazy-loaded
├── index.css                 # Global styles and design tokens
├── components/
│   ├── ErrorBoundary.jsx     # Wraps the whole app
│   ├── ProGate.jsx           # Wraps pro-only features with access check
│   ├── PaywallModal.jsx      # Purchase upsell modal
│   ├── landing/              # Landing-page sections (Hero, HeroEntryCard, FAQ, …)
│   └── ...                   # Navbar, Footer, ResultCard, NextStep, ProUpsell, etc.
├── pages/                    # One component per route (see Routes below)
├── hooks/
│   ├── useSubscription.js    # Entitlement state — localStorage cache + daily server re-verify
│   └── useBonusCredits.js    # Email-funnel bonus-credit balance (server is source of truth)
├── utils/
│   ├── vehicleCosts.js       # Shared cost model: depreciation, fuel, maintenance, registration, insurance
│   ├── analytics.js          # GA4 + Meta Pixel wrappers (safe no-ops when scripts absent)
│   ├── abTest.js             # Persistent 50/50 hero A/B variant
│   ├── marketSearch.js       # Fires /api/track-search
│   ├── session.js            # Anonymous browser session UUID
│   └── safeStorage.js        # localStorage guards for locked-down in-app browsers
└── data/
    ├── vehicles.json         # Vehicle make/model/year/trim database (~520 KB, static, validated in CI; base MSRP excl. destination)
    ├── posts.js              # Blog posts — add posts here (instructions at top of file), no CMS
    ├── surveyData.js         # Car survey questions and scoring logic
    └── checklistData.js      # Maintenance checklist items by mileage range
```

### Routes (src/App.jsx)

| Path | Component | Description |
|---|---|---|
| `/` | `Landing` | Hero page with tool grid (only eagerly-loaded route) |
| `/lifestyle` | `LifestyleCalculator` | Lifestyle calculator (primary entry point). Location is statewide, a listed city, or an area type (`_metro` / `_rural` → `areaRow()`). Accepts a one-shot handoff from Money Values (`?from=money-values` + `src/utils/lifestyleHandoff.js`, 1-hour TTL, consumed on read): profile and values-based priorities prefilled, survey skipped, lands on results. It can also build from a **saved** Money Values result (`loadSavedMoneyValues()` in `src/utils/moneyValuesSaved.js`, offered on the start screen): while linked (`valuesLinked` in the calculator's saved state, survives revisits until the visitor unlinks, retakes or picks a stage) the generic dining/travel card is replaced by the Lifestyle pillar split across the visitor's value categories (`splitLifestyle()` in `moneyValues.js`). Both pages compute from `valuesPriorities()` (whole-number priorities) so their numbers match exactly — `verify-money-values.mjs` checks this. Flow: profile + priorities survey → Foundation/Lifestyle/Cushion pillars → housing (rent vs buy, roommates), neighborhood types, dining/travel, car tier. Engine: `src/utils/lifestyle.js`; data: `src/data/lifestyleData.json` (states) + `src/data/lifestyleCities.json` (381 cities, lazy-loaded), both generated by `scripts/build-lifestyle-data.mjs` from Census ACS 2020–2024 5-yr + BEA RPP 2024 + Tax Foundation state tax + MIT Living Wage child care (run `scripts/fetch-lifestyle-sources.sh` first; state income tax from the Tax Foundation 2026 table, federal 2026 brackets hard-coded in `lifestyle.js`); spec: `docs/LIFESTYLE_CALCULATOR_SPEC.md` |
| `/money-values` | `MoneyValues` | **Beta, noindex.** Location: state plus a listed city or an area type (`areaRow()` in `lifestyle.js`: metro or rural portion of the state from `src/data/lifestyleAreas.json`, built by `scripts/build-lifestyle-areas.mjs` from BEA PARPP 2024). Money Values Assessment: 30 Likert/forced-choice questions → 4 money dimensions (Now/Later, Experiences/Things, Shared/Independent, Convenience/DIY) → one of 16 archetypes + 12 spending categories tiered love/like/cut → values-based budget (reuses `computeLifestyle`; Lifestyle pillar re-split by values). Questions/archetypes: `src/data/moneyValuesQuiz.js`; engine: `src/utils/moneyValues.js`. Optional **deep dive** after the results (`src/data/moneyValuesDeep.js`, own `DEEP_VERSION`): 25 subtler items (purchase recall/regret, forced trade-offs, money beliefs, pain of paying, fixed-cost preferences) that add evidence to the same category/dimension scores (negative weights allowed, scores clamped) and produce a mindset read-out plus `prefs` (housing / commute / own / carAge / groceries) that tune `valuesPriorities()`. With a budget, a "Lock in your fixed costs" card (`src/components/MoneyValuesDeep.jsx` + `src/utils/fixedCostPlan.js`) gives each Foundation line a target from the location data and pre-filtered outbound searches (Zillow, Apartments.com, Zumper, Homes.com, Cars.com, FCC broadband map, state power-choice sites, HealthCare.gov, Childcare.gov); URL formats live only in `LISTING_SITES`, and the search city / ZIP never leave the browser. Results end with a "Go deeper" section (`NextSteps`) that opens the Lifestyle calculator via a handoff and links the car tools and the nearest salary guide, ordered by the visitor's car tier |
| `/tco` | `TCOFlow` | Guided/simple TCO estimate flow — the primary funnel |
| `/tco-full` | `TCOCalculator` | Full TCO / loan calculator with live math (~3,700 lines) |
| `/compare` | `MultiVehicleComparison` | Compare up to 5 vehicles |
| `/salary` | `SalaryCalculator` | Minimum salary for a vehicle (20/4/10) |
| `/survey` | `CarSurvey` | Vehicle type personality quiz |
| `/checklist` | `CarBuyingChecklist` | Used car maintenance audit |
| `/wheelzard` | `WheelZard` | Wheel-Zard AI chatbot (external custom GPT via iframe/link — no server-side AI in this repo) |
| `/resources` | `Resources` | Affiliate resource links |
| `/market` | `MarketAnalytics` | Most-searched vehicles, nationally and by state |
| `/blog`, `/blog/:slug` | `Blog`, `BlogPost` | Blog index and posts (content in `src/data/posts.js`) |
| `/about`, `/privacy`, `/terms` | `About`, `Privacy`, `Terms` | Static/informational pages |
| `/subscribe` | `Subscribe` | Stripe checkout and account management |
| `/take-home-pay-calculator`, `/rent-affordability-calculator`, `/house-affordability-calculator`, `/cost-of-living-calculator`, `/car-affordability-calculator` | `CalculatorLanding` | Calculator landing pages named for high-volume searches: a quick estimate from the existing models, then a pre-filled hand-off to `/lifestyle` (or `/affordability` for cars). Copy/FAQ in `ROUTE_META` (`landing` names the estimator); the server pre-renders a worked example, or the visitor's own numbers from `?income=&state=&city=` |
| `/methodology` | `Methodology` | Data sources, formulas, verification, editorial policy, corrections log and founder bio — content in `src/data/methodology.js` |
| `/income/*` | `IncomePage` | Salary answer pages — `/income` and `/income/<amount>-a-year` for 36 levels from $25k to $500k (content from `src/data/incomePages.js`) |
| `/cost-of-living/*` | `CostOfLiving` | Salary needed to live comfortably — index, 51 state and 381 city pages (content from `src/data/costOfLiving.js`) |
| `/guides`, `/guides/:slug` | `Guide` | Programmatic affordability answer pages (content generated by `src/data/guides.js`) |
| `*` | `NotFound` | 404 catch-all |

---

## Monetization / Entitlement Model

Four ways a visitor gets Pro access, all resolved server-side:

1. **One-time pass** (default `passType` in checkout) — Stripe `mode: 'payment'`, grants `ACCESS_DAYS` (60) of access, `purchase_type: 'one_time'`, no auto-renewal.
2. **Subscription** — Stripe `mode: 'subscription'`, period tracked from the Stripe subscription object.
3. **Bonus credits** — `/api/claim-bonus` trades name + email for 5 free Pro calculations (`BONUS_CREDITS`). One claim per email *and* per anonymous session. Spent atomically via `/api/spend-bonus`; the server (`bonus_credits` table) is the source of truth, localStorage is only a display cache.
4. **Promo codes** — `PROMO_CODES` env (unlimited, permanent) or the capped beta code (default `BETAPEDAL50`: 50 browsers ever, 30 days each, enforced via the `promo_redemptions` table). `PRO_USER_EMAILS` env bypasses all checks.

Device access is limited to 2 devices per subscriber (30-day device expiry), keyed by HMAC-anonymized IP — requires `IP_HMAC_SECRET`, otherwise device enforcement is skipped. Client-side, `useSubscription.js` reads localStorage first and re-verifies against `POST /api/subscription-status` at most once per day. Pro features are wrapped with `<ProGate>`, which shows `<PaywallModal>` to non-entitled users.

---

## Backend API (server.js)

Express hardening in place: `helmet`, `compression`, `express-rate-limit` (a general limiter plus stricter `sensitiveLimiter`/`cancelLimiter`), `trust proxy = 1` for Railway. Identity-bearing endpoints use POST so emails never appear in access logs.

| Endpoint | Purpose |
|---|---|
| `POST /api/create-checkout-session` | Create Stripe checkout session (`passType`: `'one_time'` default or `'subscription'`) |
| `GET /api/verify-session` | Verify completed Stripe session; upserts subscriber, fires email/CRM automations |
| `POST /api/subscription-status` | Check entitlement by email (device-limited) |
| `POST /api/cancel-subscription` | Cancel active subscription |
| `POST /api/reset-devices` | Reset device count for subscriber |
| `POST /api/claim-bonus` / `POST /api/spend-bonus` / `POST /api/bonus-status` | Email-funnel bonus credits: claim (name+email → 5 credits), atomic spend, balance check |
| `POST /api/verify-promo-code` | Verify/redeem a promo code — env `PROMO_CODES` (unlimited) or the capped beta code |
| `POST /api/consent` | Save user consent record |
| `POST /api/user-data` | Save user data (tips opt-in funnel) |
| `POST /api/delete-my-data` | GDPR erasure — deletes profile data; consent + Stripe records retained |
| `POST /api/track-usage` | First-party usage events (allowlisted feature/gate values, anonymized IP) |
| `POST /api/track-search` | Record a vehicle search (make/model + optional state) for market analytics |
| `POST /api/track-calculation` | Record a completed TCO calculation snapshot (make/model/year plus user-entered asking price, mileage, financing terms; location coarsened to state + zip3) |
| `POST /api/money-values` | Save a Money Values Assessment result — upserts one row per session in `money_values_results`, re-scored server-side from raw answers; returns the share code `result_id` |
| `GET /api/money-values/:resultId` | Public read of a shared result by share code — answers + tag overrides only (no session id, no profile) |
| `POST /api/money-values/delete` | Visitor-initiated deletion of their saved result (by session UUID) |
| `GET /api/insights/money-values` | **Protected** (`x-api-key`) aggregate spending-values export: archetype mix, per-category avg score / love / cut rates, by income band, area type and state, plus deep-dive belief / style / trigger / preference shares; cells under 5 respondents suppressed |
| `GET /api/market-analytics` | Public aggregate rankings — top vehicles nationally and by state (`?state=CA`) |
| `GET /api/insights/market` | **Protected** full per-state insights export (requires `x-api-key`) — the sellable dataset |
| `GET /api/reliability/:make/:model/:year` | NHTSA recall/complaint proxy, cached 7 days in `nhtsa_cache`; degrades gracefully on NHTSA timeout |
| `GET /api/fuel-prices` | State-level fuel prices from EIA (in-memory weekly cache); static fallback without `EIA_API_KEY` |
| `GET /api/electricity-rate?zip=XXXXX` | Zip-level residential $/kWh from OpenEI URDB; cached 30 days per zip; `null` rate when key absent or zip not found |
| `POST /api/market-value` | **Pro-only** (requires active subscriber email in body). Median local dealer asking price (plus quartiles + sample size) for a year/make/model within ~100 mi of a zip, via the Marketcheck or Auto.dev listings API with monthly-quota tracking and provider fallback; cached per year/make/model/zip3 in the `market_value_cache` Postgres table — served fresh for 24h, refreshed when quota allows, and served stale (age-stamped `ageDays`) for up to 90 days when quota is exhausted; returns `null` price when not entitled, no key configured, or no data available |
| `POST /api/stripe-webhook` | Stripe webhook (raw body — registered before `express.json()`) |
| `GET /api/affordability?salary=N` | **Public, CORS-enabled** agent API — max vehicle price at 10/15/20% of income, monthly budget, example vehicles (optional `state`, `mode=lease`, `down_pct`, `term`, `apr`, `annual_miles`). Defined in `ai-search.js` |
| `GET /api/required-salary?price=N` | **Public, CORS-enabled** agent API — salary needed for a vehicle price, same optional params |
| `GET /api/cost-of-living?state=TX&city=Austin` | **Public, CORS-enabled** agent API — salary needed to live comfortably (single / couple / family of four), minimum salary, rents, price level, home value, child care for a state or one of 381 cities |
| `GET /api/salary-breakdown?income=N&state=XX` | **Public, CORS-enabled** agent API — hourly rate, take-home after 2026 federal/FICA/state tax (single filer), affordable rent / home / car, and how many of 381 cities the salary is comfortable in |
| `GET /api/salary-equivalent?income=N&from_state=&to_state=` | **Public, CORS-enabled** agent API — salary with the same buying power in another city/state (optional `from_city`, `to_city`, `household`) |
| `GET /openapi.json`, `/robots.txt`, `/sitemap.xml`, `/llms.txt` | AI-search discoverability, generated in `ai-search.js` from `src/data/seo.js` + `src/data/posts.js` |
| `GET /api/health` | Health check — 200 when the server is up (pings Postgres when configured, 503 if unreachable); used by Railway's deploy healthcheck and the smoke test |

### Market analytics

`POST /api/track-search` is fired from the TCO tools whenever a visitor selects a real make/model. Rows are stored in the `vehicle_searches` table, keyed only by the browser session UUID (no email/IP), tagged with the resolved US state when available, and validated against `src/data/vehicles.json` (loaded once at server boot). Public rankings count **distinct sessions** (not raw hits) over a rolling 90-day window so a single visitor can't skew results. The `/api/insights/market` export returns the full per-state breakdown for licensing and is gated behind the `INSIGHTS_API_KEY` header.

`POST /api/track-calculation` is fired (via `src/utils/calculationTracking.js`) when the `calculator_completed` GA4 event fires in the TCO tools, and again (debounced ~2s) whenever the visitor personalizes values afterward — the post-results personalize panel is where the valuable numbers get entered. The `calculation_snapshots` table keeps **one row per session+vehicle** (unique on `session_id + make + model + year`, upserted via `ON CONFLICT`): make/model/year/segment plus the numbers the user actually entered — asking price, odometer mileage, financing terms (term/APR/down payment), and listing type (dealer vs. private party). `updated_at` marks how fresh the row is (later passes refresh it in place; `COALESCE` keeps previously captured values when a later pass sends null), and the 365-day retention sweep keys on `updated_at` so recently refreshed rows survive. Values left at their pre-filled defaults are sent as `null` so model estimates never pollute the dataset. Same hygiene as `vehicle_searches`: session UUID only, make/model validated against the vehicle database, out-of-range numbers nulled server-side, and location stored coarse — 2-letter state plus the first 3 zip digits (a full 5-digit zip is never persisted). Silent collection only for now — not yet surfaced in `/market` or `/api/insights/market`.

### Money Values results

`/money-values` saves each result twice: in `localStorage` (`cp_money_values`, so a returning visitor lands on their results) and, debounced ~1.2s after any change on the results screen, via `POST /api/money-values` (`src/utils/moneyValuesSync.js`); `src/utils/moneyValuesSaved.js` reads the local copy back (also used by the Lifestyle calculator). The `money_values_results` table keeps **one row per session** (a retake or re-tag overwrites it and keeps the same 12-char `result_id`, so a visitor's share link `/money-values?r=<result_id>` always shows their latest result). The server validates answers against `QUIZ_VERSION` + the question bank and recomputes scores/archetype itself. Profile data is coarse: state, age range, household type, child count, **area type** (`city` / `metro` / `rural`) and an **income band** (`INCOME_BANDS` in `src/utils/moneyValues.js`); raw income, debt and city never leave the browser, and later profile-less saves `COALESCE` over earlier values. Shared links render read-only without the budget. Same 365-day retention as the other analytics tables. Deep-dive answers are stored alongside (`deep_version`, `deep_answers`, plus re-scored `mindsets`, `mindset`, `spending_style`, `trigger_key`, `prefs`); answers from another `DEEP_VERSION` are dropped, never rejected, and the insights export adds a `deepDive` section of shares per belief/style/trigger/preference. **Bump `QUIZ_VERSION` (or `DEEP_VERSION` for the deep dive) whenever questions are added, removed or reordered** — answers are stored by position, so old saves are then rejected (410 on share links) rather than mis-scored.

### Environment variables

Required in production:
- `DATABASE_URL` — PostgreSQL connection string (`DATABASE_PRIVATE_URL` is preferred when set — Railway private networking)
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe credentials
- `STRIPE_PRICE_ID` / `STRIPE_ONE_TIME_PRICE_ID` — price IDs for the subscription / one-time pass
- `APP_URL` — Production URL (default: `https://cashpedal.io`)
- `PORT` — Injected by Railway automatically
- `IP_HMAC_SECRET` — HMAC key for anonymized device tracking; without it device limits are not enforced (server warns at boot)

Optional (each feature degrades to a logged no-op or static fallback without its key):
- `INSIGHTS_API_KEY` — unlocks the `/api/insights/market` and `/api/insights/money-values` exports
- `PROMO_CODES` — comma-separated promo codes granting unlimited, permanent Pro access (exact match)
- `BETA_PROMO_CODE` — overrides the capped beta promo code (default `BETAPEDAL50`, case-insensitive). Server-enforced via the `promo_redemptions` table: max 50 distinct browsers ever, each grant expiring 30 days after redemption
- `PRO_USER_EMAILS` — comma-separated emails that bypass all subscription and device checks
- `EIA_API_KEY` — live state-level fuel prices via `GET /api/fuel-prices` (falls back to static table)
- `OPENEI_API_KEY` — OpenEI Utility Rate Database key; zip-level residential electricity rates (falls back to static state-level table)
- `MARKETCHECK_API_KEY` / `AUTO_DEV_API_KEY` — primary/fallback providers for `POST /api/market-value` (free tiers: 500 and 1,000 calls/mo). Without either key the calculator falls back to the regionally-adjusted depreciation model
- `MARKETCHECK_MONTHLY_LIMIT` / `AUTO_DEV_MONTHLY_LIMIT` — monthly call budgets (defaults 480 / 960 — slightly under the published free-tier caps for headroom). Counters live in the `api_quota` Postgres table, keyed by provider+month, so they survive restarts; a spent provider is skipped in favor of the next fallback
- `RESEND_API_KEY` / `EMAIL_FROM` — transactional email (default from: `Cash Pedal <hello@cashpedal.io>`; the domain must be verified in Resend)
- `HUBSPOT_ACCESS_TOKEN` — HubSpot private-app token for CRM sync (needs `crm.objects.contacts` and `crm.objects.deals` read/write scopes)
- `VITE_META_TEST_EVENT_CODE` — (client build) appends a Meta Pixel test event code to every `fbq` payload for QA; leave unset in production

### Transactional email automations

Two thank-you emails are sent via the Resend HTTPS API (no SDK dependency):

1. **Welcome** — fired when a visitor first shares their email, from either funnel (`/api/user-data` tips opt-in or `/api/claim-bonus` credit unlock). Sent at most once per email address, ever.
2. **Purchase confirmation** — fired on `checkout.session.completed` (webhook) and from `/api/verify-session` as a fallback, for both subscriptions and one-time passes. Deduplicated per Stripe checkout session.

### HubSpot CRM sync

Leads and purchases are mirrored into HubSpot's free CRM via its HTTPS API (no SDK dependency):

1. **Lead capture** — both email funnels upsert a contact (keyed by email) with name and `lifecyclestage: lead`. Backwards lifecycle moves are retried without the stage so returning customers don't break the sync.
2. **Purchase** — the contact is upgraded to `lifecyclestage: customer` and a closed-won deal (default pipeline, real Stripe amount) is created and associated with the contact. Deduplicated per Stripe checkout session.

Idempotency for both automations is enforced by the `automation_log` table (`UNIQUE (email, event_type, reference)`): a row is claimed before the side effect runs and released if the provider call fails, so a later trigger can retry.

---

## Deployment

Railway picks up `railway.toml` automatically: nixpacks build (`npm install --include=dev && npm run build`), `npm run start`, `healthcheckPath = "/api/health"`. The Express server binds to `$PORT`, serves the compiled React app from `/dist`, and routes `/api/*` to backend handlers. `cashpedal.io` and `www.cashpedal.io` are allowed hosts (configured in `vite.config.js`).

To deploy: push to the connected GitHub branch. Railway auto-rebuilds on every push.

### CI / deploy feedback loop

Layers that keep bad code off the live site (workflows in `.github/workflows/`):

1. **Build gate** — `ci.yml` runs `npm ci && npm run build` plus `node scripts/verify-tco.mjs` on every push to every branch. Railway's **"Wait for CI"** setting (enabled in the Railway dashboard, not in this repo) holds the deploy until these checks pass, so a commit that doesn't build never reaches production.
2. **Vehicle data validation** — `vehicle-data-validation.yml` runs `scripts/validate_vehicle_data.py` on any PR touching `vehicles.json`, the validator, or the anomaly baseline. `vehicle-data-staleness.yml` runs monthly and flags models missing the latest model year.
3. **Deploy health check** — Railway only routes traffic to a new deploy after `/api/health` returns 200 (it pings Postgres); otherwise the previous deploy keeps serving.
4. **Hourly smoke test** — `smoke-test.yml` runs `scripts/smoke-test.mjs` against `https://cashpedal.io`: every route must render real content in headless Chromium (no blank screen, no 404 fallthrough, no uncaught JS errors) and the public API endpoints must return valid JSON. On failure it opens/updates a GitHub issue labeled `smoke-test`; on recovery it closes the issue.

---

## Styling Conventions

- Tailwind utility classes for layout and spacing
- CSS custom properties (variables) for the design token system:
  - `--bg`, `--surface`, `--surface-hover` — background layers
  - `--border` — border color
  - `--accent` — lime green (`rgb(200,255,0)`) highlight color
  - `--text-muted` — secondary text
- Global utility classes: `btn-primary`, `card`, `font-display`
- Animation classes: `anim-0` through `anim-5` for staggered fade-ins

---

## Legacy Python Files

The root directory still contains the original Streamlit implementation (`.py` files, `pages/`, `requirements.txt`, `Procfile`). These are **not active** — kept for reference only. Do not modify them expecting any effect on the live site. The active codebase lives entirely in `src/` and `server.js`. (Exception: `scripts/validate_vehicle_data.py` is a live CI tool.)

---

## AI search / SEO

`ai-search.js` (imported by `server.js`) makes the site readable by AI crawlers that don't run JavaScript. The SPA catch-all injects each route's `<title>`, description, canonical, Open Graph and JSON-LD (between the `<!-- seo:start -->`/`<!-- seo:end -->` markers in `index.html`) and a pre-rendered summary (`[data-prerender]`) inside `#root`, which React replaces on mount. Unknown paths return HTTP 404. `/affordability?salary=N` and `/salary?price=N` pre-render the actual answer. Page copy, FAQs and sitemap priorities live in `src/data/seo.js` (`indexable: false` keeps a route out of the sitemap/IndexNow and serves it with `noindex`) (also used client-side by `RouteMeta.jsx`) — **add new routes there**. The calculator API reuses `src/utils/affordability.js`, so that module (and anything it imports) must stay Node-importable (`.js` extensions, `with { type: 'json' }`).

### Affordability guides

Guide salary levels live in `src/data/guideLevels.js` (dependency-free, re-exported by `guides.js`) so pages can link to the nearest guide without importing the vehicle database.


`src/data/guides.js` generates 35 answer pages from the live cost model: `/guides/how-much-car-can-i-afford-<salary>-salary` (for each of `SALARY_LEVELS`) and `/guides/salary-needed-for-<price>-car` (for each of `PRICE_LEVELS`). Each page carries the 10/15/20% budgets, loan-term and down-payment trade-offs, the best and worst 5 states and current-model-year cars, plus FAQ JSON-LD. `guideSections()` is the single description of a page that both `src/pages/Guide.jsx` and the server pre-render consume, so the two can't drift. To add a salary or price level, add it to the array — the route, sitemap and llms.txt pick it up automatically. Unknown slugs 404.

### Cost-of-living pages

`src/data/costOfLiving.js` generates 433 pages from the Lifestyle calculator's data and engine: `/cost-of-living` (all cities ranked), `/cost-of-living/<state-name>` and `/cost-of-living/<state-name>/<city-name>` (slugs from `slugify()`; unknown slugs 404). Each prices three households (single, couple, family of four — `HOUSEHOLDS`) and reports the **comfortable** salary — the lowest income at which the engine's Foundation pillar (`housing.pillarHousing`) covers the area's median contract rent for the bedrooms needed, with default priorities — plus the bare minimum under the 30%-of-gross rent rule, rents by bedroom, BEA price levels, home ownership cost, child care, a sample budget, the car that budget affords (linking the car guides) and a purchasing-power comparison from large reference cities (`salaryEquivalent()`: same after-tax money once the median rent for the same home size is paid, remainder deflated by goods/services RPPs). City fields missing from `lifestyleCities.json` (cities outside a BEA metro have no `rpp`/`childcare`) fall back to the state, as `locationFor()` does. Pages carry Article, BreadcrumbList, FAQPage and Dataset JSON-LD. `GET /api/cost-of-living?state=&city=` and `GET /api/salary-equivalent?income=&from_state=&from_city=&to_state=&to_city=&household=` expose the same figures to agents (in `ai-search.js` and `/openapi.json`). The Lifestyle calculator accepts `?city=<lifestyleCities id>` alongside `?state=` and `?income=`, which the pages use to deep-link.

### Salary pages

`src/data/incomePages.js` generates `/income` and `/income/<amount>-a-year` for each of `INCOME_LEVELS` (unknown amounts 404). Each page answers the cluster of salary searches — "$X a year after taxes", "…is how much an hour", "how much rent / house / car can I afford on $X", "is $X a good salary" — from existing models only: `takeHome()` for every state (single filer), rent at 30% of gross, the most home whose full cost of owning (`ownCostMonthly`, median state property tax) fits 28% of gross (`maxHomePrice`), the car guides' `solveAffordablePrice` (car figures under `MIN_CAR` read "an inexpensive used car"), the number of cities where the salary meets the cost-of-living pages' comfortable salary (`comfortableSalaries()` in `costOfLiving.js`), and states ranked by take-home deflated by BEA price level. Pages and the cost-of-living pages share `src/components/AnswerPage.jsx` and the server's `colMeta`/`colHtml` rendering (the `dataset` field, which adds Dataset JSON-LD, is cost-of-living only). City and state cost-of-living pages also carry a 7-year rent-vs-buy comparison (`rentVsBuy`, median home vs a comparable 3-bedroom).

### Trust signals (E-E-A-T)

`src/data/methodology.js` holds the methodology page sections, the founder record (`AUTHOR`) and `CONTENT_UPDATED` (bump it when page figures or copy are materially revised). `TrustLine` ("Updated … · Built by … · How we calculate") appears on the answer pages, guides and calculator landings; blog posts link the methodology. JSON-LD carries the founder as a `Person` linked from the `Organization` (`founder`, plus `publishingPrinciples` / `correctionsPolicy` pointing into `/methodology`), `dateModified` on articles (from `page_versions` when available), and an `AboutPage` for `/methodology`. Blog posts bylined to the founder name point at the founder `Person`; others at the `Organization`. Add an entry to the methodology corrections list whenever a published figure is corrected.

### Sitemap lastmod and IndexNow

On boot (`refreshPageVersions()` in `ai-search.js`), every public page's rendered content is fingerprinted and compared with the `page_versions` table. A new or changed fingerprint stamps a fresh `changed_at` — served as the sitemap's `<lastmod>`, which Bing relies on to schedule recrawls — and queues the URL for IndexNow (Bing, Yandex, Seznam, Naver). In production only queued (changed) URLs are submitted; a failed submission leaves them queued for the next boot. Without a database, `<lastmod>` falls back to blog publish dates. The ownership key is served at `/<INDEXNOW_KEY>.txt` (default key in `ai-search.js`, overridable via `INDEXNOW_KEY`).

Bing Webmaster's SEO reports flag titles over 70 characters and meta descriptions outside 25–160 characters — keep new page copy in `seo.js`, `guides.js` and blog posts (`description` field) within those limits. The 1200×630 `public/og-image.png` (og:image / twitter:image) and 512×512 `public/logo.png` (JSON-LD Organization logo) are rendered by `scripts/generate-brand-images.mjs`; bump the `?v=` on the og:image URLs in `index.html` when regenerating, since PNGs are served with a 1-year immutable cache.

## Key Notes for Development

- Most calculation logic lives **client-side**; the shared cost model is `src/utils/vehicleCosts.js`. The depreciation estimator (`estimateCurrentValue`) is regionally aware: pass the resolved 2-letter state as the sixth argument to apply the state demand premium plus segment×region adjustments (truck country, sun/snow belt, EV-friendly states, salt-belt corrosion age discount). With no state it reproduces the national model exactly. For **entitled users**, when a zip is resolved and a provider key is configured, the TCO calculator overlays live local listing medians from `POST /api/market-value` (clamped to ±35% of the model's dealer estimate); free users and exhausted-quota months transparently fall back to the model.
- `solveAffordablePrice` (salary → max price) bisects on the all-in monthly cost, which must stay non-decreasing in price; basic-mode running costs in `estimateBasicMonthlyCosts` are interpolated between tier anchor prices (`TIER_ANCHORS`) rather than stepping at tier boundaries, so a higher salary never yields a lower price.
- Changes to maintenance/cost logic in `vehicleCosts.js` must keep `node scripts/verify-tco.mjs` passing (runs in CI on every push).
- **Any change to `vehicles.json` must pass `python3 scripts/validate_vehicle_data.py`** (runs in CI). Verified-legitimate pricing anomalies are accepted via `--write-baseline`. Data changes go through a one-shot patch script in `scripts/patches/` that cites a source for every figure; EPA fuel economy is filled with `scripts/fetch_epa_mpg.py`. See `docs/VEHICLE_DATA_MAINTENANCE.md` for the full update process and data source options.
- A catalog model may carry `"fuel_type": "hydrogen"` (Toyota Mirai). `computeAnnualFuel` then prices fuel per kg of hydrogen (`HYDROGEN_PRICE_PER_KG`) instead of per kWh, and callers must pass the fuel type rather than an electricity rate.
- Blog posts are plain objects in `src/data/posts.js` (newest first) — follow the how-to comment at the top of that file; no CMS, no server restart needed. An optional `faq: [[q, a], …]` renders under the post and is published as FAQPage JSON-LD; keep `description` within 25–160 characters. Data-driven articles quote figures from the site's own models, so regenerate their numbers if a model changes materially.
- State income tax brackets pass through `normalizeBrackets()` (sorted by floor, one entry per floor): the Tax Foundation source lists some 0% bands out of order or as stray `$0` rows, which once zeroed the tax for IA/KY/LA/OH.
- Client analytics go through `src/utils/analytics.js` (GA4 + Meta Pixel wrappers that no-op when the scripts haven't loaded); server-side first-party usage tracking goes through `POST /api/track-usage` with allowlisted feature names.
- Use `safeGet`/`safeSet` from `src/utils/safeStorage.js` instead of raw `localStorage` — some in-app browsers block storage entirely.
- The server creates/migrates its own Postgres tables at boot; there are no migration files. Add new tables/columns as idempotent `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` statements in `server.js`.
