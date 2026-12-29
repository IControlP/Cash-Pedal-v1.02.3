import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import NotFound from './NotFound'
import TrustLine from '../components/TrustLine'
import { Faq, Table } from '../components/ContentSections'
import { ROUTE_META } from '../data/seo'
import { STATE_LIST } from '../data/lifestyleSurvey'
import { STATES, takeHome, maxHomePrice, ownCostMonthly, MORTGAGE } from '../utils/lifestyle'
import { CITIES, salaryEquivalent, cityPath, statePath } from '../data/costOfLiving'
import { INCOME_LEVELS, incomePath } from '../data/incomePages'
import { trackUsage } from '../utils/usage'

// Landing pages named for the calculators people search for
// (/take-home-pay-calculator, /rent-affordability-calculator, …). Each gives a
// quick estimate from the site's own models and hands off, pre-filled, to the
// full tool. Copy, FAQs and SEO live in src/data/seo.js (ROUTE_META[path]);
// the server pre-renders a worked example (ai-search.js).

const money = n => '$' + Math.round(n).toLocaleString('en-US')
const cents = n => '$' + n.toFixed(2)
const CITIES_BY_STATE = {}
for (const c of CITIES) (CITIES_BY_STATE[c.state] ??= []).push(c)
for (const l of Object.values(CITIES_BY_STATE)) l.sort((a, b) => b.pop - a.pop)
const cityById = id => CITIES.find(c => c.id === id) ?? null
const nearestIncome = s => INCOME_LEVELS.reduce((b, l) => (Math.abs(l - s) < Math.abs(b - s) ? l : b))
const lifestyleUrl = (s, st, cityId) => `/lifestyle?income=${s}&state=${st}${cityId ? `&city=${encodeURIComponent(cityId)}` : ''}`

// Lender-style maximum: principal, interest, tax, insurance and PMI only.
function maxPitiPrice(budget, taxPct) {
  let lo = 0
  let hi = 5_000_000
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const c = ownCostMonthly(mid, taxPct)
    if (c.pi + c.tax + c.ins + c.pmi > budget) hi = mid
    else lo = mid
  }
  return Math.floor(lo / 1000) * 1000
}

const HOW = {
  'take-home': ['Federal income tax on your salary after the 2026 standard deduction', 'Social Security (6.2% up to the wage base) and Medicare (1.45%)', 'Your state\'s 2026 income tax, where it applies'],
  rent: ['30% of gross income — the classic affordability line', '25% of take-home pay — a more comfortable budget', 'The landlord 40x rule — what you need to get approved', 'Median one-bedroom rent where you live, from Census data'],
  house: ['28% of gross income for housing', 'Lender view: mortgage, property tax, insurance and PMI', 'Owner view: the same plus about 1% a year for upkeep', 'Your state\'s effective property tax rate; 10% down, 30 years at 6.75%'],
  col: ['Federal, FICA and state income tax in each place', 'Median rent for the same size home', 'Local prices for goods and services (BEA regional price parities)'],
  car: ['Loan payment with 20% down over 48 months at 6.5%', 'Gas, insurance, maintenance and registration for your state', 'Budgets at 10%, 15% and 20% of gross income'],
}

const TOOL = {
  'take-home': { label: 'See what this paycheck can afford →', name: 'lifestyle calculator' },
  rent: { label: 'Find neighborhoods that fit →', name: 'lifestyle calculator' },
  house: { label: 'Compare renting and buying →', name: 'lifestyle calculator' },
  col: { label: 'See your full budget after the move →', name: 'lifestyle calculator' },
  car: { label: 'See the cars that fit →', name: 'car affordability calculator' },
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">{label}</span>
      {children}
    </label>
  )
}

