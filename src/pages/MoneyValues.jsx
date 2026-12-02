import { useState, useMemo, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { trackEvent } from '../utils/analytics'
import { safeGet, safeSet } from '../utils/safeStorage'
import { AGE_RANGES } from '../utils/lifestyle.js'
import { STATE_LIST } from '../data/lifestyleSurvey'
import { QUESTIONS, DIMENSIONS, LIKERT_LABELS, CATEGORIES } from '../data/moneyValuesQuiz.js'
import { assess, valuesBudget } from '../utils/moneyValues.js'

const usd = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
const pct = n => `${Math.round(n * 100)}%`
const STORAGE_KEY = 'cp_money_values'
const LIFESTYLE_KEY = 'cp_lifestyle_profile'

const DEFAULT_FORM = { married: false, income1: '', income2: '', age: '25-34', state: 'TX', children: 0, debt: '' }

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
      type="button" onClick={onClick} title="Tap to change"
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

export default function MoneyValues() {
  const [step, setStep] = useState('intro') // intro | quiz | profile | results
  const [answers, setAnswers] = useState(() => QUESTIONS.map(() => null))
  const [q, setQ] = useState(0)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [hasProfile, setHasProfile] = useState(false)
  const [tierOverrides, setTierOverrides] = useState({})

  // Restore a saved run, or borrow the profile from the lifestyle calculator.
  useEffect(() => {
    try {
      const saved = JSON.parse(safeGet(STORAGE_KEY) || 'null')
      if (saved?.answers?.length === QUESTIONS.length) {
        setAnswers(saved.answers)
        if (saved.form) setForm(f => ({ ...f, ...saved.form }))
        if (saved.tierOverrides) setTierOverrides(saved.tierOverrides)
        setHasProfile(!!saved.hasProfile)
        if (saved.answers.every(a => a != null)) setStep('results')
        return
      }
      const life = JSON.parse(safeGet(LIFESTYLE_KEY) || 'null')
      if (life?.form) {
        const { married, income1, income2, age, state, children, debt } = life.form
        setForm(f => ({ ...f, married, income1, income2, age, state, children, debt }))
      }
    } catch { /* ignore corrupt cache */ }
  }, [])

  const complete = answers.every(a => a != null)
  const result = useMemo(() => (complete ? assess(answers) : null), [answers, complete])
  const tiers = useMemo(() => (result ? { ...result.tiers, ...tierOverrides } : {}), [result, tierOverrides])

  const income1 = Number(form.income1) || 0
  const income2 = form.married ? Number(form.income2) || 0 : 0
  const profile = useMemo(() => ({
    incomes: form.married ? [income1, income2] : [income1],
    age: form.age, state: form.state, married: form.married,
    children: form.children, roommates: 0,
    debtMonthly: Number(form.debt) || 0, savedForHome: 0,
  }), [form, income1, income2])

  const budget = useMemo(
    () => (result && hasProfile && income1 > 0 ? valuesBudget(profile, result.scores, tiers) : null),
    [result, hasProfile, income1, profile, tiers],
  )

  useEffect(() => {
    if (step !== 'results') return
    try { safeSet(STORAGE_KEY, JSON.stringify({ answers, form, tierOverrides, hasProfile })) } catch { /* storage blocked */ }
  }, [step, answers, form, tierOverrides, hasProfile])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const top = () => window.scrollTo?.({ top: 0 })

  function start() {
    setAnswers(QUESTIONS.map(() => null))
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

  function cycleTier(key) {
    setTierOverrides(o => ({ ...o, [key]: NEXT_TIER[tiers[key]] }))
  }

  const shell = children => (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 px-4 sm:px-6 pt-24 pb-16">
        <div className="max-w-3xl mx-auto">{children}</div>
      </main>
      <Footer />
    </div>
  )

  // ── Intro ──
  if (step === 'intro') {
    return shell(
      <>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-3">Beta · Money Values Assessment</p>
        <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl mb-3">What do you actually love spending on?</h1>
        <p className="text-[var(--text-muted)] text-lg mb-6">
          A rich life isn't about spending less on everything. It's about spending big on the few things you love,
          and cutting hard on the things you don't care about. Answer {QUESTIONS.length} quick questions to find
          your money personality and your top spending values. Then we'll build a budget around them.
        </p>
        <div className="grid sm:grid-cols-3 gap-3 mb-8">
          {[
            ['🧠', 'Your money personality', 'One of 16 types across four dimensions'],
            ['🎯', 'Your spending values', '12 categories ranked: love, like or cut'],
            ['💵', 'A values-based budget', 'Built from your income, state and household'],
          ].map(([e, t, s]) => (
            <div key={t} className="card">
              <span className="text-2xl">{e}</span>
              <p className="text-white font-bold mt-2">{t}</p>
              <p className="text-sm text-[var(--text-muted)]">{s}</p>
            </div>
          ))}
        </div>
        <button type="button" className="btn-primary" onClick={start}>Start the assessment →</button>
        <p className="text-xs text-[var(--text-muted)] mt-6">
          About 4 minutes. Inspired by research on personal values and money attitudes; it's a self-reflection
          tool, not a clinical or validated psychometric test. Budget figures are estimates for education, not
          financial advice.
        </p>
      </>
    )
  }

  // ── Quiz ──
  if (step === 'quiz') {
    const item = QUESTIONS[q]
    const progress = (q / QUESTIONS.length) * 100
    return shell(
      <>
        <div className="flex items-center justify-between mb-3 text-sm text-[var(--text-muted)]">
          <button type="button" className="hover:text-white disabled:opacity-40" disabled={q === 0} onClick={() => setQ(q - 1)}>← Back</button>
          <span>{q + 1} of {QUESTIONS.length}</span>
        </div>
        <div className="h-1.5 rounded-full mb-8 overflow-hidden" style={{ background: 'var(--border)' }}>
          <div className="h-full transition-all" style={{ width: `${progress}%`, background: 'var(--accent)' }} />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
          {item.type === 'likert' ? 'How true is this for you?' : 'Pick the one that fits best'}
        </p>
        <h2 className="font-display font-bold text-white text-2xl sm:text-3xl mb-8">{item.text}</h2>

        {item.type === 'likert' ? (
          <div className="grid gap-2 sm:grid-cols-5">
            {LIKERT_LABELS.map((label, i) => {
              const v = i + 1
              const on = answers[q] === v
              return (
                <button key={v} type="button" onClick={() => answer(v)}
                  className="card text-center py-3 sm:py-4 transition-colors hover:border-[var(--accent)]"
                  style={on ? { borderColor: 'var(--accent)', background: 'var(--accent-muted)' } : undefined}>
                  <span className="block font-display font-bold text-xl" style={{ color: on ? 'var(--accent)' : 'white' }}>
                    {['−−', '−', '·', '+', '++'][i]}
                  </span>
                  <span className="block text-xs text-[var(--text-muted)] mt-1">{label}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="grid gap-3">
            {item.options.map((o, i) => {
              const on = answers[q] === i
              return (
                <button key={o.label} type="button" onClick={() => answer(i)}
                  className="card text-left flex items-center gap-4 transition-colors hover:border-[var(--accent)]"
                  style={on ? { borderColor: 'var(--accent)', background: 'var(--accent-muted)' } : undefined}>
                  <span className="text-3xl">{o.emoji}</span>
                  <span className="text-white font-semibold">{o.label}</span>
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
        <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl mb-3">Now, your financial profile</h1>
        <p className="text-[var(--text-muted)] text-lg mb-8">
          We'll turn your values into a monthly plan using real take-home pay, taxes and cost of living for your state.
        </p>
        <div className="card flex flex-col gap-6">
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
              <select className="input-field" value={form.state} onChange={e => set('state', e.target.value)}>
                {STATE_LIST.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Children">
            <Segmented value={form.children} onChange={v => set('children', v)}
              options={[{ value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3+' }]} />
          </Field>
          <Field label="Monthly debt payments" hint="Student loans, credit cards, existing car loan. Leave blank if none.">
            <MoneyInput value={form.debt} onChange={v => set('debt', v)} placeholder="0" />
          </Field>
          <div className="flex flex-wrap gap-3 items-center">
            <button type="button" className="btn-primary disabled:opacity-50" disabled={!(income1 > 0)}
              onClick={() => { setHasProfile(true); setStep('results'); trackEvent('money_values_budget', { state: form.state }); top() }}>
              See my results →
            </button>
            <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white"
              onClick={() => { setHasProfile(false); setStep('results'); top() }}>
              Skip: just show my values
            </button>
          </div>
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
      {/* Archetype */}
      <div className="card mb-6" style={{ borderColor: 'var(--accent)' }}>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Your money personality</p>
        <div className="flex items-center gap-4 mb-3">
          <span className="text-5xl">{archetype.emoji}</span>
          <div>
            <h1 className="font-display font-extrabold text-white text-3xl">{archetype.name}</h1>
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
        <h2 className="font-display font-bold text-white text-xl mb-1">Your spending values</h2>
        <p className="text-sm text-[var(--text-muted)] mb-5">
          Spend big on what you love, keep the middle moderate, and cut hard on the rest.
          Disagree with a call? Tap a tag to change it{budget ? ' and your budget updates' : ''}.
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
              <TierChip tier={tiers[c.key]} onClick={() => cycleTier(c.key)} />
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

      {/* Budget */}
      {budget ? (
        <>
          <div className="card mb-6">
            <h2 className="font-display font-bold text-white text-xl mb-1">Your values-based budget</h2>
            <p className="text-sm text-[var(--text-muted)] mb-5">
              Take-home pay of about <span className="text-white font-semibold">{usd(budget.takeHome)}/mo</span> after
              federal, FICA and {form.state} taxes.
            </p>
            <PillarStack pillars={budget.pillars} takeHome={budget.takeHome} />
            {budget.lifestyle.housing.stretched && (
              <p className="text-xs mt-3" style={{ color: '#c98500' }}>
                Fixed costs are tight at this income in {form.state}, so rich-life and savings money is squeezed.
                Cutting a fixed cost (housing, debt) frees the most room.
              </p>
            )}
          </div>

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
              <Link to={`/affordability?salary=${income1 + income2}`} className="text-sm font-semibold text-[var(--accent)] mt-3 inline-block">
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
              <Link to="/lifestyle" className="text-sm font-semibold text-[var(--accent)] mt-3 inline-block">
                Plan housing and neighborhoods →
              </Link>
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

      <div className="flex flex-wrap gap-3 items-center">
        {budget && <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={() => { setStep('profile'); top() }}>Edit my profile</button>}
        <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={() => setTierOverrides({})}>Reset tags</button>
        <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white" onClick={start}>Retake the assessment</button>
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-6">
        Your personality type is for self-reflection, not a clinical or validated psychometric result. Budgets use
        the same tax and cost-of-living model as our lifestyle calculator and are estimates, not financial advice.
        {' '}{CATEGORIES.length} categories, {QUESTIONS.length} questions.
      </p>
    </>
  )
}
