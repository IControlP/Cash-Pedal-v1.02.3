// ── Salary answer pages ─────────────────────────────────────────────────────
//
// One page per salary level answering the cluster of questions people search
// about an income:
//
//   /income                       — every level at a glance
//   /income/75000-a-year          — "$75,000 a year after taxes", "…is how much
//                                   an hour", "how much rent / house / car can I
//                                   afford on $75k", "is $75k a good salary"
//
// Every figure comes from models the site's calculators already use: 2026
// federal + FICA + state income tax (takeHome in src/utils/lifestyle.js), home
// cost of ownership (ownCostMonthly / maxHomePrice), the car-affordability
// solver (src/utils/affordability.js) and the cost-of-living pages'
// "comfortable salary" per city (src/data/costOfLiving.js).
//
// Pure module — rendered by src/pages/IncomePage.jsx and by the server
// pre-renderer in ai-search.js. Same page shape as costOfLiving.js.

import { STATE_LIST } from './lifestyleSurvey.js'
import { SALARY_LEVELS as CAR_GUIDE_LEVELS, salaryGuidePath } from './guideLevels.js'
import { STATES, takeHome, maxHomePrice, ownCostMonthly, MORTGAGE } from '../utils/lifestyle.js'
import { solveAffordablePrice, DEFAULT_ANNUAL_MILES } from '../utils/affordability.js'
import { CITIES, comfortableSalaries, statePath, cityPath, COL_ROOT } from './costOfLiving.js'

export const INCOME_ROOT = '/income'
export const INCOME_LEVELS = [
  25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000,
  80000, 85000, 90000, 95000, 100000, 105000, 110000, 115000, 120000, 125000,
  130000, 135000, 140000, 145000, 150000, 160000, 170000, 180000, 190000,
  200000, 225000, 250000, 300000, 400000, 500000,
]
export const incomePath = n => `${INCOME_ROOT}/${n}-a-year`

const money = n => '$' + Math.round(n).toLocaleString('en-US')
const cents = n => '$' + n.toFixed(2)
const short = n => n % 1000 === 0 ? `$${n / 1000}k` : money(n)
const STATE_NAME = Object.fromEntries(STATE_LIST)

// National reference for home buying: the median state effective property tax.
const MEDIAN_PROP_TAX = (() => {
  const v = Object.values(STATES).map(s => s.propTaxPct).sort((a, b) => a - b)
  return v[Math.floor(v.length / 2)]
})()

// Below this, a "car you can afford" figure is meaningless (no reliable car costs
// that little), so pages say "an inexpensive used car" instead.
const MIN_CAR = 3000
const CAR_DEFAULTS = { userState: null, annualMiles: DEFAULT_ANNUAL_MILES, rate: 6.5, loanTerm: 48, downPct: 20 }

function fitTitle(...candidates) {
  for (const t of candidates) if (`${t} | Cash Pedal`.length <= 70) return `${t} | Cash Pedal`
  return candidates.at(-1).slice(0, 70)
}

function figures(income) {
  const byState = STATE_LIST.map(([code, name]) => {
    const t = takeHome([income], code, false, 0)
    const rpp = STATES[code].rpp.all
    return { code, name, ...t, real: t.annual / (rpp / 100) }
  })
  const noTax = byState.find(s => s.code === 'TX')
  const sortedTake = byState.slice().sort((a, b) => b.annual - a.annual)
  const sortedReal = byState.slice().sort((a, b) => b.real - a.real)

  const rent30 = income * 0.30 / 12
  const houseBudget = income * 0.28 / 12
  const house = maxHomePrice(houseBudget, MEDIAN_PROP_TAX)
  const houseOwn = ownCostMonthly(house, MEDIAN_PROP_TAX)
  const car = solveAffordablePrice(income, CAR_DEFAULTS)

  // Where this salary is comfortable (cost-of-living pages' definition).
  const cities = CITIES.map(c => ({ c, s: comfortableSalaries(c.state, c) }))
  const comfy = key => cities.filter(x => x.s[key] <= income)
  const single = comfy('single')
  const rentFits = CITIES.filter(c => c.rent[1] <= rent30).length

  return {
    income, byState, noTax, sortedTake, sortedReal, rent30, house, houseOwn, houseBudget, car,
    comfortable: { single: single.length, couple: comfy('couple').length, family: comfy('family').length },
    priciestComfy: single.sort((a, b) => b.s.single - a.s.single).slice(0, 8),
    rentFits,
  }
}

