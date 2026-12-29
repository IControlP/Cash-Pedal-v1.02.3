// ── Per-route SEO / AI-search metadata ──────────────────────────────────────
//
// Single source of truth for page titles, descriptions, and the plain-HTML
// summary that server.js renders into each page before React loads. AI
// crawlers (GPTBot, ClaudeBot, PerplexityBot, …) and many search bots do not
// run JavaScript, so without this every route looked like an empty <div>.
//
// Used by:
//   • server.js   — injects <title>, meta, canonical, JSON-LD and the summary
//                   into dist/index.html per request; builds /sitemap.xml
//   • RouteMeta   — keeps document.title / description in sync on client-side
//                   navigation
//
// Keep this file free of browser-only APIs and Vite-only imports so Node can
// import it directly.

export const SITE_URL = 'https://cashpedal.io'
export const SITE_NAME = 'Cash Pedal'
export const DEFAULT_DESCRIPTION =
  'Free car affordability calculators: how much car you can afford on your salary, the salary a car needs, and its true cost to own.'

// `indexable: false` keeps a route out of the sitemap and adds noindex.
export const ROUTE_META = {
  '/': {
    title: 'Cash Pedal — How Much Car Can I Afford? Free Car Cost Calculators',
    description: DEFAULT_DESCRIPTION,
    h1: 'Know the true cost of owning any vehicle before you sign',
    intro: [
      'Cash Pedal is a free vehicle financial toolkit. It answers the questions car buyers actually ask: how much car can I afford on my salary, what salary do I need for a specific car, and what will a car really cost to own once fuel, insurance, maintenance, registration and depreciation are added in.',
      'Estimates are state-aware (insurance, fuel prices and registration fees vary by state) and cover more than 50 brands and thousands of make/model/year/trim combinations.',
    ],
    priority: '1.0',
  },
  '/lifestyle': {
    title: 'What Lifestyle Can I Afford? Budget Calculator | Cash Pedal',
    description:
      'Enter your income, state and household, share your priorities, and see the home, neighborhoods, dining and car your budget can support.',
    h1: 'See the life your income can build',
    intro: [
      'The Cash Pedal lifestyle calculator turns your income, age range, state, household and existing debt into three budget pillars: Foundation (housing, bills, groceries, car and debt), Lifestyle (dining, travel and fun) and Cushion (savings and safety net).',
      'A short priorities survey then shows what those pillars can buy: whether renting or buying fits, which neighborhood types suit you, how often you can eat out, and what car tier fits. Singles can compare living alone with roommates; couples use a joint income.',
    ],
    faq: [
      ['What are the three budget pillars?',
        'Foundation covers needs and fixed costs including housing and existing debt payments, Lifestyle covers dining, travel and entertainment, and Cushion covers savings and your safety net. The baseline split is roughly 50/30/20 and shifts with your priorities, age and household.'],
      ['Should I rent or buy?',
        'The calculator estimates the home price your budget supports, the down payment needed and the 7-year net cost of owning versus renting, then tells you whether buying fits now, soon, or whether renting keeps more money in your pocket.'],
    ],
    priority: '0.9',
    calculator: true,
  },
  '/money-values': {
    title: 'Money Values Assessment: What Do You Love Spending On? | Cash Pedal',
    description:
      'A short money-personality quiz that finds the spending categories you value most, then builds a budget around them from your income and state.',
    h1: 'What do you actually love spending on?',
    intro: [
      'The Cash Pedal Money Values Assessment asks 30 quick questions about how you like to spend, save and live, then places you on four money dimensions (now vs later, experiences vs things, shared vs independent, convenience vs do-it-yourself) and one of 16 money personalities.',
      'Twelve spending categories are ranked into love, like and cut tiers. Add your income, state and household and the assessment builds a values-based monthly budget: fixed costs, guilt-free rich-life spending split by your values, and savings for future you.',
    ],
    priority: '0.7',
    indexable: false, // beta: keep out of the sitemap and search results until launch
  },
  '/affordability': {
    title: 'How Much Car Can I Afford? Car Affordability Calculator | Cash Pedal',
    description:
      'Enter your salary to see the car price you can afford, with payment, gas, insurance, maintenance and registration included. Free and state-specific.',
    h1: 'How much car can I afford?',
    intro: [
      'Enter your gross annual salary and Cash Pedal works backwards to the vehicle price you can afford. Unlike calculators that only look at the loan payment, the budget includes the full monthly cost of ownership: payment, fuel, insurance, maintenance and registration for your state.',
      'Three budgets are shown. Conservative keeps total car costs at 10% of gross income, comfortable at 15%, and stretch (aggressive) at 20%. Default assumptions are 20% down, a 48-month loan at 6.5% APR and 13,500 miles a year; all are adjustable, and a lease mode is available.',
      'Tip: you can link straight to a result, e.g. /affordability?salary=75000 (add &mode=lease for leasing).',
    ],
    faq: [
      ['How much of my income should go to a car?',
        'A widely used guideline is to keep total transportation costs — payment, insurance, fuel and upkeep — between 10% and 15% of gross income. Cash Pedal shows budgets at 10% (conservative), 15% (comfortable) and 20% (stretch).'],
      ['What is the 20/4/10 rule for buying a car?',
        'Put at least 20% down, finance for no more than 4 years (48 months), and keep total monthly vehicle costs under 10% of gross income. Cash Pedal\'s conservative budget follows this rule by default.'],
      ['Does the affordability estimate include insurance and gas?',
        'Yes. The budget subtracts estimated monthly fuel, insurance, maintenance and registration (state-specific when you choose a state) before solving for the price you can finance.'],
    ],
    priority: '0.9',
    calculator: true,
  },
  '/salary': {
    title: 'What Salary Do I Need for This Car? Salary Calculator | Cash Pedal',
    description:
      'Enter a car\'s price to see the salary needed to afford it, based on the full monthly cost of ownership and the 20/4/10 rule. Buy or lease.',
    h1: 'What salary do I need to afford this car?',
    intro: [
      'Enter a vehicle price and Cash Pedal calculates the monthly payment plus fuel, insurance, maintenance and registration, then shows the gross annual salary needed to keep that total at 10% (conservative), 15% (comfortable) or 20% (stretch) of income.',
      'Pick a specific make, model, year and trim for vehicle-specific fuel economy, insurance and maintenance estimates. Link straight to a result with /salary?price=35000.',
    ],
    faq: [
      ['What salary do I need for a $40,000 car?',
        'With 20% down, a 48-month loan at 6.5% APR and typical operating costs, a $40,000 car costs roughly $1,225 a month all-in. Keeping that under 15% of gross income takes a salary of about $98,000; under 10% (the 20/4/10 rule) about $147,000. Use the calculator for your state and terms.'],
      ['Is it better to lease or buy?',
        'Leasing lowers the monthly payment but you never build equity; buying costs more per month during the loan but is usually cheaper over 5+ years. The salary calculator has a lease mode so you can compare both.'],
    ],
    priority: '0.9',
    calculator: true,
  },
  '/tco': {
    title: 'True Cost of Car Ownership Calculator (TCO) | Cash Pedal',
    description:
      'Estimate the true cost of owning any car — depreciation, financing, fuel, insurance, maintenance and registration — for your state.',
    h1: 'True cost of ownership calculator',
    intro: [
      'Pick a make, model and year and get a guided total-cost-of-ownership (TCO) estimate covering depreciation, financing, fuel or charging, insurance, scheduled maintenance, known model issues and state registration fees.',
      'Depreciation is regionally adjusted (truck country, sun/snow belt, EV-friendly states) and maintenance is benchmarked against AAA and Consumer Reports data.',
    ],
    priority: '0.9',
    calculator: true,
  },
  '/tco-full': {
    title: 'Full Car Cost & Loan Calculator — Year-by-Year TCO | Cash Pedal',
    description:
      'Year-by-year car cost and auto loan calculator: depreciation, interest, fuel, insurance, maintenance and resale value for new and used cars.',
    h1: 'Full TCO and auto loan calculator',
    intro: [
      'The full calculator breaks down every cost of owning a specific vehicle year by year: purchase and financing, interest, depreciation and resale value, fuel or electricity, insurance, maintenance and repairs, and registration.',
    ],
    priority: '0.8',
    calculator: true,
  },
  '/compare': {
    title: 'Compare Car Ownership Costs Side by Side | Cash Pedal',
    description:
      'Compare up to five vehicles side by side on total cost of ownership, monthly cost, depreciation, fuel, insurance and maintenance.',
    h1: 'Compare vehicles side by side',
    intro: [
      'Add up to five vehicles and compare their total cost of ownership, monthly cost and each cost category side by side to see which car is really cheaper to own.',
    ],
    priority: '0.8',
    calculator: true,
  },
  '/survey': {
    title: 'What Car Should I Buy? Vehicle Type Quiz | Cash Pedal',
    description: 'Answer a short quiz about your lifestyle, budget and driving habits to find the vehicle type that fits you best.',
    h1: 'What type of car fits you?',
    intro: ['A short quiz that matches your lifestyle, budget and driving habits to a vehicle type, then links you to cars in that category you can afford.'],
    priority: '0.6',
  },
  '/checklist': {
    title: 'Used Car Buying & Maintenance Checklist by Mileage | Cash Pedal',
    description: 'A used-car maintenance audit: what service should already have been done at the car\'s mileage, and what is coming due soon.',
    h1: 'Used car buying checklist',
    intro: ['Enter a used car\'s mileage to see which maintenance items should already be done and which are coming due, so you can negotiate or walk away before you buy.'],
    priority: '0.7',
  },
  '/market': {
    title: 'Most-Searched Cars by State — Car Shopping Trends | Cash Pedal',
    description: 'The vehicles car shoppers are researching most, nationally and in each US state, based on Cash Pedal searches over the last 90 days.',
    h1: 'Most-searched vehicles',
    intro: ['Rankings of the makes and models shoppers research most on Cash Pedal, nationally and by state, counted by distinct visitors over a rolling 90-day window.'],
    priority: '0.6',
  },
  '/wheelzard': {
    title: 'Wheel-Zard — AI Car Buying Assistant | Cash Pedal',
    description: 'Ask Wheel-Zard, Cash Pedal\'s AI car-buying assistant, about financing, negotiating, leasing and choosing a vehicle.',
    h1: 'Wheel-Zard AI car advisor',
    intro: ['An AI chat assistant for car-buying questions: financing, negotiation, leasing versus buying, and choosing the right vehicle.'],
    priority: '0.5',
  },
  '/resources': {
    title: 'Car Buying Resources | Cash Pedal',
    description: 'Hand-picked resources for car buyers: financing, insurance, vehicle history and pricing tools.',
    h1: 'Car buying resources',
    intro: ['Hand-picked tools and services for financing, insuring and researching a vehicle.'],
    priority: '0.4',
  },
  '/blog': {
    title: 'Car Money Blog | Cash Pedal',
    description: 'Articles on car budgeting, the real cost of vehicle ownership and smarter car buying.',
    h1: 'Cash Pedal blog',
    intro: ['Articles on budgeting for a car, the hidden costs of ownership and buying smarter.'],
    priority: '0.6',
  },
  // ── Calculator landing pages (named for what people search) ──────────────
  // Each has a quick estimator and hands off, pre-filled, to the full tool.
  // `landing` names the estimator in src/pages/CalculatorLanding.jsx.
  '/take-home-pay-calculator': {
    title: 'Take-Home Pay Calculator 2026: Salary After Taxes | Cash Pedal',
    description:
      'Free take-home pay calculator: enter your salary and state to see your pay after 2026 federal, FICA and state income tax, per year, month and hour.',
    h1: 'Take-home pay calculator',
    intro: [
      'Enter your salary and state to see what actually reaches your bank account after 2026 federal income tax, Social Security and Medicare (FICA) and state income tax — per year, month, paycheck and hour.',
      'Then see what that paycheck can buy: the full Cash Pedal lifestyle calculator turns your take-home pay into a budget for rent or a home, dining, travel, savings and a car.',
    ],
    faq: [
      ['How is take-home pay calculated?',
        'Gross salary minus federal income tax (after the 2026 standard deduction), Social Security (6.2% up to the wage base), Medicare (1.45%) and state income tax where it applies. Pre-tax deductions such as 401(k) contributions and health premiums lower it further.'],
      ['Which states have no income tax on wages?',
        'Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington and Wyoming do not tax wage income.'],
      ['Does this include local or city income taxes?',
        'No. Some cities and counties (for example New York City and many in Ohio and Pennsylvania) add a local income tax, which would lower take-home pay further.'],
    ],
    priority: '0.9',
    calculator: true,
    landing: 'take-home',
  },
  '/rent-affordability-calculator': {
    title: 'Rent Affordability Calculator: What Rent Can I Afford? | Cash Pedal',
    description:
      'Free rent calculator: how much rent you can afford on your salary under the 30% rule, a take-home budget and the landlord 40x rule, with local rents.',
    h1: 'How much rent can I afford?',
    intro: [
      'Enter your salary and where you live. The calculator shows the most rent you can afford under the 30% rule, a more comfortable 25%-of-take-home budget, and the landlord 40x income rule, then compares them with the median one-bedroom rent in your state or city (Census ACS).',
      'Open the full lifestyle calculator to see which neighborhoods fit, whether a roommate helps, and what is left for everything else.',
    ],
    faq: [
      ['What is the 30% rule for rent?',
        'Keep rent plus utilities at or below 30% of gross monthly income. On a $60,000 salary that is $1,500 a month.'],
      ['What is the 40x rent rule?',
        'Many landlords require annual gross income of at least 40 times the monthly rent: a $1,500 apartment needs $60,000 a year.'],
      ['Should I budget rent from gross or take-home pay?',
        'Landlords and the 30% rule use gross income. Budgeting 25% of take-home pay leaves more room for savings, debt and other costs.'],
    ],
    priority: '0.9',
    calculator: true,
    landing: 'rent',
  },
  '/house-affordability-calculator': {
    title: 'House Affordability Calculator by Salary & State | Cash Pedal',
    description:
      'How much house can I afford? Enter your salary and state for the home price lenders may approve and the price you can comfortably own, upkeep included.',
    h1: 'How much house can I afford?',
    intro: [
      'Enter your salary and state. The calculator applies the 28% housing rule twice: the way lenders count it (mortgage, property tax, insurance and PMI) and the way owners live it (plus about 1% a year for upkeep), using your state\'s effective property tax rate, 10% down and a 30-year mortgage at 6.75%.',
      'The full lifestyle calculator then compares buying with renting where you live and estimates how long it takes to save the down payment.',
    ],
    faq: [
      ['What is the 28/36 rule?',
        'Keep housing costs at or below 28% of gross monthly income and all debt payments at or below 36%.'],
      ['Why is the comfortable price lower than what a lender approves?',
        'Lenders count principal, interest, taxes and insurance. Owners also pay for maintenance and repairs, roughly 1% of the home\'s value a year, so including it gives a more honest budget.'],
      ['How much cash do I need to buy a home?',
        'With 10% down, plan on about 13% of the price: the down payment plus roughly 3% in closing costs.'],
    ],
    priority: '0.9',
    calculator: true,
    landing: 'house',
  },
  '/cost-of-living-calculator': {
    title: 'Cost of Living Calculator: Compare Salaries by City | Cash Pedal',
    description:
      'Compare cost of living between US cities: see the salary you need in a new city to keep the same buying power after taxes, rent and local prices.',
    h1: 'Cost of living calculator',
    intro: [
      'Moving or weighing a job offer? Enter your salary, where you live now and where you might go. The calculator finds the salary with the same buying power in the new city after federal, FICA and state income tax, the median rent for the same home, and local prices (BEA regional price parities). It covers every state and 381 cities.',
      'The full lifestyle calculator then shows how the move changes your whole budget: housing, dining, travel, savings and car.',
    ],
    faq: [
      ['How do you compare cost of living between cities?',
        'Compare what is left after income taxes and rent for the same size home, then adjust the rest for each area\'s prices of goods and services.'],
      ['Why does rent matter so much?',
        'Housing is the biggest difference between cities. Two cities with similar grocery and gas prices can differ by thousands of dollars a year in rent.'],
    ],
    priority: '0.9',
    calculator: true,
    landing: 'col',
  },
  '/car-affordability-calculator': {
    title: 'Car Affordability Calculator: How Much Car Can I Afford? | Cash Pedal',
    description:
      'How much car can I afford? Enter your salary and state for the car price that fits once gas, insurance, maintenance and registration are included.',
    h1: 'How much car can I afford?',
    intro: [
      'Enter your salary and state. Unlike payment-only calculators, this one budgets the whole cost of owning a car — loan payment, gas, insurance, maintenance and registration for your state — at 10% (conservative, the 20/4/10 rule), 15% (comfortable) and 20% (stretch) of gross income, with 20% down over 48 months at 6.5%.',
      'Open the full car calculator to see current models that fit your budget and compare buying with leasing.',
    ],
    faq: [
      ['What is the 20/4/10 rule?',
        'Put at least 20% down, finance for no more than 4 years, and keep total vehicle costs under 10% of gross income.'],
      ['Should gas and insurance count toward my car budget?',
        'Yes. They often add $300–$500 a month, so a payment-only budget overstates how much car you can afford.'],
    ],
    priority: '0.9',
    calculator: true,
    landing: 'car',
  },
  '/methodology': {
    title: 'How Cash Pedal Calculates: Methodology & Data Sources | Cash Pedal',
    description:
      'How Cash Pedal\'s calculators and rankings work: data sources, formulas and assumptions, how results are verified, our editorial policy and who builds it.',
    h1: 'How Cash Pedal calculates',
    intro: [],
    priority: '0.6',
    methodology: true,
  },
  '/about': {
    title: 'About Cash Pedal',
    description: 'Cash Pedal helps car buyers understand the true cost of vehicle ownership before they sign.',
    h1: 'About Cash Pedal',
    intro: ['Cash Pedal was built to help car buyers see the full cost of a vehicle — not just the monthly payment — before they commit.'],
    priority: '0.5',
  },
  '/subscribe': {
    title: 'Cash Pedal Pro',
    description: 'Unlock Pro features: vehicle-specific cost breakdowns, local market values and multi-year projections.',
    h1: 'Cash Pedal Pro',
    intro: ['Pro unlocks vehicle-specific maintenance, local market values and detailed multi-year projections across the calculators.'],
    priority: '0.5',
  },
  '/privacy': {
    title: 'Privacy Policy | Cash Pedal',
    description: 'How Cash Pedal collects, uses and protects your data.',
    h1: 'Privacy policy',
    intro: [],
    priority: '0.2',
  },
  '/terms': {
    title: 'Terms of Service | Cash Pedal',
    description: 'Terms of service for using Cash Pedal.',
    h1: 'Terms of service',
    intro: [],
    priority: '0.2',
  },
}

