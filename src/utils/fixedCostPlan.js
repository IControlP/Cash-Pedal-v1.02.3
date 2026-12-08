// "Lock in your fixed costs": turns a values budget's Foundation pillar into
// concrete targets — rent, car, utilities, groceries, health, child care — and
// pre-filtered searches on public listing and comparison sites. Pure functions
// (no browser APIs) so scripts/verify-money-values.mjs can check them.
//
// Listing URLs are built from each site's public search-page format. Sites
// change these over time; if one breaks, fix its builder in LISTING_SITES only.

const usd = n => '$' + Math.round(n).toLocaleString('en-US')
const ceilTo = (n, step) => Math.ceil(n / step) * step
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// Where to search. city: a city name ("Austin") or ''; state: 2-letter code;
// zip: 5 digits or ''. The zip never leaves the browser except inside these
// outbound links the visitor clicks.
export function listingArea({ city = '', state = '', zip = '' } = {}) {
  const c = String(city).replace(/,.*$/, '').trim()
  const st = String(state).trim().toUpperCase()
  const z = /^\d{5}$/.test(String(zip).trim()) ? String(zip).trim() : ''
  return {
    city: c, state: st, zip: z,
    citySlug: c && st ? `${slugify(c)}-${st.toLowerCase()}` : '',
    label: c && st ? `${c}, ${st}` : z || st,
  }
}

// One builder per site. Each returns a URL, or null when the area isn't
// specific enough for that site.
export const LISTING_SITES = {
  // Rentals
  zillowRent: { name: 'Zillow', build: (a) =>
    a.zip ? `https://www.zillow.com/homes/for_rent/${a.zip}_rb/`
      : a.citySlug ? `https://www.zillow.com/${a.citySlug}/rentals/`
        : a.state ? `https://www.zillow.com/${a.state.toLowerCase()}/rentals/` : null },
  apartments: { name: 'Apartments.com', build: (a, { beds }) => {
    const where = a.citySlug || a.state.toLowerCase()
    if (!where) return null
    return `https://www.apartments.com/${where}/${beds > 0 ? `${beds}-bedrooms/` : ''}`
  } },
  zumper: { name: 'Zumper', build: (a, { maxRent }) =>
    a.citySlug ? `https://www.zumper.com/apartments-for-rent/${a.citySlug}/under-${ceilTo(maxRent, 500)}` : null },
  // Homes for sale
  zillowBuy: { name: 'Zillow', build: (a) =>
    a.zip ? `https://www.zillow.com/homes/${a.zip}_rb/`
      : a.citySlug ? `https://www.zillow.com/${a.citySlug}/`
        : a.state ? `https://www.zillow.com/${a.state.toLowerCase()}/` : null },
  homes: { name: 'Homes.com', build: (a, { maxPrice }) =>
    a.citySlug ? `https://www.homes.com/${a.citySlug}/under-${ceilTo(maxPrice / 1000, 25)}k/` : null },
  // Cars
  carsCom: { name: 'Cars.com', build: (a, { maxPrice, stock }) => {
    const q = new URLSearchParams({ stock_type: stock, list_price_max: String(ceilTo(maxPrice, 500)) })
    if (a.zip) { q.set('zip', a.zip); q.set('maximum_distance', '50') }
    return `https://www.cars.com/shopping/results/?${q}`
  } },
}

function siteLink(key, area, opts, label) {
  const url = LISTING_SITES[key].build(area, opts)
  return url ? { site: key, label: label ?? LISTING_SITES[key].name, url } : null
}

// Official state shopping sites for retail electricity choice.
const POWER_CHOICE = {
  TX: { name: 'Power to Choose (PUC of Texas)', url: 'https://www.powertochoose.org/' },
  PA: { name: 'PAPowerSwitch (PA PUC)', url: 'https://www.papowerswitch.com/' },
  OH: { name: 'Energy Choice Ohio (PUCO)', url: 'https://energychoice.ohio.gov/' },
  IL: { name: 'Plug In Illinois (ICC)', url: 'https://www.pluginillinois.org/' },
}

