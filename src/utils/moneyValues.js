// Money Values Assessment engine — pure functions, no browser APIs, so it stays
// importable from Node (scripts/verify-money-values.mjs).
//
// Flow: answers → category scores (0–1) + personality dimensions (−1…+1)
//       → archetype + tiers (love / like / cut)
//       → lifestyle-engine priorities → computeLifestyle() pillars
//       → the Lifestyle pillar re-split across the visitor's value categories.

import {
  QUESTIONS, CATEGORIES, CATEGORY_KEYS, DIMENSIONS, ARCHETYPES,
} from '../data/moneyValuesQuiz.js'
import {
  DEEP_QUESTIONS, MINDSET_KEYS, SPENDING_STYLES, DEFAULT_PREFS,
} from '../data/moneyValuesDeep.js'

// Coarse household-income bands: the only form income ever leaves the browser in.
export const INCOME_BANDS = [
  [35000, 'under-35k'], [50000, '35-50k'], [75000, '50-75k'], [100000, '75-100k'],
  [150000, '100-150k'], [250000, '150-250k'], [Infinity, '250k-plus'],
]
export function incomeBand(total) {
  const n = Number(total) || 0
  if (n <= 0) return null
  return INCOME_BANDS.find(([top]) => n < top)[1]
}
export const TIERS = ['love', 'like', 'cut']

// Validate an answers array against the current question bank.
export function validAnswers(answers) {
  return Array.isArray(answers) && answers.length === QUESTIONS.length && answers.every((a, i) => {
    const q = QUESTIONS[i]
    return Number.isInteger(a) && (q.type === 'likert' ? a >= 1 && a <= 5 : a >= 0 && a < q.options.length)
  })
}

// Keep only known category keys with a known tier.
export function cleanTierOverrides(o) {
  const out = {}
  if (o && typeof o === 'object') {
    for (const k of CATEGORY_KEYS) if (TIERS.includes(o[k])) out[k] = o[k]
  }
  return out
}
import { computeLifestyle, locationFor, DEFAULT_PRIORITIES } from './lifestyle.js'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const CAT = Object.fromEntries(CATEGORIES.map(c => [c.key, c]))

// Highest category weight / dimension magnitude a question can contribute.
// Only positive category weights count toward the maximum: a negative weight
// (a regret, "what goes first") can lower a score but never raises the bar.
function questionMax(q) {
  const cats = {}
  const dims = {}
  const mind = {}
  let style = 0
  const parts = q.type === 'likert' ? [q] : q.options
  for (const p of parts) {
    for (const [k, w] of Object.entries(p.weights ?? {})) if (w > 0) cats[k] = Math.max(cats[k] ?? 0, w)
    for (const [k, w] of Object.entries(p.dims ?? {})) dims[k] = Math.max(dims[k] ?? 0, Math.abs(w))
    for (const [k, w] of Object.entries(p.mind ?? {})) if (w > 0) mind[k] = Math.max(mind[k] ?? 0, w)
    if (p.style) style = Math.max(style, Math.abs(p.style))
  }
  return { cats, dims, mind, style }
}

