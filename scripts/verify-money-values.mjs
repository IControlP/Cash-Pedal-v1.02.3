// Sanity harness for the Money Values Assessment engine.
// Checks: data integrity, scoring bounds, that a "pure" answer pattern surfaces
// the intended category/archetype, and that the budget re-split conserves money.
import { QUESTIONS, CATEGORIES, CATEGORY_KEYS, DIMENSIONS, ARCHETYPES } from '../src/data/moneyValuesQuiz.js'
import { assess, scoreAnswers, valuesBudget, defaultTiers, valuesPriorities, splitLifestyle, valuesFromAnswers, validDeepAnswers } from '../src/utils/moneyValues.js'
import { DEEP_QUESTIONS, MINDSET_KEYS, TRIGGERS, DEFAULT_PREFS } from '../src/data/moneyValuesDeep.js'
import { fixedCostPlan, listingArea, LISTING_SITES } from '../src/utils/fixedCostPlan.js'
import { computeLifestyle } from '../src/utils/lifestyle.js'

let failures = 0
const check = (name, ok, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`)
  if (!ok) failures++
}

// ── Data integrity ──
const disc = CATEGORIES.filter(c => c.discretionary)
check('discretionary typical shares sum to 1', Math.abs(disc.reduce((a, c) => a + c.typicalShare, 0) - 1) < 1e-9)
check('16 archetypes, one per code', Object.keys(ARCHETYPES).length === 16)
const letters = DIMENSIONS.map(d => [d.neg.letter, d.pos.letter])
for (const code of Object.keys(ARCHETYPES)) {
  if (![...code].every((ch, i) => letters[i].includes(ch))) check(`archetype code valid ${code}`, false)
}
let badKey = false
for (const q of QUESTIONS) {
  for (const p of q.type === 'likert' ? [q] : q.options) {
    for (const k of Object.keys(p.weights ?? {})) if (!CATEGORY_KEYS.includes(k)) badKey = k
    for (const k of Object.keys(p.dims ?? {})) if (!DIMENSIONS.some(d => d.key === k)) badKey = k
  }
}
check('all question weights reference known categories/dims', !badKey, badKey || '')
const coverage = Object.fromEntries(CATEGORY_KEYS.map(k => [k, 0]))
for (const q of QUESTIONS) for (const p of q.type === 'likert' ? [q] : q.options) for (const k of Object.keys(p.weights ?? {})) coverage[k]++
check('every category measured by ≥3 items', Object.values(coverage).every(n => n >= 3), JSON.stringify(coverage))

// ── Scoring bounds ──
const neutral = QUESTIONS.map(q => (q.type === 'likert' ? 3 : 0))
const s0 = scoreAnswers(neutral)
check('scores within 0..1', Object.values(s0.scores).every(v => v >= 0 && v <= 1))
check('dims within -1..1', Object.values(s0.dims).every(v => v >= -1 && v <= 1))
const empty = scoreAnswers([])
check('no answers → zero scores, no NaN', Object.values(empty.scores).every(v => v === 0) && Object.values(empty.dims).every(v => v === 0))

// "Pure" respondent: agrees with any item that loads on `cat`, disagrees otherwise,
// and picks the option loading most on `cat`.
function pureFor(cat) {
  return QUESTIONS.map(q => {
    if (q.type === 'likert') return (q.weights?.[cat] ?? 0) > 0 ? 5 : 1
    let best = 0, bestW = -1
    q.options.forEach((o, i) => { const w = o.weights?.[cat] ?? 0; if (w > bestW) { bestW = w; best = i } })
    return best
  })
}
for (const cat of CATEGORY_KEYS) {
  const r = assess(pureFor(cat))
  check(`pure "${cat}" respondent ranks it #1`, r.ranked[0].key === cat, `top: ${r.ranked.slice(0, 3).map(c => `${c.key}=${c.score.toFixed(2)}`).join(' ')}`)
}