const cache = new Map()
function fig(income) {
  if (!cache.has(income)) cache.set(income, figures(income))
  return cache.get(income)
}

function neighbours(n) {
  const i = INCOME_LEVELS.indexOf(n)
  return [INCOME_LEVELS[i - 1], INCOME_LEVELS[i + 1]].filter(Boolean)
}

const SOURCES = 'Taxes: IRS 2026 federal brackets and standard deduction (single filer), Social Security and Medicare (FICA), Tax Foundation 2026 state income tax; no local income taxes or pre-tax deductions. Housing and price levels: Census ACS 2020–2024, BEA Regional Price Parities 2024. Estimates only, not financial or tax advice.'

function incomePage(income) {
  const f = fig(income)
  const s = money(income)
  const nt = f.noTax
  const top = f.sortedTake[0]
  const low = f.sortedTake.at(-1)
  const level = CAR_GUIDE_LEVELS.includes(income) ? income : null
  const down = f.house * (MORTGAGE.downPct + MORTGAGE.closingPct)
  const N = CITIES.length

  const sections = [
    {
      heading: `${s} a year by pay period`,
      table: {
        head: ['Per', 'Before tax', 'After tax (no state income tax)'],
        rows: [
          ['Year', s, money(nt.annual)],
          ['Month', money(income / 12), money(nt.annual / 12)],
          ['Every two weeks', money(income / 26), money(nt.annual / 26)],
          ['Week', money(income / 52), money(nt.annual / 52)],
          ['Hour (40 h/week)', cents(income / 2080), cents(nt.annual / 2080)],
        ],
      },
      note: `Single filer with the ${2026} standard deduction: federal income tax ${money(nt.federal)} and FICA ${money(nt.fica)}. State income tax, where it applies, comes on top — see the table below.`,
    },
    {
      heading: `${s} after taxes in every state`,
      paragraphs: [`Take-home pay ranges from ${money(top.annual)} in states with no wage income tax to ${money(low.annual)} in ${low.name}.`],
      table: {
        head: ['State', 'State income tax', 'Take-home / year', 'Take-home / month'],
        rows: f.sortedTake.map(x => [x.name, x.state ? money(x.state) : 'None', money(x.annual), money(x.monthly)]),
      },
    },
    {
      heading: `How much rent can you afford on ${s}?`,
      paragraphs: [
        `The standard 30% rule puts rent (including utilities) at up to ${money(f.rent30)} a month on ${s}. A more comfortable target is 25% of take-home pay — about ${money(nt.monthly * 0.25)} a month with no state income tax.`,
        `At ${money(f.rent30)}, the median one-bedroom fits in ${f.rentFits} of the ${N} US cities we track.`,
      ],
      links: [{ href: COL_ROOT, label: 'Rents and comfortable salaries by city' }],
    },
    {
      heading: `How much house can you afford on ${s}?`,
      paragraphs: f.house > 0 ? [
        `Keeping the full cost of owning — mortgage, property tax, insurance, PMI and 1% a year for upkeep — at 28% of gross income (${money(f.houseBudget)} a month) supports a home of about ${money(f.house)}, with ${MORTGAGE.downPct * 100}% down at ${MORTGAGE.ratePct}% for ${MORTGAGE.years} years and a ${MEDIAN_PROP_TAX}% property tax.`,
        `You'd need about ${money(down)} up front for the down payment and closing costs. Lenders may approve more, but this keeps room for savings and repairs.`,
      ] : [`On ${s}, a 28% housing budget (${money(f.houseBudget)} a month) is too small to cover the full cost of owning a typical home; renting is the realistic option.`],
    },
    {
      heading: `How much car can you afford on ${s}?`,
      paragraphs: [
        f.car.comfortable >= MIN_CAR
          ? `Keeping the payment, gas, insurance, maintenance and registration at 15% of gross income (${money(income * 0.15 / 12)} a month), you can comfortably afford a car up to about ${money(f.car.comfortable)} with 20% down over 48 months. The stricter 20/4/10 rule (10%) points to ${f.car.conservative >= MIN_CAR ? money(f.car.conservative) : 'a very inexpensive used car'}.`
          : `On ${s}, running costs alone use most of a 15% car budget, so a reliable used car bought mostly in cash is the safest choice.`,
      ],
      links: [
        { href: `/affordability?salary=${income}`, label: `Cars that fit ${s}` },
        ...(level ? [{ href: salaryGuidePath(level), label: `How much car can I afford on ${s}?` }] : []),
      ],
    },
    {
      heading: `Where ${s} is a comfortable salary`,
      paragraphs: [
        `A single adult renting a one-bedroom alone can live comfortably on ${s} in ${f.comfortable.single} of ${N} cities; a couple sharing this income in ${f.comfortable.couple}; a family of four in ${f.comfortable.family}.`,
        `Adjusted for local prices, ${s} goes furthest in ${f.sortedReal.slice(0, 3).map(x => x.name).join(', ')} and least far in ${f.sortedReal.slice(-3).reverse().map(x => x.name).join(', ')}.`,
      ],
      links: f.priciestComfy.map(({ c, s: cs }) => ({ href: cityPath(c), label: `${c.name}, ${c.state} — comfortable from ${money(cs.single)}` })),
      note: f.priciestComfy.length ? 'The most expensive cities where this salary is comfortable for a single adult.' : null,
    },
    {
      heading: `A 50/30/20 budget on ${s}`,
      table: {
        head: ['Bucket', 'Per month'],
        rows: [
          ['Needs (50%): rent, bills, groceries, transport', money(nt.monthly * 0.5)],
          ['Wants (30%): dining, travel, fun', money(nt.monthly * 0.3)],
          ['Savings (20%): emergency fund, retirement', money(nt.monthly * 0.2)],
        ],
      },
      note: 'Based on take-home pay with no state income tax. The lifestyle calculator builds a fuller budget for your state, city and household.',
    },
    {
      heading: 'Nearby salaries',
      links: [
        ...neighbours(income).map(n => ({ href: incomePath(n), label: `${money(n)} a year` })),
        { href: INCOME_ROOT, label: 'All salary levels' },
      ],
    },
  ]

  return {
    kind: 'income',
    path: incomePath(income),
    title: fitTitle(
      `${s} a Year After Taxes: Hourly, Rent, House & Car`,
      `${s} a Year After Taxes, Hourly & What It Affords`,
      `${s} a Year After Taxes`,
    ),
    description: `${s} a year is ${cents(income / 2080)} an hour and about ${money(nt.annual)} after federal tax. Take-home by state, and the rent, house and car it affords.`,
    h1: `${s} a year after taxes: what can you afford?`,
    answer: `${s} a year is ${cents(income / 2080)} an hour, or ${money(income / 12)} a month before tax. After 2026 federal and FICA taxes a single filer takes home about ${money(nt.annual)} (${money(nt.monthly)} a month) in a state with no income tax, and as little as ${money(low.annual)} in ${low.name}. It comfortably supports rent up to about ${money(f.rent30)}, ${f.house > 0 ? `a home around ${money(f.house)}` : 'renting rather than buying'} and ${f.car.comfortable >= MIN_CAR ? `a car up to about ${money(f.car.comfortable)}` : 'an inexpensive used car'}.`,
    sections,
    faq: [
      [`${s} a year is how much an hour?`, `${cents(income / 2080)} an hour before tax, assuming 40 hours a week and 52 paid weeks (2,080 hours). After federal and FICA taxes that's about ${cents(nt.annual / 2080)} an hour in a state with no income tax.`],
      [`How much is ${s} a year after taxes?`, `About ${money(nt.annual)} a year (${money(nt.monthly)} a month) for a single filer in a state with no income tax. With state tax it ranges down to ${money(low.annual)} in ${low.name}.`],
      [`Is ${s} a good salary?`, `It depends on where you live. For a single adult renting alone, ${s} is a comfortable salary in ${f.comfortable.single} of the ${N} US cities we track, and for a family of four in ${f.comfortable.family}.`],
      [`How much rent can I afford on ${s}?`, `Up to about ${money(f.rent30)} a month under the 30% rule; ${money(nt.monthly * 0.25)} (25% of take-home) is more comfortable.`],
      [`How much house can I afford on ${s}?`, f.house > 0 ? `About ${money(f.house)}, keeping the full cost of owning at 28% of gross income with 10% down at ${MORTGAGE.ratePct}%.` : `Very little — renting is the realistic option at this income.`],
    ],
    calculatorUrl: `/lifestyle?income=${income}`,
    sources: SOURCES,
    breadcrumbs: [['Salaries', INCOME_ROOT], [`${s} a year`, incomePath(income)]],
  }
}