// Raw tallies for one question set. answers: aligned with `questions` —
// likert 1..5, choice option index, or null/undefined when skipped (skipped
// questions don't count toward the max).
function tally(questions, answers) {
  const t = {
    earned: {}, possible: {}, dimSum: {}, dimMax: {}, mindSum: {}, mindMax: {},
    styleSum: 0, styleMax: 0, triggers: {}, prefs: {}, answered: 0,
  }
  const add = (o, k, v) => { o[k] = (o[k] ?? 0) + v }
  questions.forEach((q, i) => {
    const a = answers?.[i]
    if (a == null) return
    let picked
    let catScale
    let dimScale
    if (q.type === 'likert') {
      const v = clamp(Number(a) || 3, 1, 5)
      picked = q
      catScale = (v - 1) / 4
      dimScale = (v - 3) / 2
      if (q.prefIfAgree && v >= 4) Object.assign(t.prefs, q.prefIfAgree)
    } else {
      picked = q.options[a]
      if (!picked) return
      catScale = 1
      dimScale = 1
      if (picked.trigger) add(t.triggers, picked.trigger, 1)
      if (picked.pref) Object.assign(t.prefs, picked.pref)
    }
    t.answered++
    const mx = questionMax(q)
    for (const [k, w] of Object.entries(mx.cats)) add(t.possible, k, w)
    for (const [k, w] of Object.entries(mx.dims)) add(t.dimMax, k, w)
    for (const [k, w] of Object.entries(mx.mind)) add(t.mindMax, k, w)
    t.styleMax += mx.style
    for (const [k, w] of Object.entries(picked.weights ?? {})) add(t.earned, k, w * catScale)
    for (const [k, w] of Object.entries(picked.dims ?? {})) add(t.dimSum, k, w * dimScale)
    for (const [k, w] of Object.entries(picked.mind ?? {})) add(t.mindSum, k, w * catScale)
    if (picked.style) t.styleSum += picked.style * dimScale
  })
  return t
}

const sumKeys = (a, b) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v
  return out
}

// Validate a deep-dive answers array (every question answered).
export function validDeepAnswers(answers) {
  return Array.isArray(answers) && answers.length === DEEP_QUESTIONS.length && answers.every((a, i) => {
    const q = DEEP_QUESTIONS[i]
    return Number.isInteger(a) && (q.type === 'likert' ? a >= 1 && a <= 5 : a >= 0 && a < q.options.length)
  })
}

// Core answers (and, when complete, deep-dive answers) → category scores
// (0–1) and personality dimensions (−1…+1). The deep dive adds evidence to the
// same scales, so it sharpens the result rather than replacing it.
export function scoreAnswers(answers, deepAnswers = null) {
  const core = tally(QUESTIONS, answers)
  const deep = validDeepAnswers(deepAnswers) ? tally(DEEP_QUESTIONS, deepAnswers) : null
  const earned = deep ? sumKeys(core.earned, deep.earned) : core.earned
  const possible = deep ? sumKeys(core.possible, deep.possible) : core.possible
  const dimSum = deep ? sumKeys(core.dimSum, deep.dimSum) : core.dimSum
  const dimMax = deep ? sumKeys(core.dimMax, deep.dimMax) : core.dimMax
  const scores = Object.fromEntries(CATEGORY_KEYS.map(k => [k, possible[k] ? clamp((earned[k] ?? 0) / possible[k], 0, 1) : 0]))
  const dims = Object.fromEntries(DIMENSIONS.map(d => [d.key, dimMax[d.key] ? clamp((dimSum[d.key] ?? 0) / dimMax[d.key], -1, 1) : 0]))
  return { scores, dims, answered: core.answered, deep: deep ? deepProfile(deep) : null }
}

// The deep dive's own read-outs: money beliefs, pain of paying, overspending
// trigger and fixed-cost preferences.
function deepProfile(t) {
  const mindsets = Object.fromEntries(MINDSET_KEYS.map(k => [k, t.mindMax[k] ? clamp((t.mindSum[k] ?? 0) / t.mindMax[k], 0, 1) : 0]))
  const topMind = MINDSET_KEYS.reduce((a, b) => (mindsets[b] > mindsets[a] ? b : a))
  const style = t.styleMax ? clamp(t.styleSum / t.styleMax, -1, 1) : 0
  const trigger = Object.keys(t.triggers)[0] ?? null
  return {
    mindsets,
    // Only call out a belief pattern when it clearly shows up.
    mindset: mindsets[topMind] >= 0.55 ? topMind : null,
    style,
    spendingStyle: SPENDING_STYLES.find(s => style <= s.max).key,
    trigger,
    prefs: { ...DEFAULT_PREFS, ...t.prefs },
  }
}