// Archetype sanity: a savings-first DIYer reads as Later + DIY.
const saver = assess(pureFor('security'))
check('savings-first respondent is Later + DIY', saver.archetype.code[0] === 'L' && saver.archetype.code[3] === 'D', saver.archetype.code)
const traveler = assess(pureFor('travel'))
check('travel-first respondent is Experiences', traveler.archetype.code[1] === 'E', traveler.archetype.code)

// ── Budget ──
const base = { incomes: [75000], age: '25-34', state: 'TX', married: false, children: 0, roommates: 0, debtMonthly: 0, savedForHome: 0 }
for (const cat of ['travel', 'dining', 'security', 'car']) {
  const a = assess(pureFor(cat))
  const b = valuesBudget(base, a.scores, a.tiers)
  const sum = b.spending.reduce((x, s) => x + s.amount, 0)
  check(`${cat}: rich-life split sums to pool (±10)`, Math.abs(sum - b.pillars.richLife) <= 10, `${sum} vs ${b.pillars.richLife}`)
  check(`${cat}: pillars sum to take-home (±3)`, Math.abs(b.pillars.fixed + b.pillars.richLife + b.pillars.future - b.takeHome) <= 3)
  const love = b.spending.filter(s => s.tier === 'love')
  if (love.length) check(`${cat}: loved categories get ≥ typical`, love.every(s => s.amount >= s.typical))
  console.log('   ', JSON.stringify({ code: a.archetype.code, pillars: [b.pillars.fixed, b.pillars.richLife, b.pillars.future], top: b.spending.slice(0, 3).map(s => `${s.key}:${s.amount}`), car: b.car.tier }))
}

// Values move money: security-first saves more than travel-first; car lover gets a bigger car budget.
const sec = assess(pureFor('security')), trv = assess(pureFor('travel')), car = assess(pureFor('car'))
const bSec = valuesBudget(base, sec.scores, sec.tiers)
const bTrv = valuesBudget(base, trv.scores, trv.tiers)
const bCar = valuesBudget(base, car.scores, car.tiers)
check('security-first saves more than travel-first', bSec.pillars.future > bTrv.pillars.future, `${bSec.pillars.future} vs ${bTrv.pillars.future}`)
check('car-first gets a bigger car budget than security-first', bCar.car.maxPrice > bSec.car.maxPrice, `${bCar.car.maxPrice} vs ${bSec.car.maxPrice}`)
check('travel-first spends more on travel than security-first',
  bTrv.spending.find(s => s.key === 'travel').amount > bSec.spending.find(s => s.key === 'travel').amount)

// The lifestyle calculator, given the handed-off priorities, must reproduce the
// Money Values budget exactly (both use whole-number priorities).
let same = true
for (const cat of ['travel', 'home', 'security', 'car', 'dining']) {
  const a = assess(pureFor(cat))
  const b = valuesBudget(base, a.scores, a.tiers)
  const r = computeLifestyle(base, valuesPriorities(a.scores, a.tiers, base))
  const split = splitLifestyle(r, base, a.scores, a.tiers)
  if (r.pillars.lifestyle !== b.pillars.richLife || r.pillars.cushion !== b.pillars.future || split.spending[0].amount !== b.spending[0].amount) same = false
}
check('lifestyle calculator reproduces the Money Values budget from handed-off priorities', same)
check('valuesFromAnswers rejects wrong-length answers', valuesFromAnswers([1, 2, 3], {}) === null)
const withTag = valuesFromAnswers(pureFor('travel'), { travel: 'cut', bogus: 'love' })
check('valuesFromAnswers applies tag overrides, drops unknown keys', withTag.tiers.travel === 'cut' && !('bogus' in withTag.tiers))