function indexPage() {
  return {
    kind: 'income-index',
    path: INCOME_ROOT,
    title: 'Salary After Taxes & What It Affords, $25k to $500k | Cash Pedal',
    description: 'Take-home pay, hourly rate, and the rent, house and car you can afford at every salary from $25,000 to $500,000 a year.',
    h1: 'What every salary is worth after taxes',
    answer: 'Pick a salary to see its hourly rate, take-home pay in every state after 2026 federal, FICA and state income taxes, and the rent, home and car it comfortably supports — plus where in the US it counts as a comfortable salary.',
    sections: [{
      heading: 'Salaries at a glance',
      table: {
        head: ['Salary', 'Hourly', 'Take-home (no state tax)', 'Rent (30%)', 'Home', 'Car'],
        rows: INCOME_LEVELS.map(n => {
          const f = fig(n)
          return [money(n), cents(n / 2080), money(f.noTax.annual), money(f.rent30), f.house ? money(f.house) : '—', f.car.comfortable >= MIN_CAR ? money(f.car.comfortable) : 'Used, cash']
        }),
      },
      links: INCOME_LEVELS.map(n => ({ href: incomePath(n), label: `${money(n)} a year after taxes` })),
    }],
    faq: [],
    calculatorUrl: '/lifestyle',
    sources: SOURCES,
    breadcrumbs: [['Salaries', INCOME_ROOT]],
  }
}

