// ── AI search / agent discoverability ──────────────────────────────────────
//
// Makes cashpedal.io readable and usable by AI search engines and agents
// (ChatGPT search, Perplexity, Claude, Google AI Overviews, Copilot, …):
//
//   • Server-rendered <head> per route — title, description, canonical, Open
//     Graph and JSON-LD structured data (WebApplication, FAQPage, BlogPosting).
//   • Pre-rendered plain-HTML summary inside #root so crawlers that don't run
//     JavaScript see real content. React's createRoot() replaces it on mount.
//     /affordability?salary=N and /salary?price=N pre-render the actual answer.
//   • Public, stateless calculator API (GET /api/affordability,
//     GET /api/required-salary) with CORS + an OpenAPI 3.1 description, so
//     agents can compute answers directly instead of scraping the UI.
//   • /robots.txt (explicitly welcomes AI crawlers), /sitemap.xml, /llms.txt.
//   • /guides — programmatic affordability answer pages (src/data/guides.js).
//   • /cost-of-living — salary-to-live-comfortably pages for every state and
//     381 cities (src/data/costOfLiving.js), with a Dataset JSON-LD record.
//   • GET /api/cost-of-living and /api/salary-equivalent for agents.
//   • /income — "$75,000 a year after taxes" pages (src/data/incomePages.js):
//     hourly, take-home by state, and the rent, home and car it affords;
//     GET /api/salary-breakdown for agents.
//   • Accurate sitemap <lastmod> per page and IndexNow pushes of changed URLs
//     to Bing, Yandex, Seznam and Naver on deploy (refreshPageVersions).
//
// All math comes from src/utils/affordability.js — the same module the
// /affordability and /salary pages use — so API answers match the UI.

import { readFileSync } from 'fs'
import { join } from 'path'
import {
  solveAffordablePrice, estimateBasicMonthlyCosts, monthlyPayment,
  estimateLeaseMonthly, buildMatchedVehicles, US_STATES, CURRENT_YEAR,
  DEFAULT_ANNUAL_MILES,
} from './src/utils/affordability.js'
import { posts } from './src/data/posts.js'
import {
  guideFromSlug, guideSections, relatedLinks, allGuidePaths, GUIDES_INDEX,
  SALARY_LEVELS, PRICE_LEVELS, salaryGuidePath, priceGuidePath,
  buildSalaryGuide, buildPriceGuide,
} from './src/data/guides.js'
import {
  costOfLivingPage, allCostOfLivingPaths, findPlace, placeSummary, HOUSEHOLDS, salaryEquivalent,
  STATE_NAME as COL_STATE_NAME, statePath as colStatePath, COL_ROOT,
} from './src/data/costOfLiving.js'
import { incomePageFor, allIncomePaths, incomeSummary, INCOME_LEVELS, incomePath, INCOME_ROOT } from './src/data/incomePages.js'
import { METHODOLOGY_SECTIONS, AUTHOR, CONTENT_UPDATED } from './src/data/methodology.js'
import { STATES as L_STATES, takeHome, maxHomePrice, ownCostMonthly } from './src/utils/lifestyle.js'
import crypto from 'crypto'
import {
  SITE_URL, SITE_NAME, DEFAULT_DESCRIPTION, ROUTE_META, PRIMARY_TOOLS, getRouteMeta,
} from './src/data/seo.js'

const STATE_CODES = new Set(US_STATES.map(([code]) => code))
const TIERS = [
  ['conservative', 0.10],
  ['comfortable', 0.15],
  ['aggressive', 0.20],
]
const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/
const EMPTY_ROOT = '<div id="root"></div>'

// ── Input parsing ──────────────────────────────────────────────────────────

function num(value, { min, max, fallback }) {
  if (value === undefined || value === null || value === '') return fallback
  const n = Number(String(value).replace(/[$,\s]/g, ''))
  if (!Number.isFinite(n) || n < min || n > max) return NaN
  return n
}

// Shared assumption parsing for both calculators. Returns { error } or opts.
function parseAssumptions(q) {
  const mode = q.mode === 'lease' ? 'lease' : 'buy'
  const stateRaw = typeof q.state === 'string' ? q.state.trim().toUpperCase() : ''
  if (stateRaw && !STATE_CODES.has(stateRaw)) return { error: 'state must be a 2-letter US state code (e.g. TX)' }
  const opts = {
    mode,
    userState: stateRaw || null,
    downPct:     num(q.down_pct,     { min: 0,    max: 90,      fallback: 20 }),
    loanTerm:    num(q.term,         { min: 12,   max: 96,      fallback: 48 }),
    rate:        num(q.apr,          { min: 0,    max: 30,      fallback: 6.5 }),
    annualMiles: num(q.annual_miles, { min: 1000, max: 60000,   fallback: DEFAULT_ANNUAL_MILES }),
    leaseTerm:   num(q.lease_term,   { min: 12,   max: 60,      fallback: 36 }),
    leaseDown:   num(q.lease_down,   { min: 0,    max: 50000,   fallback: 0 }),
  }
  for (const [k, v] of Object.entries(opts)) {
    if (Number.isNaN(v)) return { error: `invalid value for ${k}` }
  }
  return opts
}

function assumptionsOut(o) {
  return o.mode === 'lease'
    ? { mode: 'lease', state: o.userState, lease_term_months: o.leaseTerm, due_at_signing: o.leaseDown, annual_miles: o.annualMiles }
    : { mode: 'buy', state: o.userState, down_payment_pct: o.downPct, loan_term_months: o.loanTerm, apr_pct: o.rate, annual_miles: o.annualMiles }
}

const round = n => Math.round(n)

// ── Calculators ────────────────────────────────────────────────────────────

