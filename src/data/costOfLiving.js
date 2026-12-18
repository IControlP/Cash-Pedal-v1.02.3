// ── Cost-of-living answer pages ─────────────────────────────────────────────
//
// Programmatic pages for the questions people ask search engines and AI
// assistants about where they live or want to move:
//
//   /cost-of-living                      — 381 cities ranked
//   /cost-of-living/texas                — a state, with its cities ranked
//   /cost-of-living/texas/austin         — one city
//
// "Salary needed to live comfortably in Austin", "how much is rent in Denver",
// "is Austin more expensive than the Texas average". Every figure comes from
// the Lifestyle calculator's own data and engine (src/utils/lifestyle.js:
// Census ACS 2020–2024 rents and home values, BEA 2024 regional price parities,
// Tax Foundation 2026 state income tax, MIT Living Wage child care), so a page
// always agrees with the calculator it links to.
//
// Pure module (no browser APIs) — rendered by src/pages/CostOfLiving.jsx and
// by the server pre-renderer in ai-search.js. Section shape matches
// guideSections(): { heading, paragraphs?, table?, links?, note? }.

import CITY_DATA from './lifestyleCities.json' with { type: 'json' }
import { STATE_LIST } from './lifestyleSurvey.js'
import { nearestSalaryLevel, salaryGuidePath } from './guideLevels.js'
import {
  STATES, computeLifestyle, costCenters, ownCostMonthly, GROSS_TO_CONTRACT, MORTGAGE, takeHome, rentVsBuy,
} from '../utils/lifestyle.js'

export const COL_ROOT = '/cost-of-living'
const BASE_YEAR = 2026 // tax year of the federal/state brackets the engine uses

const money = n => '$' + Math.round(n).toLocaleString('en-US')
const pctVsUS = idx => {
  const d = Math.round((idx - 100) * 10) / 10
  return d === 0 ? 'in line with the US average' : `${Math.abs(d)}% ${d > 0 ? 'above' : 'below'} the US average`
}
export const slugify = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const STATE_NAME = Object.fromEntries(STATE_LIST)
const STATE_BY_SLUG = Object.fromEntries(STATE_LIST.map(([code, name]) => [slugify(name), code]))
export const statePath = code => `${COL_ROOT}/${slugify(STATE_NAME[code])}`
export const cityPath = c => `${statePath(c.state)}/${slugify(c.name)}`

const CITIES = CITY_DATA.cities
const CITIES_BY_STATE = {}
for (const c of CITIES) (CITIES_BY_STATE[c.state] ??= []).push(c)
for (const list of Object.values(CITIES_BY_STATE)) list.sort((a, b) => b.pop - a.pop)

// ── The households every page prices ───────────────────────────────────────
// Two-earner households split income evenly (FICA is per earner).
export const HOUSEHOLDS = [
  { key: 'single', label: 'Single adult', short: 'a single adult', earners: 1,
    profile: { age: '25-34', married: false, children: 0 } },
  { key: 'couple', label: 'Couple, no kids', short: 'a couple', earners: 2,
    profile: { age: '25-34', married: true, children: 0 } },
  { key: 'family', label: 'Family of four', short: 'a family of four', earners: 2,
    profile: { age: '35-44', married: true, children: 2, childrenUnder6: 1 } },
]

const profileFor = (h, state, city, income) => ({
  ...h.profile, state, city, roommates: 0, debtMonthly: 0, savedForHome: 0,
  incomes: h.earners === 2 ? [income / 2, income / 2] : [income],
})

// "Comfortable": with a 50/30/20-style split (default priorities), the
// Foundation pillar alone covers the area's median rent for the bedrooms the
// household needs, plus groceries, utilities, health, transport and child care
// — leaving the Lifestyle (~30%) and Cushion (~20%) pillars untouched.
function comfortableIncome(h, state, city) {
  const ok = income => {
    const r = computeLifestyle(profileFor(h, state, city, income))
    const rent = (city?.rent ?? STATES[state].rent)[r.housing.bedrooms] * GROSS_TO_CONTRACT
    return r.housing.pillarHousing >= rent
  }
  let lo = 10000
  let hi = 2_000_000
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (ok(mid)) hi = mid
    else lo = mid
  }
  return Math.ceil(hi / 500) * 500
}

// HUD's affordability line: housing (rent + utilities) at 30% of gross income.
const minimumIncome = grossRent => Math.ceil(grossRent * 12 / 0.30 / 500) * 500

