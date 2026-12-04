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
function questionMax(q) {
  const cats = {}
  const dims = {}
  const parts = q.type === 'likert' ? [q] : q.options
  for (const p of parts) {
    for (const [k, w] of Object.entries(p.weights ?? {})) cats[k] = Math.max(cats[k] ?? 0, w)
    for (const [k, w] of Object.entries(p.dims ?? {})) dims[k] = Math.max(dims[k] ?? 0, Math.abs(w))
  }
  return { cats, dims }
}

// answers: array aligned with QUESTIONS — likert 1..5, choice option index, or
// null/undefined when skipped (skipped questions don't count toward the max).
export function scoreAnswers(answers) {
  const earned = Object.fromEntries(CATEGORY_KEYS.map(k => [k, 0]))
  const possible = Object.fromEntries(CATEGORY_KEYS.map(k => [k, 0]))
  const dimSum = Object.fromEntries(DIMENSIONS.map(d => [d.key, 0]))
  const dimMax = Object.fromEntries(DIMENSIONS.map(d => [d.key, 0]))
  let answered = 0

  QUESTIONS.forEach((q, i) => {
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
    } else {
      picked = q.options[a]
      if (!picked) return
      catScale = 1
      dimScale = 1
    }
    answered++
    const mx = questionMax(q)
    for (const [k, w] of Object.entries(mx.cats)) possible[k] += w
    for (const [k, w] of Object.entries(mx.dims)) dimMax[k] += w
    for (const [k, w] of Object.entries(picked.weights ?? {})) earned[k] += w * catScale
    for (const [k, w] of Object.entries(picked.dims ?? {})) dimSum[k] += w * dimScale
  })

  const scores = Object.fromEntries(CATEGORY_KEYS.map(k => [k, possible[k] ? earned[k] / possible[k] : 0]))
  const dims = Object.fromEntries(DIMENSIONS.map(d => [d.key, dimMax[d.key] ? clamp(dimSum[d.key] / dimMax[d.key], -1, 1) : 0]))
  return { scores, dims, answered }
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

// Map the assessment onto computeLifestyle()'s priority keys.
export function lifestylePriorities(scores, tiers, profile = {}) {
  const p = k => priorityFrom(scores[k], tiers[k])
  const kids = (profile.children | 0) > 0
  return {
    ...DEFAULT_PRIORITIES,
    dining: p('dining'),
    travel: p('travel'),
    car: p('car'),
    cushion: p('security'),
    home: p('home'),
    city: clamp((p('dining') + p('social') + p('convenience')) / 3, 1, 5),
    family: kids ? 4 : 2,
  }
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
export function valuesPriorities(scores, tiers, profile = {}) {
  return roundPriorities(lifestylePriorities(scores, tiers, profile))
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
export function valuesBudget(profile, scores, tiers) {
  const priorities = valuesPriorities(scores, tiers, profile)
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
export function valuesFromAnswers(answers, tierOverrides) {
  if (!validAnswers(answers)) return null
  const a = assess(answers)
  return { ...a, tiers: { ...a.tiers, ...cleanTierOverrides(tierOverrides) } }
}

// Convenience: everything the results page needs in one call.
export function assess(answers) {
  const { scores, dims, answered } = scoreAnswers(answers)
  return {
    scores, dims, answered,
    archetype: archetypeFor(dims),
    ranked: rankCategories(scores),
    tiers: defaultTiers(scores),
  }
}

export { CAT as CATEGORY_BY_KEY }