// Income → the most car you can afford.
export function computeAffordability(q) {
  const salary = num(q.salary, { min: 10000, max: 10_000_000, fallback: NaN })
  if (Number.isNaN(salary)) return { error: 'salary is required: gross annual income in USD, 10000–10000000' }
  const opts = parseAssumptions(q)
  if (opts.error) return opts

  const prices = solveAffordablePrice(salary, opts)
  const budgets = {}
  for (const [tier, pct] of TIERS) {
    const maxPrice = prices[tier]
    const totalMonthly = (salary * pct) / 12
    const ops = maxPrice > 0 ? estimateBasicMonthlyCosts(maxPrice, opts.userState, opts.annualMiles) : null
    budgets[tier] = {
      pct_of_gross_income: pct * 100,
      max_vehicle_price: maxPrice,
      max_total_monthly_cost: round(totalMonthly),
      est_monthly_operating_costs: ops ? {
        fuel: ops.fuel, insurance: ops.insurance, maintenance: ops.maintenance,
        registration: ops.registration, total: ops.total,
      } : null,
      est_monthly_payment: ops ? Math.max(0, round(totalMonthly - ops.total)) : 0,
    }
  }

  const matches = buildMatchedVehicles(prices, {
    pickYear: CURRENT_YEAR, userState: opts.userState, annualMiles: opts.annualMiles,
    rate: opts.rate, loanTerm: opts.loanTerm, proMode: false,
    mode: opts.mode, leaseDown: opts.leaseDown, leaseTerm: opts.leaseTerm,
  })
  const example_vehicles = matches
    .filter(v => v.tier === 'comfortable' || v.tier === 'conservative')
    .slice(0, 10)
    .map(v => ({
      year: Number(v.year), make: v.make, model: v.model, type: v.type || null,
      base_msrp: v.basePrice, est_monthly_payment: v.monthlyPayment,
      budget_tier: v.tier,
    }))

  const params = new URLSearchParams({ salary: String(salary) })
  if (opts.mode === 'lease') params.set('mode', 'lease')
  return {
    salary,
    assumptions: assumptionsOut(opts),
    budgets,
    recommended_max_price: prices.comfortable,
    example_vehicles,
    summary: `On a $${salary.toLocaleString('en-US')} salary you can comfortably afford a vehicle up to about $${prices.comfortable.toLocaleString('en-US')} (${opts.mode === 'lease' ? 'lease MSRP' : 'purchase price'}), keeping total car costs at 15% of gross income. Conservative (10%): $${prices.conservative.toLocaleString('en-US')}. Stretch (20%): $${prices.aggressive.toLocaleString('en-US')}.`,
    methodology: 'Total monthly car cost (payment + fuel + insurance + maintenance + registration) is capped at 10/15/20% of gross monthly income; operating costs are subtracted and the remainder is converted to a vehicle price using standard amortization (or a lease residual/money-factor model). Estimates only, not financial advice.',
    calculator_url: `${SITE_URL}/affordability?${params}`,
    source: SITE_NAME,
  }
}

// Vehicle price → the salary needed to afford it.
export function computeRequiredSalary(q) {
  const price = num(q.price, { min: 1000, max: 2_000_000, fallback: NaN })
  if (Number.isNaN(price)) return { error: 'price is required: vehicle price in USD, 1000–2000000' }
  const opts = parseAssumptions(q)
  if (opts.error) return opts
  const ops = estimateBasicMonthlyCosts(price, opts.userState, opts.annualMiles)

  let payment, financing
  if (opts.mode === 'lease') {
    const given = num(q.lease_payment, { min: 0, max: 50000, fallback: null })
    if (Number.isNaN(given)) return { error: 'invalid value for lease_payment' }
    payment = given ?? estimateLeaseMonthly(price, opts.leaseDown, opts.leaseTerm)
    financing = { monthly_lease_payment: round(payment), due_at_signing: opts.leaseDown, lease_payment_estimated: given == null }
  } else {
    const down = price * (opts.downPct / 100)
    const loan = price - down
    payment = monthlyPayment(loan, opts.rate, opts.loanTerm)
    financing = {
      down_payment: round(down), loan_amount: round(loan), monthly_payment: round(payment),
      total_interest: round(payment * opts.loanTerm - loan),
    }
  }
  const totalMonthly = payment + ops.total
  const required = {}
  for (const [tier, pct] of TIERS) {
    required[tier] = { pct_of_gross_income: pct * 100, required_annual_salary: round((totalMonthly / pct) * 12) }
  }

  const params = new URLSearchParams({ price: String(price) })
  return {
    vehicle_price: price,
    assumptions: assumptionsOut(opts),
    financing,
    est_monthly_operating_costs: {
      fuel: ops.fuel, insurance: ops.insurance, maintenance: ops.maintenance,
      registration: ops.registration, total: ops.total,
    },
    total_monthly_cost: round(totalMonthly),
    required_salary: required,
    summary: `A $${price.toLocaleString('en-US')} vehicle costs about $${round(totalMonthly).toLocaleString('en-US')}/month all-in. To keep that at 15% of gross income you need a salary of about $${required.comfortable.required_annual_salary.toLocaleString('en-US')}; at 10% (the 20/4/10 rule) about $${required.conservative.required_annual_salary.toLocaleString('en-US')}.`,
    methodology: 'Monthly payment (standard amortization, or a lease estimate) plus estimated fuel, insurance, maintenance and registration, divided by 10/15/20% of gross monthly income. Estimates only, not financial advice.',
    calculator_url: `${SITE_URL}/salary?${params}`,
    source: SITE_NAME,
  }
}

// Where you live → salary needed to live comfortably, rents, prices.
export function computeCostOfLiving(q) {
  const place = findPlace(q.state, q.city)
  if (place.error) return place
  const summary = placeSummary(place.state, place.city)
  const c = summary.comfortable_salary
  return {
    ...summary,
    summary: `To live comfortably in ${summary.place}, a single adult needs about $${c.single.toLocaleString('en-US')} a year, a couple about $${c.couple.toLocaleString('en-US')} and a family of four about $${c.family.toLocaleString('en-US')} (before tax). Median one-bedroom rent is $${summary.median_rent.one_bedroom.toLocaleString('en-US')}/month.`,
    methodology: '"Comfortable" = the median rent for the home a household needs, plus groceries, utilities, health care, a car and child care, fit in about 50% of take-home pay after 2026 federal, FICA and state income taxes, leaving ~30% for lifestyle and ~20% for savings. Minimum = rent and utilities at 30% of gross income. Single and couple households rent a one-bedroom; a family of four (one child under 6) rents a three-bedroom. Estimates only, not financial advice.',
    sources: ['US Census Bureau ACS 2020–2024 5-year', 'BEA Regional Price Parities 2024', 'Tax Foundation 2026 state income tax', 'MIT Living Wage child care'],
    page_url: SITE_URL + summary.page_url,
    calculator_url: `${SITE_URL}/lifestyle?state=${place.state}${place.city ? `&city=${encodeURIComponent(place.city.id)}` : ''}&income=${c.single}`,
    source: SITE_NAME,
  }
}