const pageCache = new Map()
export function incomePageFor(pathname) {
  const path = pathname.replace(/\/+$/, '')
  if (pageCache.has(path)) return pageCache.get(path)
  let page = null
  if (path === INCOME_ROOT) page = indexPage()
  else {
    const m = /^\/income\/(\d+)-a-year$/.exec(path)
    if (m && INCOME_LEVELS.includes(Number(m[1]))) page = incomePage(Number(m[1]))
  }
  pageCache.set(path, page)
  return page
}

export function allIncomePaths() {
  return [INCOME_ROOT, ...INCOME_LEVELS.map(incomePath)]
}

// For the API: any income (not just the page levels), optional state.
export function incomeSummary(income, state = null) {
  const f = figures(income)
  const st = state ? f.byState.find(x => x.code === state) : f.noTax
  return {
    income, state: state || null,
    hourly: Math.round(income / 2080 * 100) / 100,
    take_home: { annual: st.annual, monthly: st.monthly, federal_tax: st.federal, fica: st.fica, state_tax: st.state },
    affordable_rent_30pct: Math.round(f.rent30),
    affordable_home_price: f.house,
    affordable_car_price: f.car.comfortable,
    comfortable_in_cities: { single: f.comfortable.single, couple: f.comfortable.couple, family: f.comfortable.family, of: CITIES.length },
    goes_furthest_in: f.sortedReal.slice(0, 5).map(x => x.name),
  }
}

export { short as shortMoney }
