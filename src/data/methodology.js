// ── Methodology, editorial policy and authorship ────────────────────────────
//
// The trust page (/methodology) plus the "updated / by / how we calculate"
// line and author record used across the content pages. Search engines hold
// money content to a high standard (who made it, from what sources, how it
// was checked, when it was updated) — this is where that lives.
//
// Pure data: rendered by src/pages/Methodology.jsx and pre-rendered by
// ai-search.js. Section shape matches the answer pages:
// { id?, heading, paragraphs?, list?, links? }.

// Bump when the content pages' figures or copy are materially revised.
export const CONTENT_UPDATED = '2026-12-29'

export const AUTHOR = {
  name: 'Noah',
  role: 'Founder, Cash Pedal',
  url: '/methodology#author',
  bio: 'Cash Pedal is built by Noah, a life-sciences validation engineer. In regulated industries, validation means proving a system does what it claims: documented requirements, traceable data sources and tests that must pass before anything ships. Cash Pedal\'s calculators are built the same way.',
}

export function formatUpdated(iso = CONTENT_UPDATED) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}

export const METHODOLOGY_SECTIONS = [
  {
    id: 'approach',
    heading: 'Our approach',
    paragraphs: [
      'Every number on Cash Pedal comes from a named public data source or a documented assumption, and the same models power the calculators, the answer pages, the articles and the public API — so a figure you read in an article matches what the calculator gives you.',
      'We treat the calculators like validated systems: each model has written assumptions (below), automated checks that must pass before a release, and a corrections log when something turns out to be wrong.',
    ],
  },
  {
    id: 'sources',
    heading: 'Data sources',
    list: [
      'Rents by bedroom count, home values and effective property tax: US Census Bureau, American Community Survey 2020–2024 5-year estimates.',
      'Regional price levels (goods, services, utilities, housing): Bureau of Economic Analysis, Regional Price Parities 2024, by state and metro area.',
      'State income tax: Tax Foundation 2026 state brackets, standard deductions and exemptions.',
      'Federal income tax: IRS 2026 brackets and standard deduction; Social Security and Medicare (FICA) rates and the 2026 wage base.',
      'Child care: MIT Living Wage Calculator, center-based care by state and metro.',
      'Fuel prices: US Energy Information Administration (live weekly state averages, with a static fallback). Electricity: OpenEI Utility Rate Database.',
      'Car insurance: calibrated to 2025 state average full-coverage premiums (Bankrate / Quadrant), scaled by vehicle value and model.',
      'Car maintenance: benchmarked to AAA "Your Driving Costs" 2024 and Consumer Reports 10-year cost data by segment.',
      'Vehicle prices and fuel economy: a make / model / year / trim database of base MSRPs (excluding destination) with EPA fuel-economy figures, validated automatically on every change.',
      'Recalls and complaints: National Highway Traffic Safety Administration (NHTSA).',
    ],
  },
  {
    id: 'calculations',
    heading: 'How the calculators work',
    list: [
      'Car affordability: the whole monthly cost of a car — loan payment plus gas, insurance, maintenance and registration — is kept at 10% (conservative, the 20/4/10 rule), 15% (comfortable) or 20% (stretch) of gross income. Defaults: 20% down, 48 months, 6.5% APR, 13,500 miles a year.',
      'Total cost of ownership: depreciation curves by segment and brand (with regional adjustments), fuel or charging, insurance, scheduled and known-issue maintenance, and state registration fees, year by year.',
      'Take-home pay: gross pay minus 2026 federal income tax after the standard deduction, FICA and state income tax. Local income taxes and pre-tax deductions are not included.',
      'Lifestyle budget: take-home pay is split into Foundation (needs), Lifestyle (wants) and Cushion (savings), starting near 50/30/20 and shifting with your priorities, age and household; rent, groceries, utilities and services are priced for your state or city.',
      '"Comfortable" salary: the lowest income at which the median rent for the home a household needs, plus groceries, utilities, health care, a car and child care, fits in the needs share of take-home pay — leaving about 30% for lifestyle and 20% for savings.',
      'Home affordability: the full cost of owning — mortgage (10% down, 30 years at 6.75%), property tax, insurance, PMI and 1% a year for upkeep — at 28% of gross income.',
      'Rent vs buy: seven years of net ownership cost (interest, taxes, insurance, upkeep, closing and selling costs, the return the down payment could have earned, minus 3% a year appreciation) against rent rising 3% a year.',
      'Salary in another city: the income that leaves the same real money after taxes and the median rent for the same home, with the remainder adjusted for local prices.',
    ],
  },
  {
    id: 'verification',
    heading: 'How results are checked',
    list: [
      'Car maintenance and ownership costs are tested against published AAA and Consumer Reports benchmarks and must agree within ±10%.',
      'The lifestyle engine is tested for consistency: budgets add up, more income never buys less, debts and roommates move results the right way, and state tax is checked against hand-calculated cases.',
      'The vehicle database is validated on every change for missing or implausible prices and checked monthly for models missing the latest model year.',
      'An automated test loads every page and public API endpoint of the live site every hour and opens an issue if anything fails.',
    ],
  },
  {
    id: 'limitations',
    heading: 'Limitations',
    paragraphs: [
      'Results are estimates for planning and comparison, not financial, tax or legal advice. Your insurance premium, loan rate, local taxes and prices will differ from area averages; census figures describe existing leases and owners, and new-lease asking rents usually run higher. Use the calculators to understand your options, then confirm with real quotes.',
    ],
  },
  {
    id: 'editorial',
    heading: 'Editorial policy',
    list: [
      'Calculator results, rankings and articles are never influenced by advertisers, lenders, dealers or affiliates. Nobody pays to appear in or change them.',
      'Some links on the Resources page are affiliate links; they are kept separate from the calculators and the data pages.',
      'Articles state their assumptions and data sources, and quote figures produced by the same models as the calculators.',
      'Tax tables are updated each tax year; Census and BEA figures when new releases come out; the vehicle database as new model years arrive.',
    ],
  },
  {
    id: 'corrections',
    heading: 'Corrections',
    paragraphs: [
      'When we find an error, we fix it, re-run the affected numbers and note it here.',
    ],
    list: [
      'December 2026 — State income tax for Iowa, Kentucky, Louisiana and Ohio was understated (calculated as zero) because of how a source table listed their 0% tax bands. Fixed, with automated checks added; affected take-home pay, comfortable-salary and budget figures were recalculated.',
    ],
    links: [{ href: 'mailto:support@cashpedal.io', label: 'Report an error: support@cashpedal.io' }],
  },
  {
    id: 'author',
    heading: 'Who builds Cash Pedal',
    paragraphs: [AUTHOR.bio],
    links: [{ href: '/about', label: 'About Cash Pedal' }],
  },
]