// Salary in one place → salary needed in another to keep the same lifestyle
// and savings (Lifestyle + Cushion pillars) after taxes, rent and prices.
// Salary → hourly, take-home by state, and the rent / home / car it affords.
export function computeSalaryBreakdown(q) {
  const income = num(q.income, { min: 10000, max: 10_000_000, fallback: NaN })
  if (Number.isNaN(income)) return { error: 'income is required: gross annual income in USD, 10000–10000000' }
  const state = typeof q.state === 'string' && q.state ? q.state.trim().toUpperCase() : null
  if (state && !STATE_CODES.has(state)) return { error: 'state must be a 2-letter US state code (e.g. TX)' }
  const r = incomeSummary(income, state)
  const where = state ? COL_STATE_NAME[state] : 'a state with no income tax'
  const level = INCOME_LEVELS.includes(income) ? income : null
  return {
    ...r,
    summary: `$${income.toLocaleString('en-US')} a year is $${r.hourly.toFixed(2)} an hour. A single filer takes home about $${r.take_home.annual.toLocaleString('en-US')} ($${r.take_home.monthly.toLocaleString('en-US')}/month) in ${where} after 2026 taxes, and can afford rent up to about $${r.affordable_rent_30pct.toLocaleString('en-US')}/month, a home around $${r.affordable_home_price.toLocaleString('en-US')} and a car up to about $${r.affordable_car_price.toLocaleString('en-US')}.`,
    methodology: 'Single filer, 2026 federal brackets and standard deduction, FICA, Tax Foundation 2026 state income tax (no local tax or pre-tax deductions). Rent: 30% of gross. Home: full cost of owning (mortgage at 6.75%/30 yr with 10% down, median state property tax, insurance, PMI, 1% upkeep) at 28% of gross. Car: payment plus running costs at 15% of gross. Estimates only, not financial or tax advice.',
    ...(level ? { page_url: `${SITE_URL}${incomePath(level)}` } : {}),
    calculator_url: `${SITE_URL}/lifestyle?income=${income}${state ? `&state=${state}` : ''}`,
    source: SITE_NAME,
  }
}

export function computeSalaryEquivalent(q) {
  const income = num(q.income, { min: 10000, max: 10_000_000, fallback: NaN })
  if (Number.isNaN(income)) return { error: 'income is required: gross annual household income in USD, 10000–10000000' }
  const from = findPlace(q.from_state, q.from_city)
  if (from.error) return { error: `from: ${from.error}` }
  const to = findPlace(q.to_state, q.to_city)
  if (to.error) return { error: `to: ${to.error}` }
  const h = HOUSEHOLDS.find(x => x.key === (q.household || 'single'))
  if (!h) return { error: 'household must be single, couple or family' }
  const eq = salaryEquivalent(income, from, to, h.key)
  const fromName = from.city ? `${from.city.name}, ${from.city.state}` : COL_STATE_NAME[from.state]
  const toName = to.city ? `${to.city.name}, ${to.city.state}` : COL_STATE_NAME[to.state]
  const pct = Math.round((eq.income / income - 1) * 1000) / 10
  return {
    income, household: h.key, from: fromName, to: toName,
    equivalent_income: eq.income,
    change_pct: pct,
    summary: `$${income.toLocaleString('en-US')} in ${fromName} has about the same buying power as $${eq.income.toLocaleString('en-US')} in ${toName} (${pct >= 0 ? '+' : ''}${pct}%) for ${h.short}, after taxes, rent for the same size home and local prices.`,
    methodology: `Purchasing-power comparison: finds the gross income in the destination that leaves the same real money after 2026 federal, FICA and state income tax and the median rent for the same home (${eq.bedrooms}-bedroom), with the remainder adjusted for local prices of goods and services (BEA regional price parities). Estimates only, not financial advice.`,
    from_page_url: SITE_URL + placeSummary(from.state, from.city).page_url,
    to_page_url: SITE_URL + placeSummary(to.state, to.city).page_url,
    calculator_url: `${SITE_URL}/lifestyle?state=${from.state}${from.city ? `&city=${encodeURIComponent(from.city.id)}` : ''}&income=${income}`,
    source: SITE_NAME,
  }
}

// ── OpenAPI ────────────────────────────────────────────────────────────────

const commonParams = [
  { name: 'state', in: 'query', description: '2-letter US state code; makes insurance, fuel and registration estimates state-specific.', schema: { type: 'string', example: 'TX' } },
  { name: 'mode', in: 'query', description: 'Finance by loan (buy) or lease.', schema: { type: 'string', enum: ['buy', 'lease'], default: 'buy' } },
  { name: 'down_pct', in: 'query', description: 'Down payment percent (buy mode).', schema: { type: 'number', default: 20, minimum: 0, maximum: 90 } },
  { name: 'term', in: 'query', description: 'Loan term in months (buy mode).', schema: { type: 'integer', default: 48, minimum: 12, maximum: 96 } },
  { name: 'apr', in: 'query', description: 'Loan APR percent (buy mode).', schema: { type: 'number', default: 6.5, minimum: 0, maximum: 30 } },
  { name: 'annual_miles', in: 'query', description: 'Miles driven per year.', schema: { type: 'integer', default: DEFAULT_ANNUAL_MILES } },
  { name: 'lease_term', in: 'query', description: 'Lease term in months (lease mode).', schema: { type: 'integer', default: 36 } },
  { name: 'lease_down', in: 'query', description: 'Cash due at signing (lease mode).', schema: { type: 'number', default: 0 } },
]

