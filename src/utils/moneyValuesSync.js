import { getSessionId } from './session'
import { QUIZ_VERSION } from '../data/moneyValuesQuiz.js'
import { DEEP_VERSION } from '../data/moneyValuesDeep.js'
import { incomeBand } from './moneyValues.js'

// Server sync for the Money Values Assessment. Pseudonymous: the only id is
// the browser session UUID. Only a coarse profile is sent — state, age range,
// household type, child count, area type (city / metro / rural) and an income
// BAND; raw income, debt and the specific city stay in the browser.

// form: the page's profile form, or null when the visitor skipped it.
// deepAnswers: the complete deep-dive answers, or null. (The form's listing
// search city / ZIP are never sent.)
export async function saveMoneyValues({ answers, tierOverrides, form, deepAnswers = null }) {
  const profile = form ? {
    state: form.state,
    age_range: form.age,
    household: form.married ? 'couple' : 'single',
    children: form.children,
    income_band: incomeBand((Number(form.income1) || 0) + (form.married ? Number(form.income2) || 0 : 0)),
    // Area type only ('city' / 'metro' / 'rural'); the specific city never leaves the browser.
    area_type: form.city ? (form.city.startsWith('_') ? form.city.slice(1) : 'city') : null,
  } : null
  const res = await fetch('/api/money-values', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: getSessionId(), quiz_version: QUIZ_VERSION,
      answers, tier_overrides: tierOverrides, profile,
      ...(deepAnswers ? { deep_version: DEEP_VERSION, deep_answers: deepAnswers } : {}),
    }),
    keepalive: true,
  })
  if (!res.ok) throw new Error(`save failed: ${res.status}`)
  const data = await res.json()
  return data.result_id ?? null // null when the server has no database
}

// Shared result by its share code → { answers, tier_overrides, deep_answers } or null.
export async function fetchSharedMoneyValues(resultId) {
  const res = await fetch(`/api/money-values/${encodeURIComponent(resultId)}`)
  if (!res.ok) return null
  return res.json()
}

export async function deleteMoneyValues() {
  const res = await fetch('/api/money-values/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: getSessionId() }),
  })
  if (!res.ok) throw new Error(`delete failed: ${res.status}`)
}

export const shareUrl = resultId => `${window.location.origin}/money-values?r=${resultId}`