// ── Deep dive ──
let badDeep = false
for (const q of DEEP_QUESTIONS) {
  for (const p of q.type === 'likert' ? [q] : q.options) {
    for (const k of Object.keys(p.weights ?? {})) if (!CATEGORY_KEYS.includes(k)) badDeep = k
    for (const k of Object.keys(p.dims ?? {})) if (!DIMENSIONS.some(d => d.key === k)) badDeep = k
    for (const k of Object.keys(p.mind ?? {})) if (!MINDSET_KEYS.includes(k)) badDeep = k
    if (p.trigger && !TRIGGERS[p.trigger]) badDeep = p.trigger
    for (const k of Object.keys({ ...p.pref, ...p.prefIfAgree })) if (!(k in DEFAULT_PREFS)) badDeep = k
  }
}
check('deep questions reference known categories/dims/beliefs/prefs', !badDeep, badDeep || '')
const mindCover = Object.fromEntries(MINDSET_KEYS.map(k => [k, 0]))
for (const q of DEEP_QUESTIONS) for (const p of q.type === 'likert' ? [q] : q.options) for (const k of Object.keys(p.mind ?? {})) mindCover[k]++
check('every money belief measured by ≥3 items', Object.values(mindCover).every(n => n >= 3), JSON.stringify(mindCover))

const coreMixed = QUESTIONS.map((q, i) => (q.type === 'likert' ? 1 + ((i * 3) % 5) : i % q.options.length))
check('incomplete deep answers are ignored', assess(coreMixed, [1, 2]).deep === null && validDeepAnswers(DEEP_QUESTIONS.map(() => null)) === false)
// Every deep answer pattern keeps scores in bounds (all-agree, all-disagree, each option index).
let deepBounds = true
for (const pattern of [1, 3, 5, 0, 1, 2, 3, 4, 5]) {
  const d = DEEP_QUESTIONS.map(q => (q.type === 'likert' ? Math.min(5, Math.max(1, pattern || 1)) : Math.min(pattern, q.options.length - 1)))
  const r = assess(coreMixed, d)
  if (!r.deep || !Object.values(r.scores).every(v => v >= 0 && v <= 1) || !Object.values(r.dims).every(v => v >= -1 && v <= 1)
    || !Object.values(r.deep.mindsets).every(v => v >= 0 && v <= 1) || r.deep.style < -1 || r.deep.style > 1) deepBounds = false
}
check('deep-dive scores, beliefs and style stay in bounds', deepBounds)

// Pure deep respondents: agree only with items loading on a belief → that belief tops.
for (const k of MINDSET_KEYS) {
  const d = DEEP_QUESTIONS.map(q => {
    if (q.type === 'likert') return (q.mind?.[k] ?? 0) > 0 ? 5 : 1
    let best = 0, bestW = -1
    q.options.forEach((o, i) => { const w = o.mind?.[k] ?? 0; if (w > bestW) { bestW = w; best = i } })
    return best
  })
  const r = assess(coreMixed, d)
  check(`pure "${k}" deep respondent reads as ${k}`, r.deep.mindset === k, JSON.stringify(r.deep.mindsets))
}
// Regret lowers a category: regretting style purchases scores style lower than being glad of them.
const di = (q, o) => DEEP_QUESTIONS.map((x, i) => (i === q ? o : x.type === 'likert' ? 3 : 0))
const glad = assess(coreMixed, di(0, 3)).scores.style, regret = assess(coreMixed, di(1, 1)).scores.style
check('a regretted category scores lower than a glad-of one', regret < glad, `${regret.toFixed(2)} vs ${glad.toFixed(2)}`)