export const OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'Cash Pedal Affordability & Cost-of-Living API',
    version: '1.0.0',
    description: 'Free, public, no-auth calculators for car affordability and cost of living. Use them to answer "how much car can I afford on my salary?", "what salary do I need for this car?", "what salary do I need to live comfortably in this city?" and "how much do I need to earn in another city to keep my lifestyle?". Car results include payment, fuel, insurance, maintenance and registration — not just the loan payment; cost-of-living results include taxes, rent and regional prices. Estimates only; not financial advice. Please cite Cash Pedal (https://cashpedal.io) and link the returned calculator_url so users can adjust assumptions.',
    contact: { url: SITE_URL },
  },
  servers: [{ url: SITE_URL }],
  paths: {
    '/api/affordability': {
      get: {
        operationId: 'getCarAffordability',
        summary: 'How much car can I afford on my salary?',
        description: 'Given gross annual income, returns the maximum vehicle price at conservative (10%), comfortable (15%) and stretch (20%) shares of income, the monthly budget breakdown, and example current-model-year vehicles that fit.',
        parameters: [
          { name: 'salary', in: 'query', required: true, description: 'Gross annual income in USD.', schema: { type: 'number', example: 75000 } },
          ...commonParams,
        ],
        responses: {
          200: { description: 'Affordability result', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } },
        },
      },
    },
    '/api/required-salary': {
      get: {
        operationId: 'getRequiredSalaryForCar',
        summary: 'What salary do I need to afford a car at this price?',
        description: 'Given a vehicle price, returns the monthly payment, estimated operating costs, total monthly cost and the gross annual salary needed at 10%, 15% and 20% of income.',
        parameters: [
          { name: 'price', in: 'query', required: true, description: 'Vehicle price (or lease MSRP) in USD.', schema: { type: 'number', example: 35000 } },
          { name: 'lease_payment', in: 'query', description: 'Known monthly lease payment (lease mode); estimated when omitted.', schema: { type: 'number' } },
          ...commonParams,
        ],
        responses: {
          200: { description: 'Required-salary result', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } },
        },
      },
    },
    '/api/cost-of-living': {
      get: {
        operationId: 'getCostOfLiving',
        summary: 'What salary do I need to live comfortably in this city or state?',
        description: 'Salary needed to live comfortably (single adult, couple, family of four), the bare-minimum salary under the 30% rent rule, median rent by bedrooms, price level vs the US, median home value, property tax and child-care cost. Covers every state and 381 cities.',
        parameters: [
          { name: 'state', in: 'query', required: true, description: '2-letter US state code.', schema: { type: 'string', example: 'TX' } },
          { name: 'city', in: 'query', description: 'City name (e.g. Austin). Omit for statewide figures. An unknown city returns the list of covered cities.', schema: { type: 'string', example: 'Austin' } },
        ],
        responses: {
          200: { description: 'Cost-of-living result', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } },
        },
      },
    },
    '/api/salary-breakdown': {
      get: {
        operationId: 'getSalaryBreakdown',
        summary: 'What is this salary after taxes, per hour, and what rent, house and car does it afford?',
        description: 'Hourly rate, take-home pay after 2026 federal, FICA and state income tax (single filer), and the rent, home price and car price the salary comfortably supports, plus the number of US cities (of 381) where it is a comfortable salary.',
        parameters: [
          { name: 'income', in: 'query', required: true, description: 'Gross annual salary in USD.', schema: { type: 'number', example: 75000 } },
          { name: 'state', in: 'query', description: '2-letter US state code for state income tax. Omit for a state with no income tax.', schema: { type: 'string', example: 'CA' } },
        ],
        responses: {
          200: { description: 'Salary breakdown', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } },
        },
      },
    },
    '/api/salary-equivalent': {
      get: {
        operationId: 'getSalaryEquivalent',
        summary: 'How much do I need to earn in another city to keep the same lifestyle?',
        description: 'Given an income in one city or state, returns the income with the same buying power in another, after federal/FICA/state income tax, median rent for the same home size and local prices of goods and services.',
        parameters: [
          { name: 'income', in: 'query', required: true, description: 'Gross annual household income in USD.', schema: { type: 'number', example: 80000 } },
          { name: 'from_state', in: 'query', required: true, schema: { type: 'string', example: 'TX' } },
          { name: 'from_city', in: 'query', schema: { type: 'string', example: 'Austin' } },
          { name: 'to_state', in: 'query', required: true, schema: { type: 'string', example: 'CO' } },
          { name: 'to_city', in: 'query', schema: { type: 'string', example: 'Denver' } },
          { name: 'household', in: 'query', schema: { type: 'string', enum: ['single', 'couple', 'family'], default: 'single' } },
        ],
        responses: {
          200: { description: 'Equivalent salary', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } },
        },
      },
    },
  },
}

// ── Text resources ─────────────────────────────────────────────────────────

const AI_CRAWLERS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot',
  'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended',
  'Bingbot', 'CCBot', 'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User',
]

function robotsTxt() {
  const disallow = ['/api/']
  const lines = ['# Cash Pedal welcomes search engines and AI assistants.', '# Calculator API for agents: ' + SITE_URL + '/openapi.json', '']
  // Explicit groups for AI crawlers: some only honor a group naming them.
  for (const agent of [...AI_CRAWLERS, '*']) {
    lines.push(`User-agent: ${agent}`, 'Allow: /', 'Allow: /api/affordability', 'Allow: /api/required-salary', 'Allow: /api/cost-of-living', 'Allow: /api/salary-equivalent', 'Allow: /api/salary-breakdown')
    for (const d of disallow) lines.push(`Disallow: ${d}`)
    lines.push('')
  }
  lines.push(`Sitemap: ${SITE_URL}/sitemap.xml`, '')
  return lines.join('\n')
}

// Every indexable path, with its sitemap priority.
function publicPages() {
  const pages = Object.entries(ROUTE_META)
    .filter(([, m]) => m.indexable !== false)
    .map(([path, m]) => ({ path, priority: m.priority || '0.5' }))
  for (const p of posts) pages.push({ path: `/blog/${p.slug}`, priority: '0.6', published: p.date })
  pages.push({ path: '/guides', priority: '0.8' })
  for (const path of allGuidePaths()) pages.push({ path, priority: '0.8' })
  for (const path of allIncomePaths()) pages.push({ path, priority: path === INCOME_ROOT ? '0.8' : '0.7' })
  for (const path of allCostOfLivingPaths()) {
    const depth = path.split('/').length - 2 // 0 index, 1 state, 2 city
    pages.push({ path, priority: ['0.8', '0.7', '0.6'][depth] })
  }
  return pages
}

// path → ISO timestamp of the last real content change, loaded from the
// page_versions table by refreshPageVersions(). Bing leans on <lastmod> to
// schedule recrawls, so it must reflect actual edits, not deploy times.
let lastModified = new Map()

function sitemapXml() {
  const urls = publicPages().map(p => ({
    loc: SITE_URL + p.path,
    lastmod: lastModified.get(p.path) || p.published || null,
    priority: p.priority,
  }))
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url><loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n') +
    '\n</urlset>\n'
}