function placeFigures(state, city) {
  // A city row may lack some fields (cities outside a BEA metro have no price
  // parities or MIT child-care figures); those fall back to the state, exactly
  // as the engine's locationFor() does.
  const row = city
    ? { ...STATES[state], ...Object.fromEntries(Object.entries(city).filter(([, v]) => v != null)) }
    : STATES[state]
  const households = HOUSEHOLDS.map(h => {
    const comfortable = comfortableIncome(h, state, city)
    const bedrooms = computeLifestyle(profileFor(h, state, city, comfortable)).housing.bedrooms
    return { ...h, comfortable, bedrooms, minimum: minimumIncome(row.rent[bedrooms]) }
  })
  const single = households[0]
  const budget = computeLifestyle(profileFor(single, state, city, single.comfortable))
  const own = ownCostMonthly(row.medianHome, row.propTaxPct).total
  return {
    state, city, row, households, budget,
    own: { monthly: own, income: Math.ceil(own * 12 / 0.28 / 500) * 500 },
  }
}

const figureCache = new Map()
function figures(state, city = null) {
  const key = city ? city.id : state
  if (!figureCache.has(key)) figureCache.set(key, placeFigures(state, city))
  return figureCache.get(key)
}

// ── Page builders ──────────────────────────────────────────────────────────

// First candidate that fits Bing's 70-character title limit (with the suffix).
function fitTitle(...candidates) {
  for (const t of candidates) if (`${t} | Cash Pedal`.length <= 70) return `${t} | Cash Pedal`
  return candidates.at(-1).slice(0, 70)
}
function fitDescription(...candidates) {
  return candidates.find(d => d.length <= 160) ?? candidates.at(-1).slice(0, 157) + '…'
}

const rentTable = row => ({
  head: ['Home size', 'Median rent / month'],
  rows: [['Studio', 0], ['1 bedroom', 1], ['2 bedrooms', 2], ['3 bedrooms', 3], ['4+ bedrooms', 4]]
    .map(([label, b]) => [label, money(row.rent[b])]),
})

const salaryTable = f => ({
  head: ['Household', 'Comfortable salary', 'Hourly', 'Bare minimum (30% rent rule)'],
  rows: f.households.map(h => [
    `${h.label} (${h.bedrooms === 0 ? 'studio' : `${h.bedrooms} BR`})`,
    money(h.comfortable), `${money(h.comfortable / 2080)}/hr`, money(h.minimum),
  ]),
})

function budgetSection(place, f) {
  const r = f.budget
  const centers = Object.fromEntries(costCenters(r).map(c => [c.key, c.amount]))
  const rows = [
    ['Take-home pay', money(r.tax.monthly)],
    [`Rent (${(r.neighborhoods.find(n => n.best)?.label ?? 'typical area').toLowerCase()})`, money(centers.housing)],
    ['Groceries', money(centers.groceries)],
    ['Car & transport', money(centers.transport)],
    ['Utilities', money(centers.utilities)],
    ['Health & insurance', money(centers.health)],
    ['Dining, travel & fun', money(centers.dining + centers.travel + centers.fun)],
    ['Savings & home fund', money(centers.homeFund + centers.retirement)],
  ]
  const s = f.households[0].comfortable
  const tax = r.tax
  return {
    heading: `A monthly budget on ${money(s)} in ${place}`,
    paragraphs: [
      `On ${money(s)} a year, ${BASE_YEAR} federal tax (${money(tax.federal)}), FICA (${money(tax.fica)})${tax.state ? ` and ${STATE_NAME[f.state]} state income tax (${money(tax.state)})` : ` and no state income tax`} leave about ${money(r.tax.monthly)} a month. A single adult renting alone might spend it like this:`,
    ],
    table: { head: ['Item', 'Per month'], rows },
    note: 'From the Cash Pedal lifestyle model with neutral priorities: Foundation (needs) ≈ 50%, Lifestyle ≈ 30%, Cushion (savings) ≈ 20% of take-home pay.',
  }
}