// Four-letter code; a dead-even dimension (0) leans toward the first letter.
export function archetypeFor(dims) {
  const code = DIMENSIONS.map(d => (dims[d.key] > 0 ? d.pos.letter : d.neg.letter)).join('')
  return { code, ...ARCHETYPES[code] }
}

// Rank categories by score (ties → larger typical share, then list order).
export function rankCategories(scores) {
  return CATEGORIES
    .map((c, i) => ({ ...c, score: scores[c.key] ?? 0, order: i }))
    .sort((a, b) => b.score - a.score || (b.typicalShare ?? 0) - (a.typicalShare ?? 0) || a.order - b.order)
}

// Default tiers: top 3 are "love" (if they clear 0.45), bottom 3 or anything
// under 0.2 is "cut", everything else is "like".
export function defaultTiers(scores) {
  const ranked = rankCategories(scores)
  const tiers = {}
  ranked.forEach((c, i) => {
    if (i < 3 && c.score >= 0.45) tiers[c.key] = 'love'
    else if (i >= ranked.length - 3 || c.score < 0.2) tiers[c.key] = 'cut'
    else tiers[c.key] = 'like'
  })
  return tiers
}

// Score + tier → a 1–5 priority on the lifestyle engine's scale.
function priorityFrom(score, tier) {
  const s = clamp(score ?? 0.5, 0, 1)
  if (tier === 'love') return clamp(4 + s, 4, 5)
  if (tier === 'cut') return clamp(1 + s, 1, 2)
  return clamp(2 + 2 * s, 2, 4)
}

// Map the assessment onto computeLifestyle()'s priority keys. `prefs` (from
// the deep dive, optional) tunes the fixed-cost side: what kind of
// neighborhood they'd pick, how far they'd commute and what car they'd buy.
export function lifestylePriorities(scores, tiers, profile = {}, prefs = null) {
  const p = k => priorityFrom(scores[k], tiers[k])
  const kids = (profile.children | 0) > 0
  const out = {
    ...DEFAULT_PRIORITIES,
    dining: p('dining'),
    travel: p('travel'),
    car: p('car'),
    cushion: p('security'),
    home: p('home'),
    city: clamp((p('dining') + p('social') + p('convenience')) / 3, 1, 5),
    family: kids ? 4 : 2,
  }
  if (!prefs) return out
  // Neighborhood: walkability vs. space vs. price.
  if (prefs.housing === 'location') out.city = Math.max(out.city, 4)
  if (prefs.housing === 'space') { out.home = Math.max(out.home, 4); out.city = Math.min(out.city, 3) }
  if (prefs.housing === 'value') { out.home = Math.min(out.home, 2); out.cushion = Math.max(out.cushion, 3.5) }
  // Long commutes are fine → outer suburbs are in play; short only → stay central.
  if (prefs.commute >= 45) out.city = Math.min(out.city, 2.5)
  if (prefs.commute <= 15) out.city = Math.max(out.city, 4)
  if (prefs.own) out.home = Math.max(out.home, 3.5)
  // Car: the kind of car they'd actually buy sets the transport budget.
  if (prefs.carAge === 'new') out.car = Math.max(out.car, 4)
  if (prefs.carAge === 'cheapest') out.car = Math.min(out.car, 2)
  if (prefs.carAge === 'none') out.car = 1
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, clamp(v, 1, 5)]))
}

const TIER_MULT = {
  love: s => 1.6 + 1.4 * s,
  like: s => 0.6 + 0.6 * s,
  cut: () => 0.2,
}

// Turn a monthly amount into a concrete unit for a category.
function unitFor(cat, monthly, ctx) {
  const u = cat.unit
  if (!u) return null
  if (!u.cost) return { value: Math.round(monthly * 12), money: true, label: u.label }
  const cost = u.cost * ctx.svcIdx * (u.perPerson ? ctx.household : 1)
  const n = u.per === 'year' ? (monthly * 12) / cost : monthly / cost
  return { value: Math.round(n * 10) / 10, money: false, label: u.label + (u.perPerson && ctx.household > 1 ? ' (for the household)' : '') }
}

