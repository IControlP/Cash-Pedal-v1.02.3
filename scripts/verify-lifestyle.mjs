// Sanity harness for the lifestyle engine (runs in CI alongside verify-tco.mjs).
import { computeLifestyle, areaRow, hasArea, takeHome, stateIncomeTax, childcareMonthly, cheapCarInsuranceFactor, STATES, debtPayoffGain, costCenters, compareScenarios, equivalentIncome } from '../src/utils/lifestyle.js'

let failures = 0
const check = (name, ok, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`)
  if (!ok) failures++
}

const base = { incomes: [75000], age: '25-34', state: 'TX', married: false, children: 0, roommates: 0, debtMonthly: 0, savedForHome: 0 }
const profiles = {
  single75: base,
  single45roommates: { ...base, incomes: [45000], roommates: 2, state: 'CA' },
  couple160kids: { ...base, incomes: [90000, 70000], married: true, children: 2, state: 'WA', age: '35-44' },
  lowIncomeDebt: { ...base, incomes: [38000], debtMonthly: 450, state: 'NY' },
  highEarner: { ...base, incomes: [260000], state: 'CA', age: '45-54', savedForHome: 150000 },
}

check('51 jurisdictions', Object.keys(STATES).length === 51)
// Flat-tax states whose source table carried a stray $0 bracket (and Ohio's
// out-of-order 0% band) must still be taxed.
for (const [st, lo, hi] of [['IA', 3000, 3800], ['KY', 3000, 3500], ['LA', 2500, 3000], ['OH', 1800, 2100]]) {
  const t = stateIncomeTax(100000, st, false, 0)
  check(`${st} taxes $100k wages`, t > lo && t < hi, `$${Math.round(t)}`)
}
check('NJ tax on $2M is positive and below the top rate', (() => { const t = stateIncomeTax(2e6, 'NJ', false, 0); return t > 0 && t < 2e6 * 0.1075 })())
for (const [c, s] of Object.entries(STATES)) {
  if (!(s.rent[1] > 400 && s.rent[3] >= s.rent[1] * 0.9 && s.medianHome > 80000 && s.propTaxPct > 0.1 && s.rpp.all > 70 && s.rpp.other > 70)) check(`state data sane ${c}`, false)
}

const th = takeHome([75000], 'TX', false, 0)
check('TX single $75k take-home 4,900–5,400/mo', th.monthly > 4900 && th.monthly < 5400, `${th.monthly}`)

for (const [name, p] of Object.entries(profiles)) {
  const r = computeLifestyle(p)
  const sum = r.pillars.foundation + r.pillars.lifestyle + r.pillars.cushion
  check(`${name}: pillars sum to take-home`, Math.abs(sum - r.tax.monthly) <= 3, `${sum} vs ${r.tax.monthly}`)
  check(`${name}: percents sum to 100`, Math.abs(r.pillars.percents.foundation + r.pillars.percents.lifestyle + r.pillars.percents.cushion - 100) < 1e-6)
  check(`${name}: finite outputs`, Number.isFinite(r.car.maxPrice) && Number.isFinite(r.housing.maxPrice) && Number.isFinite(r.lifestyle.total))
  console.log('   ', JSON.stringify({ pillars: r.pillars, housing: [r.housing.verdict, r.housing.maxPrice], best: r.best, car: [r.car.tier, r.car.maxPrice], dining: r.lifestyle.mealsOutPerPersonPerWeek }))
}

// Area types: every state has a metro row; rural is cheaper than metro wherever it exists.
let areasOk = true, ruralCheaper = true
for (const st of Object.keys(STATES)) {
  if (!areaRow(st, 'metro')) areasOk = false
  if (!hasArea(st, 'rural')) continue
  const p = { ...base, state: st }
  const m = computeLifestyle({ ...p, city: areaRow(st, 'metro') })
  const r = computeLifestyle({ ...p, city: areaRow(st, 'rural') })
  // Compare like for like: the same neighborhood type must rent for less (the
  // engine may legitimately pick a nicer type when rent is cheaper).
  if (!r.neighborhoods.every((t, i) => t.rent <= m.neighborhoods[i].rent)) { ruralCheaper = false; console.log('   rural not cheaper:', st) }
  const sum = r.pillars.foundation + r.pillars.lifestyle + r.pillars.cushion
  if (Math.abs(sum - r.tax.monthly) > 3) areasOk = false
}
check('area rows: metro for every state, rural pillars sum to take-home', areasOk)
check('rural rent ≤ metro rent for every neighborhood type, in every state with a rural portion', ruralCheaper)

// Monotonic: more salary never reduces the buyable home price or car tier.
let prevH = -1, prevC = -1, mono = true
for (let s = 40000; s <= 300000; s += 20000) {
  const r = computeLifestyle({ ...base, incomes: [s] })
  if (r.housing.maxPrice < prevH || r.car.maxPrice < prevC) mono = false
  prevH = r.housing.maxPrice; prevC = r.car.maxPrice
}
check('salary monotonic (home price, car price)', mono)

// Debt must shrink housing budget; paying it off must show a gain.
const noDebt = computeLifestyle({ ...profiles.lowIncomeDebt, debtMonthly: 0 })
const debt = computeLifestyle(profiles.lowIncomeDebt)
check('debt reduces lifestyle+cushion', debt.pillars.lifestyle + debt.pillars.cushion < noDebt.pillars.lifestyle + noDebt.pillars.cushion)
check('debt payoff frees the debt payment', Math.abs(debtPayoffGain(profiles.lowIncomeDebt).monthly - 450) <= 5, `${debtPayoffGain(profiles.lowIncomeDebt).monthly}`)

// Roommates lower the per-person rent.
const own = computeLifestyle({ ...profiles.single45roommates, roommates: 0 })
const room = computeLifestyle(profiles.single45roommates)
check('roommates lower rent', room.foundation.housing < own.foundation.housing, `${room.foundation.housing} < ${own.foundation.housing}`)

// Priorities move pillars the right way.
const foodie = computeLifestyle(base, { dining: 5, travel: 5 })
const saver = computeLifestyle(base, { cushion: 5 })
const neutral = computeLifestyle(base)
check('foodie gets more lifestyle', foodie.pillars.percents.lifestyle > neutral.pillars.percents.lifestyle)
check('saver gets more cushion', saver.pillars.percents.cushion > neutral.pillars.percents.cushion)

// Cost centers add up to the three pillars.
{
  const r = computeLifestyle(profiles.couple160kids)
  const cc = costCenters(r)
  const sum = cc.reduce((a, c) => a + c.amount, 0)
  check('cost centers sum to take-home', Math.abs(sum - r.tax.monthly) <= 12, `${sum} vs ${r.tax.monthly}`)
}

// Scenarios: a raise helps, an equivalent income in a pricier state is higher.
{
  const up = compareScenarios(base, { incomes: [100000] })
  check('raise increases discretionary money', up.discretionaryDelta > 0)
  const need = equivalentIncome({ ...base, state: 'TX' }, 'CA')
  check('CA needs more income than TX for the same life', need.income > 75000, `${need.income}`)
  const back = equivalentIncome({ ...base, state: 'CA' }, 'TX')
  check('TX needs less income than CA for the same life', back.income < 75000, `${back.income}`)
}

// State income tax against hand-checkable cases (2026 Tax Foundation table).
{
  check('TX/FL/WA have no wage tax', stateIncomeTax(100000, 'TX', false) === 0 && stateIncomeTax(100000, 'FL', false) === 0 && stateIncomeTax(100000, 'WA', false) === 0)
  check('PA flat 3.07%', Math.abs(stateIncomeTax(100000, 'PA', false) - 3070) < 1, `${stateIncomeTax(100000, 'PA', false)}`)
  check('CO flat 4.4% after std deduction', Math.abs(stateIncomeTax(100000, 'CO', false) - 0.044 * (100000 - 16100)) < 5, `${stateIncomeTax(100000, 'CO', false)}`)
  const ca = stateIncomeTax(100000, 'CA', false), ny = stateIncomeTax(100000, 'NY', false)
  check('CA $100k single in 3k–7k', ca > 3000 && ca < 7000, `${ca}`)
  check('NY $100k single in 4k–6.5k', ny > 4000 && ny < 6500, `${ny}`)
  check('state tax rises with income', ['CA', 'NY', 'OR', 'MA'].every(s => stateIncomeTax(200000, s, false) > stateIncomeTax(100000, s, false)))
  check('kids never raise state tax', stateIncomeTax(100000, 'AL', true, 0) >= stateIncomeTax(100000, 'AL', true, 2))
}

// Child care: daycare for under-6s costs far more than school-age care, and more kids cost more.
{
  const den = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/data/lifestyleCities.json', import.meta.url), 'utf8')).cities.find(c => c.id === 'CO|Denver')
  const kid = (n, u) => computeLifestyle({ ...base, incomes: [90000, 70000], married: true, state: 'CO', city: den, children: n, childrenUnder6: u }).foundation.childcare
  check('Denver 1 child in daycare ≈ $1,500–2,000/mo', kid(1, 1) > 1500 && kid(1, 1) < 2000, `${kid(1, 1)}`)
  check('daycare costs more than school-age care', kid(2, 2) > kid(2, 0) * 2)
  check('more children cost more', kid(2, 2) > kid(1, 1) && kid(3, 3) > kid(2, 2))
  check('no children, no child care', kid(0, 0) === 0)
  check('childcareMonthly(null) falls back', childcareMonthly(null, 1, 0) === null)
  check('cheap-car insurance factor ramps 0.6 → 1', cheapCarInsuranceFactor(5000) === 0.6 && cheapCarInsuranceFactor(15000) === 1 && cheapCarInsuranceFactor(11500) > 0.6)
  const den55 = computeLifestyle({ ...base, incomes: [55000], state: 'CO', city: den })
  check('Denver $55k single gets a car tier, not car-light', den55.car.maxPrice > 0, `${den55.car.tier} ${den55.car.maxPrice}`)
}

// City data: structure, and cities move results in the right direction.
{
  const { cities } = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/data/lifestyleCities.json', import.meta.url), 'utf8'))
  check('city table has 300+ cities', cities.length >= 300, `${cities.length}`)
  check('every state has a city', Object.keys(STATES).every(c => cities.some(x => x.state === c)))
  const bad = cities.filter(c => !(c.rent[1] > 300 && c.rent[3] > 300 && c.medianHome > 40000 && c.propTaxPct > 0.05 && c.propTaxPct < 4))
  check('city rows sane', bad.length === 0, bad.map(c => c.id).join(', '))
  const city = id => cities.find(c => c.id === id)
  const sf = computeLifestyle({ ...base, state: 'CA', city: city('CA|San Francisco') })
  const fresno = computeLifestyle({ ...base, state: 'CA', city: city('CA|Fresno') })
  const stateOnly = computeLifestyle({ ...base, state: 'CA' })
  check('San Francisco rent > Fresno rent', sf.neighborhoods[1].rent > fresno.neighborhoods[1].rent, `${sf.neighborhoods[1].rent} vs ${fresno.neighborhoods[1].rent}`)
  check('San Francisco homes cost more than state average', sf.neighborhoods[1].typicalPrice > stateOnly.neighborhoods[1].typicalPrice)
  check('city of another state is ignored', computeLifestyle({ ...base, state: 'TX', city: city('CA|Fresno') }).neighborhoods[0].rent === computeLifestyle(base).neighborhoods[0].rent)
  const austin = equivalentIncome({ ...base, state: 'TX' }, 'CA', undefined, city('CA|San Francisco'))
  const fresnoNeed = equivalentIncome({ ...base, state: 'TX' }, 'CA', undefined, city('CA|Fresno'))
  check('SF needs more income than Fresno to keep the same life', austin.income > fresnoNeed.income, `${austin.income} vs ${fresnoNeed.income}`)
}

process.exit(failures ? 1 : 0)