function homeSection(place, f) {
  const row = f.row
  // Rent vs buy: the median home against renting a comparable 3-bedroom.
  const rent3 = row.rent[3] * GROSS_TO_CONTRACT
  const rvb = rentVsBuy(row.medianHome, row.propTaxPct, rent3)
  const cheaper = rvb.buyNet <= rvb.rentTotal ? 'buying' : 'renting'
  const gap = Math.abs(rvb.rentTotal - rvb.buyNet)
  return {
    heading: `Buying a home in ${place}: rent or buy?`,
    paragraphs: [
      `The median owner-occupied home is worth about ${money(row.medianHome)}, with an effective property tax rate of ${row.propTaxPct}%. With ${MORTGAGE.downPct * 100}% down at ${MORTGAGE.ratePct}% for ${MORTGAGE.years} years, owning it costs about ${money(f.own.monthly)} a month including tax, insurance, PMI and upkeep — affordable on a household income of roughly ${money(f.own.income)} under the 28% rule.`,
      `Over ${rvb.years} years, owning that home costs about ${money(rvb.buyNet)} net (interest, taxes, insurance, upkeep, closing and selling costs and the return the down payment could have earned, minus 3% a year appreciation), versus ${money(rvb.rentTotal)} renting a comparable three-bedroom at ${money(rent3)} a month rising 3% a year. Here ${cheaper} comes out about ${money(gap)} ahead.`,
    ],
    table: {
      head: [`Over ${rvb.years} years`, 'Net cost'],
      rows: [['Buy the median home', money(rvb.buyNet)], ['Rent a 3-bedroom', money(rvb.rentTotal)]],
    },
  }
}

function carSection(f) {
  const s = f.households[0].comfortable
  const car = f.budget.car
  const level = nearestSalaryLevel(s)
  return {
    heading: 'What car fits that budget?',
    paragraphs: [
      car.maxPrice > 0
        ? `With about ${money(car.monthlyBudget)} a month for transport, a single adult on ${money(s)} can afford a car up to about ${money(car.maxPrice)} (${car.tier.toLowerCase()} tier, 20% down over 60 months, including gas, insurance and upkeep).`
        : `At ${money(s)}, the transport budget (${money(car.monthlyBudget)} a month) is tight for owning a car; transit or a very inexpensive used car fits best.`,
    ],
    links: [
      { href: `/affordability?salary=${s}`, label: `Cars you can afford on ${money(s)}` },
      ...(level ? [{ href: salaryGuidePath(level), label: `How much car can I afford on ${money(level)}?` }] : []),
    ],
  }
}

function childcareSection(place, row) {
  if (!row.childcare) return null
  return {
    heading: `Child care in ${place}`,
    paragraphs: [`Center-based child care runs about ${money(row.childcare[1])} a year for one child and ${money(row.childcare[2])} for two (MIT Living Wage estimates). It is often the largest cost for young families, which is why the family-of-four salary is so much higher.`],
  }
}

// "What is $75k in New York worth in Austin?" — the same buying power from a
// few large reference cities, plus the city's own statewide average.
const REFERENCE_CITIES = [['NY', 'New York'], ['CA', 'Los Angeles'], ['IL', 'Chicago'], ['TX', 'Houston'], ['AZ', 'Phoenix'], ['CO', 'Denver']]
const COMPARE_SALARY = 75000

function compareSection(c, place) {
  const here = { state: c.state, city: c }
  const refs = REFERENCE_CITIES
    .map(([st, name]) => CITIES_BY_STATE[st]?.find(x => x.name === name))
    .filter(x => x && x.id !== c.id)
    .slice(0, 5)
  const rows = [
    [`${STATE_NAME[c.state]} (statewide)`, money(salaryEquivalent(COMPARE_SALARY, { state: c.state, city: null }, here).income)],
    ...refs.map(r => [`${r.name}, ${r.state}`, money(salaryEquivalent(COMPARE_SALARY, { state: r.state, city: r }, here).income)]),
  ]
  return {
    heading: `What a ${money(COMPARE_SALARY)} salary elsewhere is worth in ${place}`,
    paragraphs: [`The salary in ${place} with the same buying power as ${money(COMPARE_SALARY)} somewhere else, for a single adult after taxes, the rent on a one-bedroom and local prices.`],
    table: { head: [`${money(COMPARE_SALARY)} in…`, `Equals in ${c.name}`], rows },
  }
}

const SOURCES = 'Sources: US Census Bureau ACS 2020–2024 5-year estimates (median gross rent by bedrooms, home values, property tax), BEA Regional Price Parities 2024, Tax Foundation 2026 state income tax, IRS 2026 federal brackets, MIT Living Wage child care. Estimates only, not financial advice.'

