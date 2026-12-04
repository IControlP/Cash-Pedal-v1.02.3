import { safeGet } from './safeStorage'
import { QUIZ_VERSION } from '../data/moneyValuesQuiz.js'
import { valuesFromAnswers } from './moneyValues.js'

// The visitor's own saved Money Values result (written by the /money-values
// page). Shared so other tools — the lifestyle calculator — can build on it.
export const MONEY_VALUES_STORAGE_KEY = 'cp_money_values'

// → { answers, tierOverrides, form, hasProfile, values } or null when there's
// no complete result from the current version of the assessment.
// `values` is { scores, dims, archetype, ranked, tiers } (tiers include the
// visitor's own tag changes).
export function loadSavedMoneyValues() {
  try {
    const saved = JSON.parse(safeGet(MONEY_VALUES_STORAGE_KEY) || 'null')
    if (!saved || saved.quizVersion !== QUIZ_VERSION) return null
    const values = valuesFromAnswers(saved.answers, saved.tierOverrides)
    if (!values) return null
    return {
      answers: saved.answers,
      tierOverrides: saved.tierOverrides || {},
      form: saved.form || null,
      hasProfile: !!saved.hasProfile,
      values,
    }
  } catch {
    return null
  }
}