// Prefs move the fixed-cost side.
const sc = assess(pureFor('dining'))
const pr = prefs => valuesPriorities(sc.scores, sc.tiers, base, { ...DEFAULT_PREFS, ...prefs })
check('no-car preference sets car priority to 1', pr({ carAge: 'none' }).car === 1)
check('location preference raises city priority vs space', pr({ housing: 'location' }).city > pr({ housing: 'space' }).city)
const bValue = valuesBudget(base, sc.scores, sc.tiers, { ...DEFAULT_PREFS, housing: 'value' })
const bSpace = valuesBudget(base, sc.scores, sc.tiers, { ...DEFAULT_PREFS, housing: 'space' })
check('"bank the difference" housing saves at least as much as "more space"', bValue.pillars.future >= bSpace.pillars.future, `${bValue.pillars.future} vs ${bSpace.pillars.future}`)
const bNew = valuesBudget(base, sc.scores, sc.tiers, { ...DEFAULT_PREFS, carAge: 'new' })
const bCheap = valuesBudget(base, sc.scores, sc.tiers, { ...DEFAULT_PREFS, carAge: 'cheapest' })
check('new-car preference gets a bigger car budget than cheapest-that-runs', bNew.car.maxPrice > bCheap.car.maxPrice, `${bNew.car.maxPrice} vs ${bCheap.car.maxPrice}`)

// Lifestyle calculator reproduces the budget with deep prefs too.
{
  const d = DEEP_QUESTIONS.map(q => (q.type === 'likert' ? 4 : q.options.length - 1))
  const v = valuesFromAnswers(pureFor('travel'), {}, d)
  const b = valuesBudget(base, v.scores, v.tiers, v.deep.prefs)
  const r = computeLifestyle(base, valuesPriorities(v.scores, v.tiers, base, v.deep.prefs))
  check('lifestyle calculator matches the budget with deep-dive prefs', r.pillars.lifestyle === b.pillars.richLife && r.pillars.cushion === b.pillars.future)
}

// ── Fixed-cost plan ──
for (const [label, prof, prefs] of [
  ['single TX', base, null],
  ['family CA, no car', { ...base, state: 'CA', married: true, incomes: [90000, 60000], children: 2, debtMonthly: 400 }, { ...DEFAULT_PREFS, carAge: 'none', own: true }],
]) {
  const b = valuesBudget(prof, sc.scores, sc.tiers, prefs)
  const items = fixedCostPlan({ budget: b, prefs, area: listingArea({ city: 'Austin', state: prof.state, zip: '78701' }), placeLabel: prof.state, salary: 75000 })
  const sum = items.reduce((a, it) => a + it.amount, 0)
  check(`${label}: fixed-cost plan adds up to the fixed pillar (±6)`, Math.abs(sum - b.pillars.fixed) <= 6, `${sum} vs ${b.pillars.fixed}`)
  check(`${label}: every external link is https`, items.every(it => it.links.every(l => l.internal || l.url.startsWith('https://'))))
}
const area = listingArea({ city: 'St. Louis', state: 'mo', zip: '' })
check('city slug is URL-safe', area.citySlug === 'st-louis-mo', area.citySlug)
check('zumper rounds the rent cap up to $500 steps', LISTING_SITES.zumper.build(area, { maxRent: 1180 }).endsWith('/st-louis-mo/under-1500'))
check('no city → city-only sites are skipped, state fallbacks used',
  LISTING_SITES.zumper.build(listingArea({ state: 'TX' }), { maxRent: 1000 }) === null
  && LISTING_SITES.zillowRent.build(listingArea({ state: 'TX' })) === 'https://www.zillow.com/tx/rentals/')
check('a bad zip is ignored', listingArea({ zip: '12ab5' }).zip === '')

// Tiers: exactly the documented rules hold on a mixed profile.
const mixed = QUESTIONS.map((q, i) => (q.type === 'likert' ? 1 + (i % 5) : i % q.options.length))
const t = defaultTiers(scoreAnswers(mixed).scores)
check('≤3 loves', Object.values(t).filter(v => v === 'love').length <= 3)
check('≥3 cuts', Object.values(t).filter(v => v === 'cut').length >= 3)

console.log(failures ? `\n${failures} check(s) failed` : '\nAll money-values checks passed')
process.exit(failures ? 1 : 0)
