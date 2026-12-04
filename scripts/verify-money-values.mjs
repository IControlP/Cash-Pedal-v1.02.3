// Sanity harness for the Money Values Assessment engine.
// Checks: data integrity, scoring bounds, that a "pure" answer pattern surfaces
// the intended category/archetype, and that the budget re-split conserves money.
import { QUESTIONS, CATEGORIES, CATEGORY_KEYS, DIMENSIONS, ARCHETYPES } from '../src/data/moneyValuesQuiz.js'
import { assess, scoreAnswers, valuesBudget, defaultTiers, valuesPriorities, splitLifestyle, valuesFromAnswers } from '../src/utils/moneyValues.js'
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

// Tiers: exactly the documented rules hold on a mixed profile.
const mixed = QUESTIONS.map((q, i) => (q.type === 'likert' ? 1 + (i % 5) : i % q.options.length))
const t = defaultTiers(scoreAnswers(mixed).scores)
check('≤3 loves', Object.values(t).filter(v => v === 'love').length <= 3)
check('≥3 cuts', Object.values(t).filter(v => v === 'cut').length >= 3)

console.log(failures ? `\n${failures} check(s) failed` : '\nAll money-values checks passed')
process.exit(failures ? 1 : 0)