// Featured links rendered in every pre-rendered page so crawlers can discover
// the main tools from anywhere.
export const PRIMARY_TOOLS = [
  ['/take-home-pay-calculator', 'Take-home pay calculator'],
  ['/rent-affordability-calculator', 'Rent affordability calculator'],
  ['/house-affordability-calculator', 'House affordability calculator'],
  ['/cost-of-living-calculator', 'Cost of living calculator'],
  ['/car-affordability-calculator', 'Car affordability calculator'],
  ['/lifestyle', 'What lifestyle can I afford?'],
  ['/affordability', 'How much car can I afford?'],
  ['/salary', 'What salary do I need for a car?'],
  ['/tco', 'True cost of ownership calculator'],
  ['/guides', 'Affordability guides by salary & price'],
  ['/cost-of-living', 'Salary needed to live comfortably, by city'],
  ['/income', 'Salaries after taxes, and what they afford'],
  ['/compare', 'Compare vehicles'],
  ['/checklist', 'Used car checklist'],
  ['/blog', 'Blog'],
]

export function getRouteMeta(pathname, posts = []) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (ROUTE_META[path]) return { path, ...ROUTE_META[path] }
  const m = path.match(/^\/blog\/([a-z0-9-]+)$/i)
  if (m) {
    const post = posts.find(p => p.slug === m[1])
    if (post) {
      return {
        path,
        title: `${post.title} | Cash Pedal`,
        description: post.description || post.excerpt,
        h1: post.title,
        intro: [post.excerpt],
        post,
        faq: post.faq,
        priority: '0.6',
      }
    }
  }
  return null
}