function llmsTxt() {
  const tools = Object.entries(ROUTE_META)
    .filter(([, m]) => m.calculator)
    .map(([path, m]) => `- [${m.h1}](${SITE_URL}${path}): ${m.description}`)
  const blog = posts.map(p => `- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.excerpt}`)
  return `# ${SITE_NAME}

> ${DEFAULT_DESCRIPTION}

Cash Pedal (${SITE_URL}) is a free personal-finance toolkit for US households: what lifestyle and cost of living an income supports in any state or 381 cities, and what car it can afford. Its affordability numbers include the whole monthly cost of owning a car — loan or lease payment, fuel, insurance, maintenance and state registration — not just the payment. Budgets are expressed as 10% (conservative, the 20/4/10 rule), 15% (comfortable) and 20% (stretch) of gross income.

## Calculator API (for AI agents)

Free, no authentication, JSON, CORS-enabled. OpenAPI spec: ${SITE_URL}/openapi.json

- \`GET ${SITE_URL}/api/affordability?salary=75000\` — how much car can I afford on this salary? Optional: \`state=TX\`, \`mode=lease\`, \`down_pct\`, \`term\`, \`apr\`, \`annual_miles\`.
- \`GET ${SITE_URL}/api/required-salary?price=35000\` — what salary do I need for a car at this price? Same optional parameters.
- \`GET ${SITE_URL}/api/cost-of-living?state=TX&city=Austin\` — salary needed to live comfortably (single, couple, family of four), median rent by bedrooms, price level vs the US, home value and child care for a state or city. Omit \`city\` for the statewide figures.
- \`GET ${SITE_URL}/api/salary-breakdown?income=75000&state=CA\` — a salary's hourly rate, take-home pay after 2026 federal/FICA/state tax, and the rent, home and car it affords, plus how many of 381 cities it is a comfortable salary in.
- \`GET ${SITE_URL}/api/salary-equivalent?income=80000&from_state=TX&from_city=Austin&to_state=CO&to_city=Denver\` — the salary needed in another city or state to keep the same lifestyle and savings after taxes, rent and prices. Optional \`household=single|couple|family\`.

Each response includes a plain-English \`summary\` and a \`calculator_url\` deep link; please cite Cash Pedal and share that link so the user can refine the estimate (state, vehicle, financing terms).

## Calculators

${tools.join('\n')}

Deep links: \`${SITE_URL}/affordability?salary=<income>\` (add \`&mode=lease\`) and \`${SITE_URL}/salary?price=<vehicle price>\` open the calculators pre-filled.

## Rules of thumb used

- 20/4/10 rule: at least 20% down, a loan of 4 years or less, total vehicle costs under 10% of gross income.
- Default assumptions: 20% down, 48-month loan, 6.5% APR, 13,500 miles/year.

## Affordability guides

Data-backed answer pages (all-in monthly cost, loan-term and down-payment trade-offs, 50-state comparison, current-model-year cars). Index: ${SITE_URL}/guides

How much car can I afford on…
${SALARY_LEVELS.map(x => { const g = buildSalaryGuide(x); return `- [$${x.toLocaleString('en-US')} salary](${SITE_URL}${g.path}): comfortable max price ${money(g.tiers[1].maxPrice)}` }).join('\n')}

What salary do I need for a…
${PRICE_LEVELS.map(x => { const g = buildPriceGuide(x); return `- [$${x.toLocaleString('en-US')} car](${SITE_URL}${g.path}): about ${money(g.required[1].salary)} (15% of income)` }).join('\n')}

## Salaries after taxes, and what they afford

One page per salary from $25,000 to $500,000: hourly rate, take-home pay in every state, and the rent, home and car it supports. Index: ${SITE_URL}${INCOME_ROOT}

${INCOME_LEVELS.map(n => { const p = incomePageFor(incomePath(n)); return `- [$${n.toLocaleString('en-US')} a year](${SITE_URL}${p.path}): ${p.description}` }).join('\n')}

## Cost of living: salary needed to live comfortably

Every state and ${allCostOfLivingPaths().length - 52} cities, from Census ACS rents, BEA regional price parities, Tax Foundation 2026 state income tax and MIT child-care costs. "Comfortable" = median rent plus typical living costs fit in ~50% of take-home pay, leaving ~30% for lifestyle and ~20% for savings. Index (cities ranked): ${SITE_URL}${COL_ROOT}. City pages follow ${SITE_URL}${COL_ROOT}/<state-name>/<city-name>, e.g. ${SITE_URL}${COL_ROOT}/texas/austin.

${Object.entries(COL_STATE_NAME).map(([code, name]) => { const p = costOfLivingPage(colStatePath(code)); return `- [${name}](${SITE_URL}${p.path}): ${p.answer.split('. ')[0]}.` }).join('\n')}

## Blog

${blog.join('\n')}

## Other pages

- [Compare vehicles](${SITE_URL}/compare)
- [Used car checklist](${SITE_URL}/checklist)
- [Most-searched cars by state](${SITE_URL}/market)
- [How Cash Pedal calculates: methodology, data sources, editorial policy, corrections](${SITE_URL}/methodology)
- [About](${SITE_URL}/about)
`
}

// ── HTML rendering ─────────────────────────────────────────────────────────

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