function cityPage(c) {
  const f = figures(c.state, c)
  const st = figures(c.state)
  const place = `${c.name}, ${c.state}`
  const [single, , family] = f.households
  const diff = single.comfortable - st.households[0].comfortable
  const others = CITIES_BY_STATE[c.state].filter(x => x.id !== c.id).slice(0, 8)
  const sections = [
    {
      heading: `Salary needed to live comfortably in ${place}`,
      table: salaryTable(f),
      note: '"Comfortable" means the median rent for the home size shown, plus groceries, utilities, health, a car and child care, fit in about half of take-home pay — leaving ~30% for lifestyle and ~20% for savings. The bare minimum keeps rent and utilities at 30% of gross income (HUD\'s affordability line).',
    },
    { heading: `Rent in ${place}`, table: rentTable(f.row), note: 'Median gross rent (rent plus utilities) on existing leases; new-lease asking rents usually run higher.' },
    {
      heading: `Cost of living in ${place} vs the US`,
      paragraphs: [
        `Overall prices ${c.metro ? `in the ${c.metro} metro` : `across ${STATE_NAME[c.state]} (no metro-level data for ${c.name})`} are ${pctVsUS(f.row.rpp.all)} (BEA regional price parity ${f.row.rpp.all}). Goods are ${pctVsUS(f.row.rpp.goods)}, utilities ${pctVsUS(f.row.rpp.utilities)} and services ${pctVsUS(f.row.rpp.other)}.`,
        `A single adult needs ${money(Math.abs(diff))} ${diff >= 0 ? 'more' : 'less'} a year to live comfortably here than at the ${STATE_NAME[c.state]} statewide average (${money(st.households[0].comfortable)}).`,
      ],
    },
    compareSection(c, place),
    budgetSection(place, f),
    homeSection(place, f),
    childcareSection(place, f.row),
    carSection(f),
    {
      heading: `Other cities in ${STATE_NAME[c.state]}`,
      links: [
        { href: statePath(c.state), label: `${STATE_NAME[c.state]} statewide` },
        ...others.map(o => ({ href: cityPath(o), label: `${o.name} — ${money(figures(o.state, o).households[0].comfortable)}` })),
      ],
    },
  ].filter(Boolean)

  return {
    kind: 'city',
    path: cityPath(c),
    stateCode: c.state,
    cityName: c.name,
    title: fitTitle(
      `Cost of Living in ${place}: Salary to Live Comfortably`,
      `${place} Cost of Living & Comfortable Salary`,
      `Cost of Living in ${place}`,
      `${place} Cost of Living`,
    ),
    description: fitDescription(
      `To live comfortably in ${place}, a single adult needs about ${money(single.comfortable)} a year and a family of four about ${money(family.comfortable)}. Rent, homes and a budget.`,
      `Living comfortably in ${place} takes about ${money(single.comfortable)} (single) or ${money(family.comfortable)} (family of 4). Rent and budget.`,
    ),
    h1: `Cost of living in ${place}: what salary do you need?`,
    answer: `To live comfortably in ${place}, a single adult needs a salary of about ${money(single.comfortable)} a year (${money(single.comfortable / 2080)}/hour) and a family of four about ${money(family.comfortable)} combined. The median one-bedroom rents for ${money(f.row.rent[1])} a month, and prices overall are ${pctVsUS(f.row.rpp.all)}.`,
    sections,
    faq: [
      [`How much do you need to make to live comfortably in ${place}?`,
        `About ${money(single.comfortable)} a year for a single adult renting a one-bedroom alone, ${money(f.households[1].comfortable)} for a couple and ${money(family.comfortable)} for a family of four, assuming roughly 50% of take-home pay goes to needs, 30% to lifestyle and 20% to savings.`],
      [`How much is rent in ${place}?`,
        `Median rent including utilities is about ${money(f.row.rent[1])} for a one-bedroom, ${money(f.row.rent[2])} for a two-bedroom and ${money(f.row.rent[3])} for a three-bedroom (Census ACS). New leases often cost more.`],
      [`Is ${c.name} expensive to live in?`,
        `Overall prices are ${pctVsUS(f.row.rpp.all)}, and the comfortable salary for a single adult is ${money(Math.abs(diff))} ${diff >= 0 ? 'above' : 'below'} the ${STATE_NAME[c.state]} average.`],
      (() => {
        const r = rentVsBuy(f.row.medianHome, f.row.propTaxPct, f.row.rent[3] * GROSS_TO_CONTRACT)
        return [`Is it better to rent or buy in ${place}?`,
          `Over ${r.years} years, buying the median ${money(f.row.medianHome)} home nets out to about ${money(r.buyNet)} versus ${money(r.rentTotal)} renting a comparable three-bedroom, so ${r.buyNet <= r.rentTotal ? 'buying' : 'renting'} comes out ahead if you stay that long.`]
      })(),
      [`What is the minimum salary to rent in ${place}?`,
        `To keep a one-bedroom's rent and utilities at 30% of gross income you'd need about ${money(single.minimum)} a year; that leaves little room for savings, so ${money(single.comfortable)} is the more comfortable target.`],
    ],
    calculatorUrl: `/lifestyle?state=${c.state}&city=${encodeURIComponent(c.id)}&income=${single.comfortable}`,
    sources: SOURCES,
    breadcrumbs: [['Cost of living', COL_ROOT], [STATE_NAME[c.state], statePath(c.state)], [c.name, cityPath(c)]],
    dataset: { place, spatial: place },
  }
}

