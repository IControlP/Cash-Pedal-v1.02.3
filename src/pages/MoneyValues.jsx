import { useState, useMemo, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { trackEvent } from '../utils/analytics'
import { safeGet, safeSet } from '../utils/safeStorage'
import { AGE_RANGES, AREA_TYPES, areaRow, hasArea } from '../utils/lifestyle.js'
import { STATE_LIST } from '../data/lifestyleSurvey'
import { QUESTIONS, DIMENSIONS, LIKERT_LABELS, CATEGORIES, QUIZ_VERSION } from '../data/moneyValuesQuiz.js'
import { assess, valuesBudget, validAnswers, cleanTierOverrides, valuesPriorities } from '../utils/moneyValues.js'
import { MONEY_VALUES_STORAGE_KEY as STORAGE_KEY } from '../utils/moneyValuesSaved'
import { sendToLifestyle } from '../utils/lifestyleHandoff'
import { nearestSalaryLevel, salaryGuidePath } from '../data/guideLevels.js'
import { saveMoneyValues, fetchSharedMoneyValues, deleteMoneyValues, shareUrl } from '../utils/moneyValuesSync'
import { DEEP_QUESTIONS, DEEP_VERSION } from '../data/moneyValuesDeep.js'
import { validDeepAnswers } from '../utils/moneyValues.js'
import { DeepDiveCta, MindsetCard, FixedCostsCard } from '../components/MoneyValuesDeep'

const usd = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
const pct = n => `${Math.round(n * 100)}%`
const LIFESTYLE_KEY = 'cp_lifestyle_profile'

// searchCity / zip only build listing-search links; they never leave the browser.
const DEFAULT_FORM = { married: false, income1: '', income2: '', age: '25-34', state: 'TX', city: '', children: 0, debt: '', searchCity: '', zip: '' }
const emptyDeep = () => DEEP_QUESTIONS.map(() => null)

// form.city: '' (statewide average), '_metro' / '_rural' (area type), or a
// lifestyleCities.json id ("TX|Austin"). Resolves to the row locationFor() uses.
function resolveLocation(state, city, cities) {
  if (!city) return null
  if (city === '_metro' || city === '_rural') return areaRow(state, city.slice(1))
  return cities?.[state]?.find(c => c.id === city) ?? null
}

function LocationSelect({ state, value, onChange, cities }) {
  const list = cities?.[state] ?? []
  return (
    <select className="input-field" value={value} onChange={e => onChange(e.target.value)} aria-label="Where in the state">
      <option value="">Statewide average</option>
      <optgroup label="Area type">
        {AREA_TYPES.filter(a => hasArea(state, a.kind)).map(a => (
          <option key={a.kind} value={`_${a.kind}`}>{a.label}</option>
        ))}
      </optgroup>
      {list.length > 0 && (
        <optgroup label="Cities">
          {list.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </optgroup>
      )}
    </select>
  )
}

const TIER_META = {
  love: { label: 'Love it', short: 'Spend big', color: 'var(--accent)', bg: 'var(--accent-muted)' },
  like: { label: 'Like it', short: 'Keep it moderate', color: '#3987e5', bg: 'rgba(57,135,229,0.14)' },
  cut:  { label: 'Cut it',  short: 'Spend the minimum', color: 'var(--text-muted)', bg: 'rgba(255,255,255,0.05)' },
}
const NEXT_TIER = { love: 'like', like: 'cut', cut: 'love' }
const PILLAR_COLORS = { fixed: '#3987e5', richLife: '#c98500', future: '#199e70' }

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="input-label">{label}</label>
      {children}
      {hint && <p className="text-xs text-[var(--text-muted)] mt-1">{hint}</p>}
    </div>
  )
}

function MoneyInput({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">$</span>
      <input
        className="input-field" style={{ paddingLeft: '1.75rem' }}
        inputMode="numeric" placeholder={placeholder} value={value}
        onChange={e => onChange(e.target.value.replace(/[^0-9]/g, ''))}
      />
    </div>
  )
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {options.map(o => (
        <button
          key={String(o.value)} type="button" onClick={() => onChange(o.value)}
          className="px-3.5 py-2 rounded-lg border text-sm font-semibold transition-colors"
          style={{
            borderColor: value === o.value ? 'var(--accent)' : 'var(--border)',
            background: value === o.value ? 'var(--accent-muted)' : 'transparent',
            color: value === o.value ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >{o.label}</button>
      ))}
    </div>
  )
}

function TierChip({ tier, onClick }) {
  const t = TIER_META[tier]
  return (
    <button
      type="button" onClick={onClick} disabled={!onClick} title={onClick ? 'Tap to change' : undefined}
      className="shrink-0 px-2.5 py-1 rounded-full border text-xs font-bold transition-colors"
      style={{ borderColor: t.color, color: t.color, background: t.bg }}
    >{t.label}</button>
  )
}

function DimensionBar({ dim, value }) {
  const pos = (value + 1) / 2 * 100
  const leaning = Math.abs(value) < 0.1 ? 'Balanced' : value > 0 ? dim.pos.label : dim.neg.label
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className={value <= 0 ? 'text-white font-bold' : 'text-[var(--text-muted)]'}>{dim.neg.letter} · {dim.neg.label}</span>
        <span className={value > 0 ? 'text-white font-bold' : 'text-[var(--text-muted)]'}>{dim.pos.label} · {dim.pos.letter}</span>
      </div>
      <div className="relative h-2 rounded-full" style={{ background: 'var(--border)' }}
        role="img" aria-label={`${dim.question} You lean ${leaning}.`}>
        <div className="absolute top-0 bottom-0 w-px" style={{ left: '50%', background: 'var(--text-muted)', opacity: 0.5 }} />
        <div className="absolute -top-1 w-4 h-4 rounded-full border-2"
          style={{ left: `calc(${pos}% - 8px)`, background: 'var(--accent)', borderColor: 'var(--bg)' }} />
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-1.5">{dim.question} <span className="text-white">{leaning}</span></p>
    </div>
  )
}