function StateSelect({ value, onChange }) {
  return (
    <select className="input-field w-full" value={value} onChange={e => onChange(e.target.value)} aria-label="State">
      {STATE_LIST.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
    </select>
  )
}

function CitySelect({ state, value, onChange }) {
  return (
    <select className="input-field w-full" value={value} onChange={e => onChange(e.target.value)} aria-label="City">
      <option value="">Statewide</option>
      {(CITIES_BY_STATE[state] ?? []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  )
}

function Result({ children }) {
  return <div className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">{children}</div>
}

// Dollar figures stay on one line; `wrap` lets a longer value (a salary plus a
// city name) break between words instead.
function Big({ label, value, sub, wrap = false }) {
  return (
    <div>
      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wide">{label}</div>
      <div className={`font-display font-extrabold text-white sm:text-2xl ${wrap ? 'text-lg' : 'text-base whitespace-nowrap'}`}>{value}</div>
      {sub && <div className="text-xs text-[var(--text-muted)]">{sub}</div>}
    </div>
  )
}

export default function CalculatorLanding() {
  const { pathname, search } = useLocation()
  const meta = ROUTE_META[pathname.replace(/\/+$/, '')]
  const kind = meta?.landing
  const qs = new URLSearchParams(search)
  const qState = (qs.get('state') || '').toUpperCase()
  const [salary, setSalary] = useState(() => (qs.get('income') || qs.get('salary') || '75000').replace(/[^0-9]/g, ''))
  const [state, setState] = useState(STATES[qState] ? qState : 'TX')
  // The cost-of-living estimator starts from Austin → Denver, matching the
  // server-rendered example, unless the URL names a place.
  const [city, setCity] = useState(qs.get('city') || (kind === 'col' && !STATES[qState] ? 'TX|Austin' : ''))
  const [married, setMarried] = useState(false)
  const [toState, setToState] = useState('CO')
  const [toCity, setToCity] = useState('CO|Denver')
  const [car, setCar] = useState(null)

  useEffect(() => {
    if (!meta) return
    document.title = meta.title
    trackUsage(`visit_calc_${kind.replace('-', '_')}`)
  }, [meta, kind])

  const s = Math.min(10_000_000, Number(salary) || 0)
  const valid = s >= 10000

  // The car solver pulls in the vehicle database, so it loads only here.
  useEffect(() => {
    if (kind !== 'car' || !valid) return
    let live = true
    import('../utils/affordability').then(A => {
      if (live) setCar(A.solveAffordablePrice(s, { userState: state, annualMiles: A.DEFAULT_ANNUAL_MILES, rate: 6.5, loanTerm: 48, downPct: 20 }))
    })
    return () => { live = false }
  }, [kind, s, state, valid])

  const result = useMemo(() => {
    if (!valid || !kind) return null
    const fromCity = city && city.startsWith(`${state}|`) ? cityById(city) : null
    if (kind === 'take-home') return { t: takeHome([s], state, married, 0) }
    if (kind === 'rent') {
      const t = takeHome([s], state, false, 0)
      const row = fromCity ?? STATES[state]
      return { r30: s * 0.3 / 12, r25: t.monthly * 0.25, r40: s / 40, median: row.rent[1], place: fromCity ? `${fromCity.name}, ${state}` : STATE_LIST.find(x => x[0] === state)[1], fromCity }
    }
    if (kind === 'house') {
      const tax = STATES[state].propTaxPct
      const budget = s * 0.28 / 12
      const comfy = maxHomePrice(budget, tax)
      return { budget, tax, comfy, lender: maxPitiPrice(budget, tax), parts: ownCostMonthly(comfy, tax), cash: comfy * (MORTGAGE.downPct + MORTGAGE.closingPct), median: STATES[state].medianHome }
    }
    if (kind === 'col') {
      const to = toCity && toCity.startsWith(`${toState}|`) ? cityById(toCity) : null
      const eq = salaryEquivalent(s, { state, city: fromCity }, { state: toState, city: to })
      const name = (st, c) => (c ? `${c.name}, ${st}` : STATE_LIST.find(x => x[0] === st)[1])
      return { eq: eq.income, from: name(state, fromCity), to: name(toState, to), toCity: to, fromCity }
    }
    return null
  }, [kind, s, valid, state, city, married, toState, toCity])

  if (!meta || !kind) return <NotFound />
  const cityId = kind === 'col' || kind === 'rent' ? (city.startsWith(`${state}|`) ? city : '') : ''
  const toolUrl = kind === 'car' ? `/affordability?salary=${s}` : lifestyleUrl(s, state, cityId)

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 pt-20 pb-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10">
          <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">
            <span className="w-4 h-px bg-[var(--accent)]" />Free calculator
          </div>
          <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl leading-tight mt-1 mb-3">{meta.h1}</h1>
          <TrustLine className="mb-5" />

          <section className="card mb-6" style={{ borderColor: 'rgba(255,184,0,0.35)' }}>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label={kind === 'col' ? 'Your salary now' : 'Annual salary'}>
                <input className="input-field w-full" inputMode="numeric" value={salary} onChange={e => setSalary(e.target.value.replace(/[^0-9]/g, ''))} aria-label="Annual salary" />
              </Field>
              <Field label={kind === 'col' ? 'You live in' : 'State'}>
                <StateSelect value={state} onChange={v => { setState(v); setCity('') }} />
              </Field>
              {(kind === 'rent' || kind === 'col') && (
                <Field label={kind === 'col' ? 'City now (optional)' : 'City (optional)'}>
                  <CitySelect state={state} value={city} onChange={setCity} />
                </Field>
              )}
              {kind === 'take-home' && (
                <Field label="Filing status">
                  <select className="input-field w-full" value={married ? 'm' : 's'} onChange={e => setMarried(e.target.value === 'm')} aria-label="Filing status">
                    <option value="s">Single</option>
                    <option value="m">Married filing jointly (one earner)</option>
                  </select>
                </Field>
              )}
              {kind === 'col' && (
                <>
                  <Field label="Moving to"><StateSelect value={toState} onChange={v => { setToState(v); setToCity('') }} /></Field>
                  <Field label="City (optional)"><CitySelect state={toState} value={toCity} onChange={setToCity} /></Field>
                </>
              )}
            </div>

            {!valid && <p className="text-sm text-[var(--text-muted)] mt-4">Enter a salary of at least $10,000.</p>}

            {valid && kind === 'take-home' && result && (
              <Result>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                  <Big label="Per year" value={money(result.t.annual)} />
                  <Big label="Per month" value={money(result.t.monthly)} />
                  <Big label="Every 2 weeks" value={money(result.t.annual / 26)} />
                  <Big label="Per hour" value={cents(result.t.annual / 2080)} sub="40 h/week" />
                </div>
                <Table head={['Tax', 'Per year']} rows={[['Federal income tax', money(result.t.federal)], ['Social Security & Medicare', money(result.t.fica)], ['State income tax', result.t.state ? money(result.t.state) : 'None'], ['Total', money(result.t.federal + result.t.fica + result.t.state)]]} />
              </Result>
            )}

            {valid && kind === 'rent' && result && (
              <Result>
                <div className="grid grid-cols-3 gap-4 mb-3">
                  <Big label="30% rule" value={money(result.r30)} sub="max / month" />
                  <Big label="Comfortable" value={money(result.r25)} sub="25% of take-home" />
                  <Big label="40x rule" value={money(result.r40)} sub="to get approved" />
                </div>
                <p className="text-sm text-[var(--text-muted)]">
                  The median one-bedroom in {result.place} rents for {money(result.median)} a month including utilities, which is {result.median <= result.r25 ? 'within your comfortable budget' : result.median <= result.r30 ? 'within the 30% rule but above the comfortable budget' : 'above the 30% rule — consider a roommate or a cheaper area'}.
                </p>
              </Result>
            )}

            {valid && kind === 'house' && result && (
              <Result>
                <div className="grid grid-cols-2 gap-4 mb-3">
                  <Big label="Comfortable price" value={money(result.comfy)} sub="full cost, upkeep included" />
                  <Big label="Lender-style max" value={money(result.lender)} sub="mortgage, tax, insurance, PMI" />
                </div>
                <Table head={['Monthly cost', 'Amount']} rows={[['Mortgage (principal & interest)', money(result.parts.pi)], [`Property tax (${result.tax}%)`, money(result.parts.tax)], ['Insurance', money(result.parts.ins)], ['PMI', money(result.parts.pmi)], ['Upkeep (1% a year)', money(result.parts.maint)], ['Total (28% of gross)', money(result.budget)]]} />
                <p className="text-sm text-[var(--text-muted)] mt-3">Cash needed up front: about {money(result.cash)}. The median home in your state is worth {money(result.median)}.</p>
              </Result>
            )}

            {valid && kind === 'col' && result && (
              <Result>
                <Big wrap label={`${money(s)} in ${result.from} equals`} value={`${money(result.eq)} in ${result.to}`} sub={`${result.eq >= s ? '+' : ''}${(Math.round((result.eq / s - 1) * 1000) / 10)}% for the same buying power (single adult)`} />
                <div className="flex flex-wrap gap-3 mt-3 text-sm">
                  <Link className="text-[var(--accent)] underline" to={result.fromCity ? cityPath(result.fromCity) : statePath(state)}>Cost of living in {result.from}</Link>
                  <Link className="text-[var(--accent)] underline" to={result.toCity ? cityPath(result.toCity) : statePath(toState)}>Cost of living in {result.to}</Link>
                </div>
              </Result>
            )}

            {valid && kind === 'car' && (
              <Result>
                {car ? (
                  <div className="grid grid-cols-3 gap-4">
                    <Big label="Conservative" value={car.conservative ? money(car.conservative) : 'Used, cash'} sub="10% of income" />
                    <Big label="Comfortable" value={car.comfortable ? money(car.comfortable) : 'Used, cash'} sub="15% of income" />
                    <Big label="Stretch" value={car.aggressive ? money(car.aggressive) : 'Used, cash'} sub="20% of income" />
                  </div>
                ) : <p className="text-sm text-[var(--text-muted)]">Calculating…</p>}
              </Result>
            )}

            {valid && (
              <Link to={toolUrl} className="btn-primary inline-block mt-5 text-sm text-center" style={{ whiteSpace: 'normal' }}
                onClick={() => trackUsage(`calc_handoff_${kind.replace('-', '_')}`)}>
                {TOOL[kind].label}
              </Link>
            )}
          </section>

          <section className="card mb-6">
            <h2 className="font-display font-bold text-white text-xl mb-3">How this calculator works</h2>
            <p className="text-[var(--text-muted)] leading-relaxed mb-3">{meta.intro[0]}</p>
            <ul className="list-disc pl-5 text-[var(--text-muted)] space-y-1 mb-3">
              {HOW[kind].map(h => <li key={h}>{h}</li>)}
            </ul>
            <p className="text-[var(--text-muted)] leading-relaxed">{meta.intro[1]}</p>
            <p className="text-sm mt-3">
              <Link to="/methodology" className="text-[var(--accent)] underline">Full methodology and data sources</Link>
              {valid && kind !== 'col' && <> · <Link to={incomePath(nearestIncome(s))} className="text-[var(--accent)] underline">Everything about a {money(nearestIncome(s))} salary</Link></>}
            </p>
          </section>

          <Faq items={meta.faq} />
          <p className="text-xs text-[var(--text-muted)]">Estimates only, not financial or tax advice. Uses the same models as the full {TOOL[kind].name}.</p>
        </div>
      </main>
      <Footer />
    </div>
  )
}