function statePage(code) {
  const f = figures(code)
  const name = STATE_NAME[code]
  const [single, , family] = f.households
  const cities = (CITIES_BY_STATE[code] ?? []).map(c => ({ c, f: figures(code, c) }))
  const ranked = cities.slice().sort((a, b) => b.f.households[0].comfortable - a.f.households[0].comfortable)
  const sections = [
    {
      heading: `Salary needed to live comfortably in ${name}`,
      table: salaryTable(f),
      note: 'Statewide medians. "Comfortable" means median rent plus typical living costs fit in about half of take-home pay, leaving ~30% for lifestyle and ~20% for savings.',
    },
    ranked.length ? {
      heading: `Cities in ${name}, most to least expensive`,
      table: {
        head: ['City', 'Single adult', 'Family of four', '1-bedroom rent'],
        rows: ranked.map(({ c, f: cf }) => [c.name, money(cf.households[0].comfortable), money(cf.households[2].comfortable), money(cf.row.rent[1])]),
      },
      links: ranked.map(({ c }) => ({ href: cityPath(c), label: `Cost of living in ${c.name}` })),
    } : null,
    { heading: `Rent in ${name}`, table: rentTable(f.row), note: 'Statewide median gross rent (rent plus utilities), Census ACS.' },
    {
      heading: `Cost of living in ${name} vs the US`,
      paragraphs: [
        `Overall prices in ${name} are ${pctVsUS(f.row.rpp.all)} (BEA regional price parity ${f.row.rpp.all}); housing is ${pctVsUS(f.row.rpp.housing)}.`,
        STATES[code].stateTax
          ? `${name} taxes wages: on ${money(single.comfortable)} the state income tax is about ${money(f.budget.tax.state)} a year.`
          : `${name} has no state income tax on wages, which stretches every paycheck further.`,
      ],
    },
    budgetSection(name, f),
    homeSection(name, f),
    childcareSection(name, f.row),
    carSection(f),
    { heading: 'Other states', links: [{ href: COL_ROOT, label: 'All states and cities ranked' }] },
  ].filter(Boolean)

  return {
    kind: 'state',
    path: statePath(code),
    stateCode: code,
    title: fitTitle(
      `Cost of Living in ${name}: Salary to Live Comfortably`,
      `${name} Cost of Living & Comfortable Salary`,
      `Cost of Living in ${name}`,
    ),
    description: fitDescription(
      `To live comfortably in ${name}, a single adult needs about ${money(single.comfortable)} a year and a family of four about ${money(family.comfortable)}. Rent, cities ranked, budget.`,
      `Living comfortably in ${name} takes about ${money(single.comfortable)} (single) or ${money(family.comfortable)} (family of 4).`,
    ),
    h1: `Cost of living in ${name}: what salary do you need?`,
    answer: `To live comfortably in ${name}, a single adult needs about ${money(single.comfortable)} a year (${money(single.comfortable / 2080)}/hour) and a family of four about ${money(family.comfortable)}, based on statewide median rents. ${ranked.length ? `${ranked[0].c.name} is the most expensive listed city (${money(ranked[0].f.households[0].comfortable)}) and ${ranked.at(-1).c.name} the least (${money(ranked.at(-1).f.households[0].comfortable)}).` : ''}`.trim(),
    sections,
    faq: [
      [`How much do you need to make to live comfortably in ${name}?`,
        `About ${money(single.comfortable)} for a single adult, ${money(f.households[1].comfortable)} for a couple and ${money(family.comfortable)} for a family of four at statewide median rents.`],
      [`How much is rent in ${name}?`,
        `The statewide median rent including utilities is about ${money(f.row.rent[1])} for a one-bedroom and ${money(f.row.rent[2])} for a two-bedroom (Census ACS).`],
      ...(ranked.length > 1 ? [[`What is the most affordable city in ${name}?`,
        `Of the cities we cover, ${ranked.at(-1).c.name} needs the lowest salary to live comfortably (${money(ranked.at(-1).f.households[0].comfortable)} for a single adult), and ${ranked[0].c.name} the highest (${money(ranked[0].f.households[0].comfortable)}).`]] : []),
    ],
    calculatorUrl: `/lifestyle?state=${code}&income=${single.comfortable}`,
    sources: SOURCES,
    breadcrumbs: [['Cost of living', COL_ROOT], [name, statePath(code)]],
    dataset: { place: name, spatial: `${name}, United States` },
  }
}

