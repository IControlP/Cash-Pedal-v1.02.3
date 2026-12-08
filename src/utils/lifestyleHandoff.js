import { safeGet, safeSet } from './safeStorage'

// One-shot handoff from another tool (Money Values) into the lifestyle
// calculator: the sender stores the profile + priorities, then links to
// /lifestyle?from=<source>. The calculator takes it once and clears it, so a
// stale handoff never overrides what the visitor later enters themselves.
const KEY = 'cp_lifestyle_handoff'
const MAX_AGE_MS = 60 * 60 * 1000

// form: lifestyle-calculator form fields; priorities: 1–5 per PRIORITY_KEYS;
// values (optional): { answers, tierOverrides, deepAnswers } of a Money Values result, so
// the calculator can split the Lifestyle pillar by the visitor's values.
export function sendToLifestyle({ source, form, priorities, values = null }) {
  try { safeSet(KEY, JSON.stringify({ source, form, priorities, values, at: Date.now() })) } catch { /* storage blocked */ }
  return `/lifestyle?from=${encodeURIComponent(source)}`
}

export function takeLifestyleHandoff(source) {
  try {
    const h = JSON.parse(safeGet(KEY) || 'null')
    safeSet(KEY, '')
    if (!h || h.source !== source || !(Date.now() - h.at < MAX_AGE_MS)) return null
    return h
  } catch {
    return null
  }
}