// Whole-number priorities (1–5), the scale the lifestyle calculator's sliders
// use. Both pages compute from these so their numbers match exactly.
export function roundPriorities(p) {
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, clamp(Math.round(v), 1, 5)]))
}
export function valuesPriorities(scores, tiers, profile = {}, prefs = null) {
  return roundPriorities(lifestylePriorities(scores, tiers, profile, prefs))
}

// Re-split a computed lifestyle result's Lifestyle pillar across the
// discretionary value categories (used by the Money Values page and by the
// lifestyle calculator when it's linked to a Money Values result).
export function splitLifestyle(r, profile, scores, tiers) {
  const loc = locationFor(profile)
  const ctx = {
    svcIdx: loc.rpp.other / 100,
    household: (profile.married ? 2 : 1) + Math.max(0, profile.children | 0),
  }

  const pool = Math.max(0, r.pillars.lifestyle)
  const disc = CATEGORIES.filter(c => c.discretionary)
  const weights = disc.map(c => c.typicalShare * TIER_MULT[tiers[c.key] ?? 'like'](scores[c.key] ?? 0.5))
  const wSum = weights.reduce((a, b) => a + b, 0) || 1

  const spending = disc.map((c, i) => {
    const amount = Math.round(pool * weights[i] / wSum)
    const typical = Math.round(pool * c.typicalShare)
    return {
      key: c.key, label: c.label, emoji: c.emoji, tier: tiers[c.key] ?? 'like',
      amount, typical, delta: amount - typical, unit: unitFor(c, amount, ctx),
    }
  }).sort((a, b) => b.amount - a.amount)

  const freedByCuts = spending.filter(s => s.tier === 'cut').reduce((a, s) => a + Math.max(0, -s.delta), 0)
  return { pool: Math.round(pool), spending, freedByCuts: Math.round(freedByCuts) }
}

// profile: same shape as computeLifestyle() (incomes, state, age, married,
// children, childrenUnder6, roommates, debtMonthly, savedForHome, city?).
// prefs: the deep dive's fixed-cost preferences, or null.
export function valuesBudget(profile, scores, tiers, prefs = null) {
  const priorities = valuesPriorities(scores, tiers, profile, prefs)
  const r = computeLifestyle(profile, priorities)
  const { pool, spending, freedByCuts } = splitLifestyle(r, profile, scores, tiers)
  const take = Math.max(1, r.tax.monthly)

  return {
    priorities,
    lifestyle: r,
    takeHome: r.tax.monthly,
    pillars: {
      fixed: r.pillars.foundation,
      richLife: Math.round(pool),
      future: r.pillars.cushion,
      fixedPct: r.pillars.foundation / take,
      richLifePct: pool / take,
      futurePct: r.pillars.cushion / take,
    },
    spending,
    freedByCuts,
    car: r.car,
    cushion: r.cushion,
  }
}

// A saved/shared result (answers + tag overrides) → scores, archetype and the
// final tiers. Null when the answers don't match the current question bank.
// deepAnswers (optional): the deep-dive answers; ignored unless complete.
export function valuesFromAnswers(answers, tierOverrides, deepAnswers = null) {
  if (!validAnswers(answers)) return null
  const a = assess(answers, deepAnswers)
  return { ...a, tiers: { ...a.tiers, ...cleanTierOverrides(tierOverrides) } }
}

// Convenience: everything the results page needs in one call. `deep` is the
// deep-dive read-out (null until the deep dive is complete).
export function assess(answers, deepAnswers = null) {
  const { scores, dims, answered, deep } = scoreAnswers(answers, deepAnswers)
  return {
    scores, dims, answered, deep,
    archetype: archetypeFor(dims),
    ranked: rankCategories(scores),
    tiers: defaultTiers(scores),
  }
}

export { CAT as CATEGORY_BY_KEY }