function indexPage() {
  const rows = CITIES.map(c => ({ c, s: figures(c.state, c).households[0].comfortable })).sort((a, b) => b.s - a.s)
  const states = STATE_LIST.map(([code, name]) => ({ code, name, s: figures(code).households[0].comfortable })).sort((a, b) => b.s - a.s)
  const top = rows.slice(0, 15)
  const bottom = rows.slice(-15).reverse()
  const cityRow = ({ c, s }) => [`${c.name}, ${c.state}`, money(s), money(figures(c.state, c).row.rent[1])]
  return {
    kind: 'index',
    path: COL_ROOT,
    title: 'Salary Needed to Live Comfortably in 381 US Cities | Cash Pedal',
    description: `What salary you need to live comfortably in every state and ${CITIES.length} US cities, from Census rents, BEA price levels and ${BASE_YEAR} taxes.`,
    h1: 'Salary needed to live comfortably, by state and city',
    answer: `A single adult renting alone needs anywhere from ${money(rows.at(-1).s)} a year (${rows.at(-1).c.name}, ${rows.at(-1).c.state}) to ${money(rows[0].s)} (${rows[0].c.name}, ${rows[0].c.state}) to live comfortably. Statewide, ${states[0].name} is the most expensive (${money(states[0].s)}) and ${states.at(-1).name} the least (${money(states.at(-1).s)}).`,
    sections: [
      { heading: 'Most expensive cities', table: { head: ['City', 'Comfortable salary (single)', '1-bedroom rent'], rows: top.map(cityRow) }, links: top.map(({ c }) => ({ href: cityPath(c), label: `${c.name}, ${c.state}` })) },
      { heading: 'Most affordable cities', table: { head: ['City', 'Comfortable salary (single)', '1-bedroom rent'], rows: bottom.map(cityRow) }, links: bottom.map(({ c }) => ({ href: cityPath(c), label: `${c.name}, ${c.state}` })) },
      {
        heading: 'By state',
        table: { head: ['State', 'Comfortable salary (single)', 'Family of four'], rows: states.map(x => [x.name, money(x.s), money(figures(x.code).households[2].comfortable)]) },
        links: states.map(x => ({ href: statePath(x.code), label: `Cost of living in ${x.name}` })),
      },
      { heading: 'How we calculate "comfortable"', paragraphs: ['A salary is comfortable when the area\'s median rent for the home a household needs, plus groceries, utilities, health care, a car and child care, fits in about half of take-home pay after federal, FICA and state taxes — leaving roughly 30% for dining, travel and fun and 20% for savings. Single adults are priced in a one-bedroom, couples in a one-bedroom on two equal incomes, and families of four (one child under 6) in a three-bedroom.'] },
    ],
    faq: [
      ['What salary do you need to live comfortably in the US?',
        `It depends heavily on where you live: from about ${money(states.at(-1).s)} in ${states.at(-1).name} to ${money(states[0].s)} in ${states[0].name} for a single adult renting alone.`],
      ['What is the cheapest city to live comfortably in?',
        `Of the ${CITIES.length} cities we cover, ${rows.at(-1).c.name}, ${rows.at(-1).c.state} needs the lowest salary (${money(rows.at(-1).s)} for a single adult).`],
    ],
    calculatorUrl: '/lifestyle',
    sources: SOURCES,
    breadcrumbs: [['Cost of living', COL_ROOT]],
    dataset: { place: 'United States', spatial: 'United States' },
  }
}