const HOUSING_TIPS = {
  location: 'You picked location over space. Search smaller units (a studio or junior one-bedroom) in the walkable areas you want rather than stretching the budget.',
  space: 'You picked space over location. Widen the map 20–30 minutes out; that is usually where the same rent buys an extra room.',
  amenities: 'Amenities you would use (gym, in-unit laundry) can replace a membership or laundromat trips. Count those savings when you compare buildings.',
  value: 'You would bank the difference. Aim below the target and send what you save straight to your Cushion.',
  balanced: 'Compare two or three neighborhood types at the same rent before you commit; the trade-offs are bigger than they look.',
}
const GROCERY_TIPS = {
  basic: 'Store brands and sales already keep this low. A weekly meal plan protects it.',
  mixed: 'Buy staples in store brands and save the nice-ingredient money for the meals you love.',
  premium: 'Quality food is worth it to you. Keep it, and fund it by cutting takeout rather than the groceries.',
  outside: 'You mostly eat out. Cooking even two more meals a week at home moves money from here and dining into what you love.',
}
const CAR_STOCK = { new: 'new', newer: 'used', used: 'used', cheapest: 'used' }

// budget: valuesBudget() result. prefs: deep-dive prefs or null.
// area: listingArea(). placeLabel: human-readable location for data notes.
// salary: gross household income (for the internal affordability link).
export function fixedCostPlan({ budget, prefs = null, area, placeLabel, salary = 0 }) {
  const r = budget.lifestyle
  const f = r.foundation
  const items = []

  // ── Housing ──
  const best = r.neighborhoods.find(n => n.best)
  const beds = r.housing.bedrooms
  const rent = f.housing
  const bedLabel = beds === 0 ? 'studio' : `${beds}-bedroom`
  const housingLinks = [
    siteLink('zillowRent', area, {}),
    siteLink('apartments', area, { beds }),
    siteLink('zumper', area, { maxRent: rent }, `Zumper · under ${usd(ceilTo(rent, 500))}`),
  ].filter(Boolean)
  const wantsToBuy = prefs?.own || ['buy-now', 'buy-soon'].includes(r.housing.verdict)
  const buyLinks = wantsToBuy && r.housing.maxPrice > 0 ? [
    siteLink('zillowBuy', area, {}, 'Zillow · homes for sale'),
    siteLink('homes', area, { maxPrice: r.housing.maxPrice }, `Homes.com · under ${usd(ceilTo(r.housing.maxPrice / 1000, 25) * 1000)}`),
  ].filter(Boolean) : []
  items.push({
    key: 'housing', emoji: '🏠', title: 'Housing',
    amount: rent,
    headline: `${usd(rent)}/mo for a ${bedLabel}${best ? ` (${best.label.toLowerCase()})` : ''}`,
    detail: `Comfortable target. Stretching to ${usd(r.housing.rentCap)}/mo is possible, but it comes out of your rich-life and savings money.`
      + (wantsToBuy && r.housing.maxPrice > 0 ? ` Buying: homes up to about ${usd(r.housing.maxPrice)}.` : ''),
    source: `Median rents for ${placeLabel} (Census ACS 2020–2024), by neighborhood type and bedrooms.`,
    tip: HOUSING_TIPS[prefs?.housing ?? 'balanced'],
    links: [...housingLinks, ...buyLinks],
  })

  // ── Car & transport ──
  const carAge = prefs?.carAge ?? null
  if (carAge === 'none') {
    items.push({
      key: 'transport', emoji: '🚲', title: 'Getting around',
      amount: f.transport,
      headline: `${usd(f.transport)}/mo for transit, bikes, rides and the occasional rental`,
      detail: 'No car payment, insurance or parking. That is often the single biggest fixed cost you can drop.',
      source: 'Transport share of take-home pay set by your car priority.',
      tip: 'Check that a monthly transit pass plus rides costs less than this before you skip the car entirely.',
      links: [],
    })
  } else {
    const maxPrice = budget.car.maxPrice
    const stock = CAR_STOCK[carAge] ?? 'used'
    const scarceNew = carAge === 'new' && maxPrice > 0 && maxPrice < 26000
    items.push({
      key: 'car', emoji: '🚗', title: 'Car',
      amount: f.transport,
      headline: maxPrice > 0 ? `Cars up to ${usd(maxPrice)}` : 'Car-light',
      detail: `${usd(budget.car.monthlyBudget)}/mo covers the payment, fuel, insurance and upkeep (${budget.car.tier} tier).`
        + (scarceNew ? ' New cars at this price are scarce. A one- to three-year-old car gets you more for the same money.' : ''),
      source: `Fuel, insurance and registration estimates for ${area.state || 'your state'} drivers; 60-month loan, 20% down.`,
      tip: carAge === 'cheapest'
        ? 'Cheapest-that-runs works best with a pre-purchase inspection. Budget about $150 for one.'
        : 'Check the true cost of any car you shortlist; insurance and depreciation vary more than the sticker price.',
      links: maxPrice > 0 ? [
        { site: 'cashpedal', label: 'Cars that fit your salary', url: `/affordability${salary > 0 ? `?salary=${salary}` : ''}`, internal: true },
        siteLink('carsCom', area, { maxPrice, stock }, `Cars.com · ${stock} under ${usd(ceilTo(maxPrice, 500))}`),
        { site: 'cashpedal', label: "A car's true cost", url: '/tco', internal: true },
      ].filter(Boolean) : [],
    })
  }

  // ── Utilities & internet ──
  const power = POWER_CHOICE[area.state]
  items.push({
    key: 'utilities', emoji: '💡', title: 'Utilities & internet',
    amount: f.utilities,
    headline: `${usd(f.utilities)}/mo for power, water, gas and internet`,
    detail: 'Sized to your bedrooms and local utility prices.',
    source: `BEA Regional Price Parities for utilities in ${placeLabel}.`,
    tip: power
      ? 'Your state lets you choose your electricity supplier. Compare fixed-rate plans on the official state site, and read the fine print on teaser rates.'
      : 'Internet is the line you can shop most. Check every provider at your address before you sign a lease.',
    links: [
      { site: 'fcc', label: 'Internet providers at your address (FCC)', url: 'https://broadbandmap.fcc.gov/home' },
      power && { site: 'power', label: power.name, url: power.url },
    ].filter(Boolean),
  })

  // ── Groceries ──
  items.push({
    key: 'groceries', emoji: '🛒', title: 'Groceries',
    amount: f.groceries,
    headline: `${usd(f.groceries)}/mo · about ${usd(f.groceries / 4.33)} a week`,
    detail: 'Food at home for your household. Restaurants come out of your rich-life money.',
    source: `National food-at-home estimate, adjusted by BEA goods price parities for ${placeLabel}.`,
    tip: GROCERY_TIPS[prefs?.groceries ?? 'mixed'],
    links: [],
  })

  // ── Health ──
  items.push({
    key: 'health', emoji: '🩺', title: 'Health insurance & care',
    amount: f.health,
    headline: `${usd(f.health)}/mo for premiums and out-of-pocket costs`,
    detail: 'A national estimate per person. Employer coverage usually costs less.',
    source: 'National average per adult and child.',
    tip: "No coverage through work? Marketplace plans may come with subsidies based on income.",
    links: [{ site: 'healthcare', label: 'Compare plans (HealthCare.gov)', url: 'https://www.healthcare.gov/see-plans/' }],
  })

  // ── Child care ──
  if (f.childcare > 0) {
    items.push({
      key: 'childcare', emoji: '🧸', title: 'Child care',
      amount: f.childcare,
      headline: `${usd(f.childcare)}/mo`,
      detail: 'Full-time care for children under 6, after-school care for older kids.',
      source: `MIT Living Wage child-care costs for ${placeLabel}.`,
      tip: "Ask about your employer's dependent-care FSA. It lets you pay for care with pre-tax dollars.",
      links: [{ site: 'childcare', label: 'Find licensed care in your state (Childcare.gov)', url: 'https://childcare.gov/' }],
    })
  }

  // ── Debt ──
  if (f.debt > 0) {
    items.push({
      key: 'debt', emoji: '⛓️', title: 'Debt payments',
      amount: f.debt,
      headline: `${usd(f.debt)}/mo`,
      detail: 'The one fixed cost that ends. Every payoff moves money to what you love and to savings.',
      source: 'The amount you entered.',
      tip: 'Pay minimums everywhere and put any extra toward the highest interest rate first.',
      links: [],
    })
  }

  return items
}