function PillarStack({ pillars, takeHome }) {
  const rows = [
    { key: 'fixed', label: 'Fixed costs', sub: 'Housing, bills, groceries, car, debt', amount: pillars.fixed, share: pillars.fixedPct },
    { key: 'richLife', label: 'Rich-life spending', sub: 'Guilt-free money, split by your values', amount: pillars.richLife, share: pillars.richLifePct },
    { key: 'future', label: 'Future you', sub: 'Savings, investing, home fund', amount: pillars.future, share: pillars.futurePct },
  ]
  return (
    <div>
      <div className="flex h-4 rounded-full overflow-hidden mb-4" role="img" aria-label={`Split of ${usd(takeHome)} monthly take-home pay`}>
        {rows.map(r => <div key={r.key} style={{ width: `${Math.max(0, r.share) * 100}%`, background: PILLAR_COLORS[r.key] }} />)}
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        {rows.map(r => (
          <div key={r.key} className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: PILLAR_COLORS[r.key] }} />
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{r.label}</span>
            </div>
            <p className="font-display font-bold text-2xl text-white">
              {usd(Math.max(0, r.amount))}<span className="text-sm font-normal text-[var(--text-muted)]"> /mo · {pct(Math.max(0, r.share))}</span>
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">{r.sub}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// What the Lifestyle calculator shows that matters most for each loved value.
const LIFESTYLE_FOCUS = {
  home: 'whether to rent or buy, and which neighborhoods fit',
  travel: 'how many getaways a year you can take',
  dining: 'how often you can eat out',
  security: 'how fast your home fund and safety net grow',
  social: 'neighborhoods with restaurants and nightlife nearby',
  convenience: 'walkable neighborhoods that save you time',
}

// "Go deeper" links into the other Cash Pedal tools, ordered and worded by the
// visitor's values. The Lifestyle calculator is a button (it carries a handoff).
function NextSteps({ loves, carTier, budget, gross, onLifestyle, onTool }) {
  const focus = loves.map(c => LIFESTYLE_FOCUS[c.key]).filter(Boolean).slice(0, 2)
  const salaryQs = gross > 0 ? `?salary=${gross}` : ''
  const level = nearestSalaryLevel(gross)
  const car = {
    affordability: carTier === 'love'
      ? { emoji: '🏁', title: "Find a car you'll love driving", to: `/affordability${salaryQs}`,
          body: `Cars made your love list. See every car that fits ${budget?.car.maxPrice ? `your ${usd(budget.car.maxPrice)} budget` : 'your salary'}, with the full monthly cost included.` }
      : carTier === 'cut'
        ? { emoji: '🔑', title: 'Keep your car costs lean', to: `/affordability${salaryQs}`,
            body: 'Cars are on your cut list. See the most affordable cars for your salary and keep more for what you love.' }
        : { emoji: '🚗', title: 'How much car can you afford?', to: `/affordability${salaryQs}`,
            body: 'See the cars that fit your salary, with payment, fuel, insurance and upkeep included.' },
    survey: { emoji: '🧭', title: 'Which type of car fits you?', to: '/survey',
      body: 'A short quiz that matches your lifestyle to a body type, then shows cars you can afford.' },
    tco: { emoji: '💸', title: "Check a car's true cost", to: '/tco',
      body: 'Have a car in mind? See payments, fuel, insurance, maintenance and depreciation before you buy.' },
  }
  const order = carTier === 'love' ? ['affordability', 'survey', 'tco'] : carTier === 'cut' ? ['affordability', 'tco'] : ['affordability', 'tco', 'survey']
  const links = order.map(k => ({ key: k, ...car[k] }))
  if (level) {
    links.push({ key: 'guide', emoji: '📘', title: `Your ${usd(level)} salary guide`, to: salaryGuidePath(level),
      body: 'Car budgets at 10, 15 and 20% of income, the best and worst states, and cars that fit.' })
  }
  return (
    <div className="mb-6">
      <h2 className="font-display font-bold text-white text-xl mb-1">Go deeper with your results</h2>
      <p className="text-sm text-[var(--text-muted)] mb-4">Your values are the starting point. These tools turn them into specific decisions.</p>
      <div className="card !p-4 sm:!p-6 mb-3" style={{ borderColor: 'var(--accent)' }}>
        <div className="flex items-start gap-3">
          <span className="text-3xl">🏙️</span>
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-lg">See the life your values can buy</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Open the Lifestyle calculator with your {budget ? 'profile and ' : ''}values-based priorities already filled in:
              rent vs. buy, neighborhoods, meals out, getaways and the car that fits.
              {focus.length > 0 && <> Based on what you love, look at <span className="text-white">{focus.join(' and ')}</span>.</>}
            </p>
          </div>
        </div>
        <button type="button" className="btn-primary w-full sm:w-auto justify-center text-center !whitespace-normal !px-4 sm:!px-7 mt-4" onClick={onLifestyle}>
          Open the Lifestyle calculator →
        </button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {links.map(l => (
          <Link key={l.key} to={l.to} onClick={() => onTool(l.key)}
            className="card !p-4 flex items-start gap-3 transition-colors [@media(hover:hover)]:hover:border-[var(--accent)]">
            <span className="text-2xl">{l.emoji}</span>
            <span className="min-w-0">
              <span className="block text-white font-semibold">{l.title} →</span>
              <span className="block text-sm text-[var(--text-muted)] mt-0.5">{l.body}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function MoneyValues() {
  const navigate = useNavigate()
  const [step, setStep] = useState('intro') // intro | quiz | profile | results | deep
  const [answers, setAnswers] = useState(() => QUESTIONS.map(() => null))
  const [q, setQ] = useState(0)
  const [deepAnswers, setDeepAnswers] = useState(emptyDeep)
  const [dq, setDq] = useState(0)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [hasProfile, setHasProfile] = useState(false)
  const [tierOverrides, setTierOverrides] = useState({})
  const [resultId, setResultId] = useState(null)        // server share code for this browser's result
  const [saveStatus, setSaveStatus] = useState('idle')  // idle | saving | saved | local | error
  const [shared, setShared] = useState(false)           // viewing someone's ?r= link (read-only)
  const [sharedState, setSharedState] = useState('none') // none | loading | missing
  const [copied, setCopied] = useState(false)
  const lastSaved = useRef('')
  const [cities, setCities] = useState(null) // { [state]: city rows sorted by population }

  useEffect(() => {
    import('../data/lifestyleCities.json').then(m => {
      const by = {}
      for (const c of m.default.cities) (by[c.state] ??= []).push(c)
      setCities(by)
    }).catch(() => setCities({}))
  }, [])

  // A ?r= share link wins; otherwise restore this browser's saved run, or
  // borrow the profile from the lifestyle calculator.
  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get('r')
    if (r) {
      setSharedState('loading')
      fetchSharedMoneyValues(r).then(data => {
        if (!data || !validAnswers(data.answers)) { setSharedState('missing'); return }
        setShared(true)
        setAnswers(data.answers)
        setTierOverrides(cleanTierOverrides(data.tier_overrides))
        if (validDeepAnswers(data.deep_answers)) setDeepAnswers(data.deep_answers)
        setSharedState('none')
        setStep('results')
        trackEvent('money_values_shared_view', {})
      }).catch(() => setSharedState('missing'))
      return
    }
    try {
      const saved = JSON.parse(safeGet(STORAGE_KEY) || 'null')
      if (saved?.quizVersion === QUIZ_VERSION && saved?.answers?.length === QUESTIONS.length) {
        setAnswers(saved.answers)
        if (saved.form) setForm(f => ({ ...f, ...saved.form }))
        if (saved.tierOverrides) setTierOverrides(saved.tierOverrides)
        if (saved.deepVersion === DEEP_VERSION && validDeepAnswers(saved.deepAnswers)) setDeepAnswers(saved.deepAnswers)
        if (saved.resultId) { setResultId(saved.resultId); setSaveStatus('saved') }
        setHasProfile(!!saved.hasProfile)
        if (saved.answers.every(a => a != null)) setStep('results')
        return
      }
      const life = JSON.parse(safeGet(LIFESTYLE_KEY) || 'null')
      if (life?.form) {
        const { married, income1, income2, age, state, city, children, debt } = life.form
        setForm(f => ({ ...f, married, income1, income2, age, state, city: city || '', children, debt }))
      }
    } catch { /* ignore corrupt cache */ }
  }, [])

  const complete = answers.every(a => a != null)
  const deepDone = validDeepAnswers(deepAnswers)
  const result = useMemo(() => (complete ? assess(answers, deepDone ? deepAnswers : null) : null), [answers, complete, deepAnswers, deepDone])
  const prefs = result?.deep?.prefs ?? null
  const tiers = useMemo(() => (result ? { ...result.tiers, ...tierOverrides } : {}), [result, tierOverrides])

  const income1 = Number(form.income1) || 0
  const income2 = form.married ? Number(form.income2) || 0 : 0
  const profile = useMemo(() => ({
    incomes: form.married ? [income1, income2] : [income1],
    age: form.age, state: form.state, married: form.married,
    children: form.children, roommates: 0,
    debtMonthly: Number(form.debt) || 0, savedForHome: 0,
    city: resolveLocation(form.state, form.city, cities),
  }), [form, income1, income2, cities])
  const placeLabel = profile.city
    ? (profile.city.area === 'rural' ? `small towns and rural ${form.state}` : profile.city.area === 'metro' ? `${form.state} metro areas` : `${profile.city.name}, ${form.state}`)
    : form.state

  const budget = useMemo(
    () => (result && hasProfile && income1 > 0 ? valuesBudget(profile, result.scores, tiers, prefs) : null),
    [result, hasProfile, income1, profile, tiers, prefs],
  )

  // Save for the visitor (this browser) on every results change.
  useEffect(() => {
    if (step !== 'results' || shared || !complete) return
    try {
      safeSet(STORAGE_KEY, JSON.stringify({
        quizVersion: QUIZ_VERSION, answers, form, tierOverrides, hasProfile, resultId,
        ...(deepDone ? { deepVersion: DEEP_VERSION, deepAnswers } : {}),
      }))
    } catch { /* storage blocked */ }
  }, [step, shared, complete, answers, form, tierOverrides, hasProfile, resultId, deepDone, deepAnswers])

  // Save to the server (share link + analytics), debounced so tapping
  // through tier tags sends one request. Skips identical payloads.
  useEffect(() => {
    if (step !== 'results' || shared || !complete) return
    const payload = { answers, tierOverrides, form: hasProfile ? form : null, deepAnswers: deepDone ? deepAnswers : null }
    const key = JSON.stringify(payload)
    if (key === lastSaved.current) return
    const t = setTimeout(() => {
      setSaveStatus('saving')
      saveMoneyValues(payload).then(id => {
        lastSaved.current = key
        if (id) { setResultId(id); setSaveStatus('saved') } else setSaveStatus('local')
      }).catch(() => setSaveStatus('error'))
    }, 1200)
    return () => clearTimeout(t)
  }, [step, shared, complete, answers, tierOverrides, hasProfile, form, deepDone, deepAnswers])

  async function copyLink() {
    const url = shareUrl(resultId)
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* fall back to manual copy from the field */ }
    trackEvent('money_values_link_copied', {})
  }

  async function deleteSaved() {
    if (!window.confirm('Delete your saved results from this browser and our servers?')) return
    try { await deleteMoneyValues() } catch { /* still clear locally */ }
    try { safeSet(STORAGE_KEY, '') } catch { /* storage blocked */ }
    lastSaved.current = ''
    setResultId(null)
    setSaveStatus('idle')
    setAnswers(QUESTIONS.map(() => null))
    setDeepAnswers(emptyDeep())
    setTierOverrides({})
    setHasProfile(false)
    setStep('intro')
    trackEvent('money_values_deleted', {})
    window.scrollTo?.({ top: 0 })
  }

  function leaveShared() {
    window.history.replaceState(null, '', '/money-values')
    setShared(false)
    start()
  }

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const top = () => window.scrollTo?.({ top: 0 })

  function start() {
    setAnswers(QUESTIONS.map(() => null))
    setDeepAnswers(emptyDeep())
    setTierOverrides({})
    setQ(0)
    setStep('quiz')
    trackEvent('money_values_started', {})
    top()
  }

  function answer(value) {
    setAnswers(a => a.map((v, i) => (i === q ? value : v)))
    if (q < QUESTIONS.length - 1) { setQ(q + 1); top() }
    else {
      const r = assess(answers.map((v, i) => (i === q ? value : v)))
      trackEvent('money_values_completed', { archetype: r.archetype.code, top: r.ranked[0].key })
      setStep('profile')
      top()
    }
  }

  function startDeep() {
    setDeepAnswers(emptyDeep())
    setDq(0)
    setStep('deep')
    trackEvent('money_values_deep_started', {})
    top()
  }

  function answerDeep(value) {
    const next = deepAnswers.map((v, i) => (i === dq ? value : v))
    setDeepAnswers(next)
    if (dq < DEEP_QUESTIONS.length - 1) { setDq(dq + 1); top() }
    else {
      // New evidence can move the default tiers, so earlier manual tags start fresh.
      setTierOverrides({})
      const r = assess(answers, next)
      trackEvent('money_values_deep_completed', { mindset: r.deep?.mindset ?? 'none', style: r.deep?.spendingStyle })
      setStep('results')
      top()
    }
  }

  // Hand the profile + values-based priorities to the Lifestyle calculator.
  function openLifestyle() {
    const priorities = valuesPriorities(result.scores, tiers, profile, prefs)
    const form2 = hasProfile ? {
      married: form.married, income1: form.income1, income2: form.married ? form.income2 : '',
      age: form.age, state: form.state, city: form.city, children: form.children, debt: form.debt,
    } : {}
    trackEvent('money_values_next_step', { tool: 'lifestyle', with_profile: hasProfile })
    navigate(sendToLifestyle({ source: 'money-values', form: form2, priorities, values: { answers, tierOverrides, deepAnswers: deepDone ? deepAnswers : null } }))
  }

  function cycleTier(key) {
    if (shared) return
    setTierOverrides(o => ({ ...o, [key]: NEXT_TIER[tiers[key]] }))
  }

  const shell = children => (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 px-4 sm:px-6 pt-20 sm:pt-24 pb-10 sm:pb-16">
        <div className="max-w-3xl mx-auto">{children}</div>
      </main>
      <Footer />
    </div>
  )

  // ── Intro ──
  if (step === 'intro') {
    if (sharedState === 'loading') return shell(<p className="text-[var(--text-muted)]">Loading shared results…</p>)
    return shell(
      <>
        {sharedState === 'missing' && (
          <div className="card mb-6 text-sm" style={{ borderColor: '#c98500' }}>
            That results link has expired or no longer exists. Take the assessment to get your own.
          </div>
        )}
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-3">Beta · Money Values Assessment</p>
        <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl mb-3">What do you actually love spending on?</h1>
        <p className="text-[var(--text-muted)] text-base sm:text-lg mb-5">
          A rich life isn't about spending less on everything. It's about spending big on the few things you love,
          and cutting hard on the things you don't care about. Answer {QUESTIONS.length} quick questions to find
          your money personality and your top spending values. Then we'll build a budget around them.
        </p>
        <button type="button" className="btn-primary w-full sm:w-auto mb-6" onClick={start}>Start the assessment →</button>
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            ['🧠', 'Your money personality', 'One of 16 types across four dimensions'],
            ['🎯', 'Your spending values', '12 categories ranked: love, like or cut'],
            ['💵', 'A values-based budget', 'Built from your income, state and household'],
          ].map(([e, t, s]) => (
            <div key={t} className="card !p-4 sm:!p-6 flex sm:block items-center gap-3">
              <span className="text-2xl">{e}</span>
              <div>
                <p className="text-white font-bold sm:mt-2">{t}</p>
                <p className="text-sm text-[var(--text-muted)]">{s}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-6">
          About 4 minutes. Inspired by research on personal values and money attitudes; it's a self-reflection
          tool, not a clinical or validated psychometric test. Budget figures are estimates for education, not
          financial advice.
        </p>
      </>
    )
  }

  // ── Quiz (core questions, or the optional deep dive) ──
  if (step === 'quiz' || step === 'deep') {
    const deep = step === 'deep'
    const bank = deep ? DEEP_QUESTIONS : QUESTIONS
    const i0 = deep ? dq : q
    const item = bank[i0]
    const picked = deep ? deepAnswers[i0] : answers[i0]
    const pick = deep ? answerDeep : answer
    const back = () => (i0 > 0 ? (deep ? setDq(dq - 1) : setQ(q - 1)) : deep ? setStep('results') : null)
    const progress = (i0 / bank.length) * 100
    return shell(
      <>
        {deep && <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#3987e5' }}>Deep dive</p>}
        <div className="flex items-center justify-between mb-3 text-sm text-[var(--text-muted)]">
          <button type="button" className="hover:text-white disabled:opacity-40" disabled={i0 === 0 && !deep} onClick={back}>
            {i0 === 0 && deep ? '← Back to results' : '← Back'}
          </button>
          <span>{i0 + 1} of {bank.length}</span>
        </div>
        <div className="h-1.5 rounded-full mb-5 sm:mb-8 overflow-hidden" style={{ background: 'var(--border)' }}>
          <div className="h-full transition-all" style={{ width: `${progress}%`, background: deep ? '#3987e5' : 'var(--accent)' }} />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
          {item.type === 'likert' ? 'How true is this for you?' : 'Pick the one that fits best'}
        </p>
        <h2 className="font-display font-bold text-white text-xl leading-snug sm:text-3xl mb-5 sm:mb-8">{item.text}</h2>

        {item.type === 'likert' ? (
          <div key={`${step}${i0}`}>
            {/* One row of five on every screen size; labels move under the row on phones. */}
            <div className="grid grid-cols-5 gap-2">
              {LIKERT_LABELS.map((label, i) => {
                const v = i + 1
                const on = picked === v
                return (
                  <button key={v} type="button" onClick={() => pick(v)} aria-label={label}
                    className="card !p-0 h-14 sm:h-auto sm:!py-4 sm:!px-2 flex flex-col items-center justify-center text-center transition-colors [@media(hover:hover)]:hover:border-[var(--accent)]"
                    style={on ? { borderColor: 'var(--accent)', background: 'var(--accent-muted)' } : undefined}>
                    <span className="block font-display font-bold text-lg sm:text-xl" style={{ color: on ? 'var(--accent)' : 'white' }}>
                      {['−−', '−', '·', '+', '++'][i]}
                    </span>
                    <span className="hidden sm:block text-xs text-[var(--text-muted)] mt-1">{label}</span>
                  </button>
                )
              })}
            </div>
            <div className="flex justify-between text-xs text-[var(--text-muted)] mt-2 sm:hidden">
              <span>Strongly disagree</span><span>Neutral</span><span>Strongly agree</span>
            </div>
          </div>
        ) : (
          <div key={`${step}${i0}`} className="grid gap-2 sm:gap-3">
            {item.options.map((o, i) => {
              const on = picked === i
              return (
                <button key={o.label} type="button" onClick={() => pick(i)}
                  className={`card !px-4 ${item.options.length > 4 ? '!py-2.5 sm:!py-4' : '!py-3 sm:!p-6'} text-left flex items-center gap-3 sm:gap-4 transition-colors [@media(hover:hover)]:hover:border-[var(--accent)]`}
                  style={on ? { borderColor: 'var(--accent)', background: 'var(--accent-muted)' } : undefined}>
                  <span className="text-2xl sm:text-3xl">{o.emoji}</span>
                  <span className="text-white font-semibold text-sm sm:text-base leading-snug">{o.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </>
    )
  }

  // ── Profile ──
  if (step === 'profile') {
    return shell(
      <>
        <button className="text-sm text-[var(--text-muted)] hover:text-white mb-4" onClick={() => { setQ(QUESTIONS.length - 1); setStep('quiz') }}>← Back to questions</button>
        <h1 className="font-display font-extrabold text-white text-2xl sm:text-4xl mb-3">Now, your financial profile</h1>
        <p className="text-[var(--text-muted)] text-base sm:text-lg mb-6 sm:mb-8">
          We'll turn your values into a monthly plan using real take-home pay, taxes and cost of living where you live.
        </p>
        <div className="card !p-4 sm:!p-6 flex flex-col gap-5 sm:gap-6">
          <Field label="Household">
            <Segmented value={form.married} onChange={v => set('married', v)}
              options={[{ value: false, label: 'Just me' }, { value: true, label: 'Married / partnered' }]} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={form.married ? 'Your gross annual income' : 'Gross annual income'}>
              <MoneyInput value={form.income1} onChange={v => set('income1', v)} placeholder="75000" />
            </Field>
            {form.married && (
              <Field label="Partner's gross annual income" hint="Leave blank if one income.">
                <MoneyInput value={form.income2} onChange={v => set('income2', v)} placeholder="60000" />
              </Field>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Age range">
              <select className="input-field" value={form.age} onChange={e => set('age', e.target.value)}>
                {AGE_RANGES.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </Field>
            <Field label="State">
              <select className="input-field" value={form.state} onChange={e => setForm(f => ({ ...f, state: e.target.value, city: '' }))}>
                {STATE_LIST.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
            </Field>
          </div>
          <Field label={`Where in ${STATE_LIST.find(([c]) => c === form.state)?.[1] ?? 'your state'}?`}
            hint="Rent, home prices and everyday costs vary a lot within a state. Pick your city, or the kind of area you live in if it isn't listed.">
            <LocationSelect state={form.state} value={form.city} onChange={v => set('city', v)} cities={cities} />
          </Field>
          <Field label="Children">
            <Segmented value={form.children} onChange={v => set('children', v)}
              options={[{ value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3+' }]} />
          </Field>
          <Field label="Monthly debt payments" hint="Student loans, credit cards, existing car loan. Leave blank if none.">
            <MoneyInput value={form.debt} onChange={v => set('debt', v)} placeholder="0" />
          </Field>
        </div>
        {/* Pinned to the bottom of the screen on phones so the next step is always in reach. */}
        <div className="sticky bottom-0 -mx-4 px-4 py-3 mt-4 border-t sm:static sm:mx-0 sm:px-0 sm:py-0 sm:mt-6 sm:border-0 flex flex-wrap gap-x-4 gap-y-2 items-center"
          style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
          <button type="button" className="btn-primary w-full sm:w-auto disabled:opacity-50" disabled={!(income1 > 0)}
            onClick={() => { setHasProfile(true); setStep('results'); trackEvent('money_values_budget', { state: form.state, area: form.city ? (form.city.startsWith('_') ? form.city.slice(1) : 'city') : 'state' }); top() }}>
            {income1 > 0 ? 'See my results →' : 'Enter your income to continue'}
          </button>
          <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white w-full sm:w-auto text-center"
            onClick={() => { setHasProfile(false); setStep('results'); top() }}>
            Skip: just show my values
          </button>
        </div>
      </>
    )
  }

  // ── Results ──
  if (!result) {
    return shell(
      <div className="card text-center">
        <p className="text-white font-bold text-lg mb-4">Finish the assessment to see your results.</p>
        <button type="button" className="btn-primary" onClick={start}>Start the assessment →</button>
      </div>
    )
  }
  const { archetype, dims, scores } = result
  const ranked = [...result.ranked]
  const loves = ranked.filter(c => tiers[c.key] === 'love')
  const cuts = ranked.filter(c => tiers[c.key] === 'cut')

  return shell(
    <>
      {shared && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--accent)' }}>
          <p className="text-sm text-white">You're viewing someone's shared Money Values results.</p>
          <button type="button" className="btn-primary" onClick={leaveShared}>Find your own →</button>
        </div>
      )}

      {/* Archetype */}
      <div className="card mb-6" style={{ borderColor: 'var(--accent)' }}>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">{shared ? 'Money personality' : 'Your money personality'}</p>
        <div className="flex items-center gap-4 mb-3">
          <span className="text-4xl sm:text-5xl">{archetype.emoji}</span>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-white text-2xl sm:text-3xl break-words">{archetype.name}</h1>
            <p className="font-mono text-sm text-[var(--accent)] tracking-widest">{archetype.code}</p>
          </div>
        </div>
        <p className="text-white text-lg mb-4">{archetype.summary}</p>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <p className="rounded-lg p-3" style={{ background: 'rgba(25,158,112,0.12)' }}><span className="font-bold text-white">Strength: </span><span className="text-[var(--text-muted)]">{archetype.strength}</span></p>
          <p className="rounded-lg p-3" style={{ background: 'rgba(201,133,0,0.12)' }}><span className="font-bold text-white">Watch out: </span><span className="text-[var(--text-muted)]">{archetype.watchOut}</span></p>
        </div>
      </div>

      {/* Dimensions */}
      <div className="card mb-6">
        <h2 className="font-display font-bold text-white text-xl mb-5">Your four money dimensions</h2>
        <div className="flex flex-col gap-6">
          {DIMENSIONS.map(d => <DimensionBar key={d.key} dim={d} value={dims[d.key]} />)}
        </div>
      </div>

      {/* Values */}
      <div className="card mb-6">
        <h2 className="font-display font-bold text-white text-xl mb-1">{shared ? 'Spending values' : 'Your spending values'}</h2>
        <p className="text-sm text-[var(--text-muted)] mb-5">
          Spend big on what you love, keep the middle moderate, and cut hard on the rest.
          {!shared && <> Disagree with a call? Tap a tag to change it{budget ? ' and your budget updates' : ''}.</>}
        </p>
        <div className="flex flex-col gap-3">
          {ranked.map(c => (
            <div key={c.key} className="flex items-center gap-3">
              <span className="text-xl w-7 text-center">{c.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="text-white font-semibold text-sm truncate">{c.label}</span>
                  <span className="text-xs text-[var(--text-muted)]">{Math.round(scores[c.key] * 100)}</span>
                </div>
                <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.max(3, scores[c.key] * 100)}%`, background: TIER_META[tiers[c.key]].color }} />
                </div>
              </div>
              <TierChip tier={tiers[c.key]} onClick={shared ? undefined : () => cycleTier(c.key)} />
            </div>
          ))}
        </div>
        {loves.length > 0 && (
          <p className="text-sm text-[var(--text-muted)] mt-5">
            <span className="text-white font-semibold">Your rich life: </span>
            {loves.map(c => c.label.toLowerCase()).join(', ')}.
            {cuts.length > 0 && <> <span className="text-white font-semibold">Cut without guilt: </span>{cuts.map(c => c.label.toLowerCase()).join(', ')}.</>}
          </p>
        )}
      </div>

      {result.deep
        ? <MindsetCard deep={result.deep} shared={shared} onRedo={shared ? null : startDeep} />
        : !shared && <DeepDiveCta onStart={startDeep} />}

      {/* Budget */}
      {shared ? null : budget ? (
        <>
          <div className="card mb-6">
            <h2 className="font-display font-bold text-white text-xl mb-1">Your values-based budget</h2>
            <p className="text-sm text-[var(--text-muted)] mb-5">
              Take-home pay of about <span className="text-white font-semibold">{usd(budget.takeHome)}/mo</span> after
              federal, FICA and {form.state} taxes, with housing and everyday costs for {placeLabel}.
            </p>
            <PillarStack pillars={budget.pillars} takeHome={budget.takeHome} />
            {budget.lifestyle.housing.stretched && (
              <p className="text-xs mt-3" style={{ color: '#c98500' }}>
                Fixed costs are tight at this income in {placeLabel}, so rich-life and savings money is squeezed.
                Cutting a fixed cost (housing, debt) frees the most room.
              </p>
            )}
          </div>

          <FixedCostsCard budget={budget} prefs={prefs} state={form.state}
            cityName={profile.city && !profile.city.area ? profile.city.name : ''}
            placeLabel={placeLabel} salary={income1 + income2}
            searchCity={form.searchCity ?? ''} zip={form.zip ?? ''}
            onArea={v => setForm(f => ({ ...f, ...v }))} onDeep={startDeep} />

          <div className="card mb-6">
            <h2 className="font-display font-bold text-white text-xl mb-1">Where your rich-life money goes</h2>
            <p className="text-sm text-[var(--text-muted)] mb-5">
              {usd(budget.pillars.richLife)}/mo of guilt-free spending, split by your values instead of a typical household's.
              {budget.freedByCuts > 0 && <> Cutting what you don't care about frees <span className="text-white font-semibold">{usd(budget.freedByCuts)}/mo</span> for what you love.</>}
            </p>
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {budget.spending.map(s => (
                <div key={s.key} className="py-3 flex items-start gap-3" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-xl w-7 text-center">{s.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-semibold text-sm">{s.label}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                        style={{ color: TIER_META[s.tier].color, background: TIER_META[s.tier].bg }}>{TIER_META[s.tier].short}</span>
                    </div>
                    {s.unit && (
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        ≈ {s.unit.money ? usd(s.unit.value) : s.unit.value} {s.unit.label}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-white font-display font-bold">{usd(s.amount)}<span className="text-xs font-normal text-[var(--text-muted)]">/mo</span></p>
                    <p className="text-xs" style={{ color: s.delta >= 0 ? '#199e70' : 'var(--text-muted)' }}>
                      {s.delta >= 0 ? '+' : '−'}{usd(Math.abs(s.delta))} vs typical
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mb-6">
            <div className="card">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">🚗 Cars & driving · {TIER_META[tiers.car].label}</p>
              <p className="font-display font-bold text-white text-2xl">{budget.car.maxPrice > 0 ? `Up to ${usd(budget.car.maxPrice)}` : 'Car-light'}</p>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                {budget.car.tier} tier · {usd(budget.car.monthlyBudget)}/mo for payment, fuel, insurance and upkeep.
              </p>
              <Link to={`/affordability?salary=${income1 + income2}`} onClick={() => trackEvent('money_values_next_step', { tool: 'affordability' })} className="text-sm font-semibold text-[var(--accent)] mt-3 inline-block">
                See cars that fit →
              </Link>
            </div>
            <div className="card">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">🛟 Security & freedom · {TIER_META[tiers.security].label}</p>
              <p className="font-display font-bold text-white text-2xl">{usd(Math.max(0, budget.cushion.total))}/mo</p>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                {usd(Math.max(0, budget.cushion.retirementAndEmergency))} to retirement and your safety net,
                {' '}{usd(Math.max(0, budget.cushion.homeFund))} to a home fund.
              </p>
              <button type="button" onClick={openLifestyle} className="text-sm font-semibold text-[var(--accent)] mt-3 inline-block">
                Plan housing and neighborhoods →
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="card mb-6 text-center">
          <p className="text-white font-bold text-lg mb-1">Turn your values into a budget</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Add your income and state to see how much to put toward each value every month.</p>
          <button type="button" className="btn-primary" onClick={() => { setStep('profile'); top() }}>Add my income →</button>
        </div>
      )}

      {!shared && (
        <NextSteps loves={loves} carTier={tiers.car} budget={budget} gross={hasProfile ? income1 + income2 : 0}
          onLifestyle={openLifestyle} onTool={tool => trackEvent('money_values_next_step', { tool })} />
      )}

      {!shared && (
        <div className="card mb-6">
          <p className="text-white font-bold mb-1">
            {saveStatus === 'saved' ? '✓ Your results are saved' : saveStatus === 'saving' ? 'Saving your results…' : 'Your results are saved on this device'}
          </p>
          <p className="text-sm text-[var(--text-muted)] mb-3">
            {resultId
              ? 'Come back any time on this browser, or use your link to open them on another device or share them. Shared links show your personality and values, never your income or budget.'
              : saveStatus === 'error'
                ? "We couldn't reach our server, so your results are only saved in this browser for now."
                : 'Come back any time on this browser to pick up where you left off.'}
          </p>
          {resultId && (
            <div className="flex gap-2">
              <input className="input-field flex-1 min-w-0 text-sm" readOnly value={shareUrl(resultId)}
                onFocus={e => e.target.select()} aria-label="Link to your results" />
              <button type="button" className="btn-primary shrink-0" onClick={copyLink}>{copied ? 'Copied ✓' : 'Copy link'}</button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        {shared && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={leaveShared}>Take the assessment yourself</button>}
        {!shared && budget && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={() => { setStep('profile'); top() }}>Edit my profile</button>}
        {!shared && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={() => setTierOverrides({})}>Reset tags</button>}
        {!shared && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={start}>Retake the assessment</button>}
        {!shared && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={deleteSaved}>Delete my saved results</button>}
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-6">
        Your personality type is for self-reflection, not a clinical or validated psychometric result. Budgets use
        the same tax and cost-of-living model as our lifestyle calculator and are estimates, not financial advice.
        {' '}{CATEGORIES.length} categories, {QUESTIONS.length} questions{result.deep ? ` plus ${DEEP_QUESTIONS.length} deep-dive questions` : ''}.
      </p>
    </>
  )
}