// Comfortable salary per household for a state or city (used by the salary pages).
export function comfortableSalaries(state, city = null) {
  return Object.fromEntries(figures(state, city).households.map(h => [h.key, h.comfortable]))
}

// ── Lookup ─────────────────────────────────────────────────────────────────
const pageCache = new Map()

// pathname → page object, or null. Accepts /cost-of-living[/state[/city]].
export function costOfLivingPage(pathname) {
  const path = pathname.replace(/\/+$/, '')
  if (pageCache.has(path)) return pageCache.get(path)
  let page = null
  const m = /^\/cost-of-living(?:\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?)?$/.exec(path)
  if (m) {
    const [, stateSlug, citySlug] = m
    if (!stateSlug) page = indexPage()
    else {
      const code = STATE_BY_SLUG[stateSlug]
      if (code && !citySlug) page = statePage(code)
      else if (code) {
        const c = (CITIES_BY_STATE[code] ?? []).find(x => slugify(x.name) === citySlug)
        if (c) page = cityPage(c)
      }
    }
  }
  pageCache.set(path, page)
  return page
}

export function allCostOfLivingPaths() {
  return [COL_ROOT, ...STATE_LIST.map(([code]) => statePath(code)), ...CITIES.map(cityPath)]
}

// Lookup for the API: state code + optional city name (case-insensitive).
export function findPlace(stateCode, cityName) {
  const code = String(stateCode || '').toUpperCase()
  if (!STATES[code]) return { error: 'state must be a 2-letter US state code (e.g. TX)' }
  if (!cityName) return { state: code, city: null }
  const want = slugify(cityName)
  const city = (CITIES_BY_STATE[code] ?? []).find(c => slugify(c.name) === want || slugify(c.name).startsWith(want))
  if (!city) return { error: `city not found in ${code}; covered cities: ${(CITIES_BY_STATE[code] ?? []).map(c => c.name).join(', ') || 'none (use statewide)'}` }
  return { state: code, city }
}

export function placeSummary(state, city) {
  const f = figures(state, city)
  const row = f.row
  return {
    place: city ? `${city.name}, ${city.state}` : STATE_NAME[state],
    comfortable_salary: Object.fromEntries(f.households.map(h => [h.key, h.comfortable])),
    minimum_salary_30pct_rent: Object.fromEntries(f.households.map(h => [h.key, h.minimum])),
    median_rent: { studio: row.rent[0], one_bedroom: row.rent[1], two_bedroom: row.rent[2], three_bedroom: row.rent[3], four_bedroom: row.rent[4] },
    price_level_vs_us: { overall: row.rpp.all, goods: row.rpp.goods, utilities: row.rpp.utilities, services: row.rpp.other },
    median_home_value: row.medianHome,
    property_tax_pct: row.propTaxPct,
    monthly_cost_to_own_median_home: Math.round(f.own.monthly),
    childcare_annual: row.childcare ? { one_child: row.childcare[1], two_children: row.childcare[2] } : null,
    page_url: city ? cityPath(city) : statePath(state),
  }
}

// Purchasing-power equivalent: the gross income in `to` that leaves the same
// real money after taxes and the median rent for the same home size, with
// what's left priced by local goods/services price levels (BEA RPPs). Holding
// the home size fixed keeps the comparison like-for-like.
export function salaryEquivalent(income, from, to, householdKey = 'single') {
  const h = HOUSEHOLDS.find(x => x.key === householdKey) ?? HOUSEHOLDS[0]
  const rowOf = p => figures(p.state, p.city).row
  const bedrooms = h.profile.children >= 2 ? 3 : h.profile.children === 1 ? 2 : 1
  const split = x => (h.earners === 2 ? [x / 2, x / 2] : [x])
  const priceIdx = row => (row.rpp.goods + row.rpp.other) / 200
  const real = (x, p) => {
    const row = rowOf(p)
    const net = takeHome(split(x), p.state, h.profile.married, h.profile.children).annual
    return (net - row.rent[bedrooms] * 12) / priceIdx(row)
  }
  const target = real(income, from)
  let lo = 5000
  let hi = 5_000_000
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2
    if (real(mid, to) < target) lo = mid
    else hi = mid
  }
  return { income: Math.round(hi / 500) * 500, household: h, bedrooms }
}

export { STATE_NAME, CITIES }