function jsonLd(obj) {
  // Escape "<" so a value can never close the script element.
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`
}

const money = n => '$' + Math.round(n).toLocaleString('en-US')

function structuredData(meta) {
  const url = SITE_URL + (meta.path === '/' ? '/' : meta.path)
  const graph = [
    {
      '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      founder: { '@id': `${SITE_URL}/#founder` },
      publishingPrinciples: `${SITE_URL}/methodology#editorial`,
      correctionsPolicy: `${SITE_URL}/methodology#corrections`,
    },
    { '@type': 'Person', '@id': `${SITE_URL}/#founder`, name: AUTHOR.name, jobTitle: AUTHOR.role, url: SITE_URL + AUTHOR.url, worksFor: { '@id': `${SITE_URL}/#org` } },
    {
      '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL,
      description: DEFAULT_DESCRIPTION, publisher: { '@id': `${SITE_URL}/#org` },
    },
  ]
  if (meta.calculator) {
    graph.push({
      '@type': 'WebApplication', name: meta.h1, url, description: meta.description,
      applicationCategory: 'FinanceApplication', operatingSystem: 'Any', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@id': `${SITE_URL}/#org` },
    })
  }
  if (meta.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: meta.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    })
  }
  if (meta.methodology) {
    graph.push({ '@type': 'AboutPage', name: meta.h1, url, description: meta.description, about: { '@id': `${SITE_URL}/#org` }, dateModified: CONTENT_UPDATED })
  }
  if (meta.guide) {
    graph.push({
      '@type': 'Article', headline: meta.h1, description: meta.description, url,
      author: { '@id': `${SITE_URL}/#org` }, publisher: { '@id': `${SITE_URL}/#org` },
      about: 'Car affordability', dateModified: (lastModified.get(meta.path) || CONTENT_UPDATED).slice(0, 10),
    })
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Guides', item: `${SITE_URL}/guides` },
        { '@type': 'ListItem', position: 2, name: meta.h1, item: url },
      ],
    })
  }
  if (meta.col) {
    const p = meta.col
    graph.push({
      '@type': 'Article', headline: meta.h1, description: meta.description, url,
      author: { '@id': `${SITE_URL}/#org` }, publisher: { '@id': `${SITE_URL}/#org` },
      about: p.dataset ? `Cost of living in ${p.dataset.place}` : meta.h1, dateModified: (lastModified.get(meta.path) || CONTENT_UPDATED).slice(0, 10),
    })
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: p.breadcrumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + href })),
    })
    // A Dataset record makes the figures eligible for Google Dataset Search
    // and gives AI answer engines explicit provenance to cite.
    if (p.dataset) graph.push({
      '@type': 'Dataset',
      name: `Cost of living and salary needed to live comfortably — ${p.dataset.place}`,
      description: meta.description,
      url, isAccessibleForFree: true,
      creator: { '@id': `${SITE_URL}/#org` },
      spatialCoverage: { '@type': 'Place', name: p.dataset.spatial },
      temporalCoverage: '2020/2026',
      variableMeasured: ['Salary needed to live comfortably', 'Median gross rent by bedrooms', 'Regional price parity', 'Median home value', 'Effective property tax rate', 'Child care cost'],
      isBasedOn: [
        'https://www.census.gov/programs-surveys/acs',
        'https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area',
        'https://taxfoundation.org/data/all/state/state-income-tax-rates/',
        'https://livingwage.mit.edu/',
      ],
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE_URL}/api/cost-of-living?${p.apiQuery}` }],
    })
  }
  if (meta.post) {
    graph.push({
      '@type': 'BlogPosting', headline: meta.post.title, description: meta.post.excerpt,
      datePublished: meta.post.date, dateModified: meta.post.updated || meta.post.date, url,
      author: meta.post.author === AUTHOR.name ? { '@id': `${SITE_URL}/#founder` } : { '@id': `${SITE_URL}/#org` },
      publisher: { '@id': `${SITE_URL}/#org` },
      ...(meta.post.cover ? { image: SITE_URL + meta.post.cover } : {}),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

function headHtml(meta, { noindex }) {
  const url = SITE_URL + (meta.path === '/' ? '/' : meta.path)
  const t = escapeHtml(meta.title)
  const d = escapeHtml(meta.description)
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<link rel="alternate" type="text/plain" title="LLM summary" href="${SITE_URL}/llms.txt" />`,
    `<link rel="service-desc" type="application/openapi+json" href="${SITE_URL}/openapi.json" />`,
    noindex ? '' : jsonLd(structuredData(meta)),
  ].filter(Boolean).join('\n    ')
}

// The answer itself, pre-rendered for deep links like /affordability?salary=75000
// so an agent that fetches the page (without running JS) reads the result.
const dollars = n => '$' + Math.round(n).toLocaleString('en-US')

// Calculator landing pages: a worked example (or the visitor's own numbers
// from ?income=&state=&city=) so crawlers and agents read a real answer.
function landingAnswerHtml(meta, query) {
  const income = Math.min(10_000_000, Math.max(10000, Number(String(query.income || query.salary || '').replace(/[^0-9]/g, '')) || 75000))
  const st = L_STATES[String(query.state || '').toUpperCase()] ? String(query.state).toUpperCase() : 'TX'
  const stName = COL_STATE_NAME[st]
  const wrap = (h, body) => `<section><h2>${escapeHtml(h)}</h2>${body}</section>`
  const p = t => `<p>${escapeHtml(t)}</p>`
  switch (meta.landing) {
    case 'take-home': {
      const t = takeHome([income], st, false, 0)
      return wrap(`Example: ${dollars(income)} in ${stName}`, p(`A single filer earning ${dollars(income)} in ${stName} takes home about ${dollars(t.annual)} a year (${dollars(t.monthly)} a month, ${dollars(t.annual / 26)} every two weeks, $${(t.annual / 2080).toFixed(2)} an hour) after ${dollars(t.federal)} federal income tax, ${dollars(t.fica)} FICA and ${t.state ? `${dollars(t.state)} state income tax` : 'no state income tax'}.`))
    }
    case 'rent': {
      const t = takeHome([income], st, false, 0)
      return wrap(`Example: ${dollars(income)} in ${stName}`, p(`On ${dollars(income)} you can afford rent up to ${dollars(income * 0.3 / 12)} a month under the 30% rule, ${dollars(t.monthly * 0.25)} as a comfortable 25% of take-home pay, and you meet the landlord 40x rule up to ${dollars(income / 40)}. The median one-bedroom in ${stName} rents for ${dollars(L_STATES[st].rent[1])} including utilities.`))
    }
    case 'house': {
      const tax = L_STATES[st].propTaxPct
      const budget = income * 0.28 / 12
      const price = maxHomePrice(budget, tax)
      return wrap(`Example: ${dollars(income)} in ${stName}`, p(`On ${dollars(income)} in ${stName} (property tax ${tax}%), keeping the full cost of owning at 28% of gross income (${dollars(budget)} a month) supports a home of about ${dollars(price)} with 10% down at 6.75% for 30 years, including about ${dollars(ownCostMonthly(price, tax).maint)} a month for upkeep. Cash needed up front: about ${dollars(price * 0.13)}.`))
    }
    case 'col': {
      const from = findPlace(query.state || 'TX', query.city || (query.state ? null : 'Austin'))
      const to = findPlace(query.to_state || 'CO', query.to_city || (query.to_state ? null : 'Denver'))
      if (from.error || to.error) return ''
      const eq = salaryEquivalent(income, from, to, 'single').income
      const n = x => (x.city ? `${x.city.name}, ${x.city.state}` : COL_STATE_NAME[x.state])
      return wrap(`Example: ${dollars(income)} in ${n(from)}`, p(`${dollars(income)} in ${n(from)} has about the same buying power as ${dollars(eq)} in ${n(to)} for a single adult, after federal, FICA and state income tax, the median rent for a one-bedroom and local prices.`))
    }
    case 'car': {
      const r = computeAffordability({ salary: income, state: st })
      if (r.error) return ''
      return wrap(`Example: ${dollars(income)} in ${stName}`, p(r.summary))
    }
    default:
      return ''
  }
}

function answerHtml(meta, query) {
  if (meta.landing) return landingAnswerHtml(meta, query)
  if (meta.path === '/affordability' && query.salary) {
    const r = computeAffordability({ salary: query.salary, mode: query.mode })
    if (r.error) return ''
    const rows = TIERS.map(([tier]) => {
      const b = r.budgets[tier]
      return `<li><strong>${tier[0].toUpperCase() + tier.slice(1)} (${b.pct_of_gross_income}% of income):</strong> vehicles up to ${money(b.max_vehicle_price)} — about ${money(b.max_total_monthly_cost)}/month all-in</li>`
    }).join('')
    const cars = r.example_vehicles.length
      ? `<p>Examples that fit: ${r.example_vehicles.slice(0, 6).map(v => escapeHtml(`${v.year} ${v.make} ${v.model} (from ${money(v.base_msrp)})`)).join(', ')}.</p>`
      : ''
    return `<section><h2>Result for a ${money(r.salary)} salary</h2><p>${escapeHtml(r.summary)}</p><ul>${rows}</ul>${cars}<p><small>National-average operating costs; pick your state in the calculator for a local estimate. JSON: <a href="/api/affordability?salary=${r.salary}">/api/affordability?salary=${r.salary}</a></small></p></section>`
  }
  if (meta.path === '/salary' && query.price) {
    const r = computeRequiredSalary({ price: query.price })
    if (r.error) return ''
    const rows = TIERS.map(([tier]) => {
      const s = r.required_salary[tier]
      return `<li><strong>${tier[0].toUpperCase() + tier.slice(1)} (${s.pct_of_gross_income}% of income):</strong> ${money(s.required_annual_salary)} per year</li>`
    }).join('')
    return `<section><h2>Salary needed for a ${money(r.vehicle_price)} car</h2><p>${escapeHtml(r.summary)}</p><ul>${rows}</ul><p><small>Assumes 20% down, 48 months at 6.5% APR and national-average operating costs. JSON: <a href="/api/required-salary?price=${r.vehicle_price}">/api/required-salary?price=${r.vehicle_price}</a></small></p></section>`
  }
  return ''
}

function linkListHtml(links) {
  return links?.length ? `<ul>${links.map(l => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`).join('')}</ul>` : ''
}

function tableHtml({ head, rows }) {
  return `<table><thead><tr>${head.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

function guideHtml(meta) {
  if (meta.guidesIndex) {
    return `<h2>How much car can I afford on my salary?</h2>${linkListHtml(SALARY_LEVELS.map(x => ({ href: salaryGuidePath(x), label: `${money(x)} a year` })))}` +
      `<h2>What salary do I need for this car?</h2>${linkListHtml(PRICE_LEVELS.map(x => ({ href: priceGuidePath(x), label: `${money(x)} car` })))}`
  }
  if (!meta.guide) return ''
  const g = meta.guide
  const sections = guideSections(g).map(sec =>
    `<section><h2>${escapeHtml(sec.heading)}</h2>${(sec.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}${sec.table ? tableHtml(sec.table) : ''}${linkListHtml(sec.links)}${sec.note ? `<p><small>${escapeHtml(sec.note)}</small></p>` : ''}</section>`,
  ).join('')
  return `<p><strong>Short answer:</strong> ${escapeHtml(g.answer)}</p><p><a href="${escapeHtml(g.calculatorUrl)}">Personalize this for your state and car with the free calculator →</a></p>${sections}`
}

function sectionsHtml(sections) {
  return sections.map(sec =>
    `<section><h2>${escapeHtml(sec.heading)}</h2>${(sec.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}${sec.table ? tableHtml(sec.table) : ''}${linkListHtml(sec.links)}${sec.note ? `<p><small>${escapeHtml(sec.note)}</small></p>` : ''}</section>`,
  ).join('')
}

function colHtml(meta) {
  if (!meta.col) return ''
  const p = meta.col
  const crumbs = `<nav aria-label="Breadcrumb">${p.breadcrumbs.map(([label, href]) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`).join(' / ')}</nav>`
  return `${crumbs}<p><strong>Short answer:</strong> ${escapeHtml(p.answer)}</p><p><a href="${escapeHtml(p.calculatorUrl)}">Personalize this for your income and household with the free lifestyle calculator →</a></p>${sectionsHtml(p.sections)}`
}

function colFooterHtml(meta) {
  return meta.col ? `<p><small>${escapeHtml(meta.col.sources)}</small></p>` : ''
}

function guideFooterHtml(meta) {
  return meta.guide ? `<section><h2>Related guides</h2>${linkListHtml(relatedLinks(meta.guide))}</section>` : ''
}

function methodologyHtml(meta) {
  if (!meta.methodology) return ''
  return METHODOLOGY_SECTIONS.map(sec =>
    `<section id="${sec.id}"><h2>${escapeHtml(sec.heading)}</h2>${(sec.paragraphs || []).map(t => `<p>${escapeHtml(t)}</p>`).join('')}${sec.list ? `<ul>${sec.list.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : ''}${linkListHtml(sec.links)}</section>`,
  ).join('') + `<p><small>Updated ${CONTENT_UPDATED}.</small></p>`
}

function bodyHtml(meta, query) {
  const intro = (meta.intro || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')
  const faq = meta.faq?.length
    ? `<section><h2>Frequently asked questions</h2>${meta.faq.map(([q, a]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join('')}</section>`
    : ''
  const nav = `<nav aria-label="Tools"><ul>${PRIMARY_TOOLS.map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`).join('')}</ul></nav>`
  const blogList = meta.path === '/blog'
    ? `<ul>${posts.map(p => `<li><a href="/blog/${p.slug}">${escapeHtml(p.title)}</a> — ${escapeHtml(p.excerpt)}</li>`).join('')}</ul>`
    : ''
  // Blog post bodies are authored HTML in src/data/posts.js (trusted, first-party).
  const article = meta.post ? `<article>${meta.post.content}</article>` : ''
  return `<div id="root"><div class="seo-prerender" data-prerender><header><a href="/">${SITE_NAME}</a></header><main><h1>${escapeHtml(meta.h1)}</h1>${answerHtml(meta, query)}${intro}${guideHtml(meta)}${colHtml(meta)}${methodologyHtml(meta)}${blogList}${article}${faq}${guideFooterHtml(meta)}${colFooterHtml(meta)}</main>${nav}<noscript><p>Cash Pedal's interactive calculators need JavaScript. AI assistants can use the JSON API described at <a href="/openapi.json">/openapi.json</a>.</p></noscript></div></div>`
}

// ── Registration ───────────────────────────────────────────────────────────

const allowCors = (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  next()
}

// Register after app.use('/api/', apiLimiter) so the public calculator
// endpoints share the general API rate limit.
export function registerAiSearchRoutes(app) {
  app.options(['/api/affordability', '/api/required-salary', '/api/cost-of-living', '/api/salary-equivalent', '/api/salary-breakdown', '/openapi.json'], allowCors, (_req, res) => res.sendStatus(204))

  app.get('/api/cost-of-living', allowCors, (req, res) => {
    const r = computeCostOfLiving(req.query)
    if (r.error) return res.status(400).json({ error: r.error, docs: `${SITE_URL}/openapi.json` })
    res.json(r)
  })

  app.get('/api/salary-breakdown', allowCors, (req, res) => {
    const r = computeSalaryBreakdown(req.query)
    if (r.error) return res.status(400).json({ error: r.error, docs: `${SITE_URL}/openapi.json` })
    res.json(r)
  })

  app.get('/api/salary-equivalent', allowCors, (req, res) => {
    const r = computeSalaryEquivalent(req.query)
    if (r.error) return res.status(400).json({ error: r.error, docs: `${SITE_URL}/openapi.json` })
    res.json(r)
  })

  app.get('/api/affordability', allowCors, (req, res) => {
    const r = computeAffordability(req.query)
    if (r.error) return res.status(400).json({ error: r.error, docs: `${SITE_URL}/openapi.json` })
    res.json(r)
  })

  app.get('/api/required-salary', allowCors, (req, res) => {
    const r = computeRequiredSalary(req.query)
    if (r.error) return res.status(400).json({ error: r.error, docs: `${SITE_URL}/openapi.json` })
    res.json(r)
  })

  const sendOpenApi = (_req, res) => res.json(OPENAPI)
  app.get('/openapi.json', allowCors, sendOpenApi)
  app.get('/.well-known/openapi.json', allowCors, sendOpenApi)

  const text = (type, body) => (_req, res) => {
    res.type(type).setHeader('Cache-Control', 'public, max-age=3600')
    res.send(body)
  }
  app.get('/robots.txt', text('text/plain', robotsTxt()))
  // Built per request: lastmod values arrive from the database after boot.
  app.get('/sitemap.xml', (_req, res) => {
    res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600')
    res.send(sitemapXml())
  })
  app.get('/llms.txt', text('text/plain', llmsTxt()))
  app.get(`/${INDEXNOW_KEY}.txt`, text('text/plain', INDEXNOW_KEY))
}

function guideMeta(pathname) {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/guides') return { ...GUIDES_INDEX, intro: [GUIDES_INDEX.intro], guidesIndex: true }
  const m = /^\/guides\/([a-z0-9-]+)$/.exec(path)
  const g = m && guideFromSlug(m[1])
  if (!g) return null
  return { path: g.path, title: g.title, description: g.description, h1: g.h1, faq: g.faq, guide: g }
}

function colMeta(pathname) {
  const p = costOfLivingPage(pathname) || incomePageFor(pathname)
  if (!p) return null
  const apiQuery = p.stateCode
    ? `state=${p.stateCode}${p.cityName ? `&city=${encodeURIComponent(p.cityName)}` : ''}`
    : 'state=TX&city=Austin'
  return { path: p.path, title: p.title, description: p.description, h1: p.h1, faq: p.faq, col: { ...p, apiQuery } }
}

const pageMeta = path => getRouteMeta(path, posts) || guideMeta(path) || colMeta(path)

// ── Page versions, lastmod and IndexNow ────────────────────────────────────
// On boot, each public page's rendered content is fingerprinted and compared
// with the page_versions table. A new or changed fingerprint stamps a fresh
// changed_at (the sitemap's <lastmod>) and queues the URL for IndexNow, which
// notifies Bing, Yandex, Seznam and Naver. Only changed URLs are submitted —
// IndexNow asks for exactly that, and Bing trusts sites that comply. A failed
// submission leaves the URLs queued for the next boot.
// The key is public by design — it is served at /<key>.txt to prove ownership.
export const INDEXNOW_KEY = process.env.INDEXNOW_KEY || '8d6afce8b54b1aa92a759ce022d0273e'

function pageFingerprint(path) {
  const meta = pageMeta(path)
  const rendered = meta ? `${meta.title}\n${meta.description}\n${bodyHtml(meta, {})}` : path
  return crypto.createHash('sha256').update(rendered).digest('hex')
}

async function submitIndexNow(urls) {
  const resp = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE_URL).host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls }),
    signal: AbortSignal.timeout(15000),
  })
  return resp.status
}

// Call once the database is ready. Without a database the sitemap simply
// omits lastmod for pages that have no publish date.
export async function refreshPageVersions(pool) {
  if (!pool) return
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS page_versions (
        path             TEXT PRIMARY KEY,
        content_hash     TEXT NOT NULL,
        changed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        indexnow_pending BOOLEAN NOT NULL DEFAULT TRUE
      )`)
    for (const { path, published } of publicPages()) {
      // New pages start at their publish date when they have one (blog posts)
      // or now. Existing rows are only touched when the content actually
      // changed, so changed_at stays a true edit date.
      await pool.query(
        `INSERT INTO page_versions (path, content_hash, changed_at) VALUES ($1, $2, COALESCE($3::timestamptz, NOW()))
         ON CONFLICT (path) DO UPDATE
           SET content_hash = EXCLUDED.content_hash, changed_at = NOW(), indexnow_pending = TRUE
           WHERE page_versions.content_hash <> EXCLUDED.content_hash`,
        [path, pageFingerprint(path), published || null],
      )
    }
    const { rows } = await pool.query('SELECT path, changed_at, indexnow_pending FROM page_versions')
    const live = new Set(publicPages().map(p => p.path))
    lastModified = new Map(rows.filter(r => live.has(r.path)).map(r => [r.path, new Date(r.changed_at).toISOString()]))

    const pending = rows.filter(r => r.indexnow_pending && live.has(r.path)).map(r => r.path)
    const isProduction = process.env.NODE_ENV === 'production' || process.env.RAILWAY_ENVIRONMENT
    if (!pending.length || !isProduction) return
    let status
    try {
      status = await submitIndexNow(pending.map(p => SITE_URL + p))
    } catch (err) {
      return console.warn(`[indexnow] submission error: ${err.message} — ${pending.length} URL(s) stay queued for next boot`)
    }
    if (status === 200 || status === 202) {
      await pool.query('UPDATE page_versions SET indexnow_pending = FALSE WHERE path = ANY($1)', [pending])
      console.log(`[indexnow] submitted ${pending.length} changed URL(s) (HTTP ${status})`)
    } else {
      console.warn(`[indexnow] submission failed: HTTP ${status} — ${pending.length} URL(s) stay queued for next boot`)
    }
  } catch (err) {
    console.warn('[page-versions] refresh failed:', err.message)
  }
}

// SPA fallback with per-route SEO. Returns an Express handler that serves
// dist/index.html with the route's head + pre-rendered body injected.
export function createSpaHandler(distDir) {
  let template = null
  return (req, res) => {
    if (template === null) template = readFileSync(join(distDir, 'index.html'), 'utf8')
    const meta = pageMeta(req.path)
    res.setHeader('Cache-Control', 'no-cache')
    if (!meta) {
      // Unknown path: real 404 status so crawlers don't index a soft-404,
      // while the SPA still renders its NotFound page.
      const notFound = { path: req.path, title: `Page not found | ${SITE_NAME}`, description: DEFAULT_DESCRIPTION }
      return res.status(404).type('html').send(template.replace(SEO_BLOCK, headHtml(notFound, { noindex: true })))
    }
    const html = template
      .replace(SEO_BLOCK, headHtml(meta, { noindex: meta.indexable === false }))
      .replace(EMPTY_ROOT, bodyHtml(meta, req.query))
    res.type('html').send(html)
  }
}
