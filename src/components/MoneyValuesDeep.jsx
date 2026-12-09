import { Link } from 'react-router-dom'
import { DEEP_QUESTIONS, MINDSETS, SPENDING_STYLES, TRIGGERS } from '../data/moneyValuesDeep.js'
import { fixedCostPlan, listingArea } from '../utils/fixedCostPlan.js'
import { trackEvent } from '../utils/analytics'

const usd = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

// Offer on the results page until the deep dive is done.
export function DeepDiveCta({ onStart }) {
  return (
    <div className="card mb-6" style={{ borderColor: '#3987e5' }}>
      <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#3987e5' }}>Optional · about 3 minutes</p>
      <h2 className="font-display font-bold text-white text-xl mb-1">Go deeper: {DEEP_QUESTIONS.length} subtler questions</h2>
      <p className="text-sm text-[var(--text-muted)] mb-4">
        Real purchases you were glad of or regret, what you'd cut first, how paying feels, and how you'd pick a home and a car.
        It sharpens your results, shows the money beliefs behind your spending, and tunes your fixed costs to how you'd actually live.
      </p>
      <button type="button" className="btn-primary w-full sm:w-auto !whitespace-normal" onClick={onStart}>Start the deep dive →</button>
    </div>
  )
}

function StyleMeter({ value }) {
  const pos = (value + 1) / 2 * 100
  return (
    <div>
      <div className="flex justify-between text-xs text-[var(--text-muted)] mb-1.5">
        <span>Careful</span><span>Free spender</span>
      </div>
      <div className="relative h-2 rounded-full" style={{ background: 'var(--border)' }} role="img"
        aria-label={`Pain of paying: ${value < 0 ? 'careful' : 'free'} side of the scale`}>
        <div className="absolute top-0 bottom-0 w-px" style={{ left: '50%', background: 'var(--text-muted)', opacity: 0.5 }} />
        <div className="absolute -top-1 w-4 h-4 rounded-full border-2"
          style={{ left: `calc(${pos}% - 8px)`, background: '#3987e5', borderColor: 'var(--bg)' }} />
      </div>
    </div>
  )
}

const BELIEF_LABEL = { vigilance: 'Guarding', avoidance: 'Avoiding', status: 'Signaling', worship: 'Striving' }

// The deep dive's read-out: money belief, pain of paying, overspending trigger.
export function MindsetCard({ deep, onRedo, shared }) {
  const mind = deep.mindset ? MINDSETS[deep.mindset] : null
  const style = SPENDING_STYLES.find(s => s.key === deep.spendingStyle)
  const trigger = deep.trigger ? TRIGGERS[deep.trigger] : null
  return (
    <div className="card mb-6">
      <h2 className="font-display font-bold text-white text-xl mb-1">{shared ? 'Money mindset' : 'Your money mindset'}</h2>
      <p className="text-sm text-[var(--text-muted)] mb-5">From the deep dive. Your spending values above now include these answers too.</p>

      <div className="flex items-start gap-3 mb-4">
        <span className="text-3xl">{mind?.emoji ?? '⚖️'}</span>
        <div className="min-w-0">
          <p className="text-white font-bold">{mind?.name ?? 'No strong money belief'}</p>
          <p className="text-sm text-[var(--text-muted)]">{mind?.summary ?? 'None of the four belief patterns stands out. Your money decisions are driven more by your values than by money fears or hopes.'}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
        {Object.entries(deep.mindsets).map(([k, v]) => (
          <div key={k} className="rounded-lg border p-2" style={{ borderColor: deep.mindset === k ? 'var(--accent)' : 'var(--border)' }}>
            <p className="text-xs text-[var(--text-muted)]">{BELIEF_LABEL[k]}</p>
            <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: 'var(--border)' }}>
              <div className="h-full rounded-full" style={{ width: `${Math.max(3, v * 100)}%`, background: deep.mindset === k ? 'var(--accent)' : '#3987e5' }} />
            </div>
          </div>
        ))}
      </div>

      <p className="text-white font-bold mb-1">{style.name}</p>
      <p className="text-sm text-[var(--text-muted)] mb-3">{style.summary}</p>
      <StyleMeter value={deep.style} />

      {!shared && (
        <div className="grid sm:grid-cols-2 gap-3 text-sm mt-5">
          {mind && <p className="rounded-lg p-3" style={{ background: 'rgba(25,158,112,0.12)' }}><span className="font-bold text-white">Try this: </span><span className="text-[var(--text-muted)]">{mind.tip}</span></p>}
          <p className="rounded-lg p-3" style={{ background: 'rgba(57,135,229,0.12)' }}><span className="font-bold text-white">Your spending style: </span><span className="text-[var(--text-muted)]">{style.tip}</span></p>
          {trigger && <p className="rounded-lg p-3" style={{ background: 'rgba(201,133,0,0.12)' }}><span className="font-bold text-white">You overspend {trigger.label}: </span><span className="text-[var(--text-muted)]">{trigger.tip}</span></p>}
        </div>
      )}
      {!shared && onRedo && (
        <button type="button" className="text-sm text-[var(--text-muted)] hover:text-white mt-4" onClick={onRedo}>Redo the deep dive</button>
      )}
    </div>
  )
}

// "Lock in your fixed costs": targets from the location data plus pre-filtered
// listing and comparison searches. searchCity / zip are browser-only fields.
export function FixedCostsCard({ budget, prefs, state, cityName, placeLabel, salary, searchCity, zip, onArea, onDeep }) {
  const area = listingArea({ city: searchCity || cityName || '', state, zip })
  const items = fixedCostPlan({ budget, prefs, area, placeLabel, salary })
  const track = (item, link) => trackEvent('money_values_listing', { category: item, site: link.site })
  return (
    <div className="card mb-6">
      <h2 className="font-display font-bold text-white text-xl mb-1">Lock in your fixed costs</h2>
      <p className="text-sm text-[var(--text-muted)] mb-4">
        Your fixed costs come to <span className="text-white font-semibold">{usd(budget.pillars.fixed)}/mo</span>. Here's the target for each one,
        from real cost data for {placeLabel}, and where to shop for it with the filters already set.
      </p>
      <div className="grid grid-cols-[1fr_7rem] gap-2 mb-1">
        <input className="input-field text-sm" value={searchCity} placeholder={cityName || 'City for listing searches'}
          onChange={e => onArea({ searchCity: e.target.value })} aria-label="City for listing searches" />
        <input className="input-field text-sm" value={zip} placeholder="ZIP" inputMode="numeric" maxLength={5}
          onChange={e => onArea({ zip: e.target.value.replace(/\D/g, '').slice(0, 5) })} aria-label="ZIP code for listing searches" />
      </div>
      <p className="text-xs text-[var(--text-muted)] mb-4">Used only to build the search links below. It stays in this browser.</p>
      {!prefs && (
        <p className="text-xs mb-4 rounded-lg p-2.5" style={{ background: 'rgba(57,135,229,0.12)', color: 'var(--text-muted)' }}>
          These use typical choices. <button type="button" className="font-semibold" style={{ color: '#3987e5' }} onClick={onDeep}>Take the deep dive</button> to tune them to the home, commute and car you'd actually pick.
        </p>
      )}
      <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
        {items.map(it => (
          <div key={it.key} className="py-4" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-start gap-3">
              <span className="text-xl w-7 text-center">{it.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="text-white font-semibold text-sm">{it.title}</span>
                  <span className="text-white font-display font-bold shrink-0">{usd(it.amount)}<span className="text-xs font-normal text-[var(--text-muted)]">/mo</span></span>
                </div>
                <p className="text-sm text-white mt-0.5">{it.headline}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">{it.detail}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1"><span className="text-white">Tip: </span>{it.tip}</p>
                {it.links.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {it.links.map(l => l.internal ? (
                      <Link key={l.label} to={l.url} onClick={() => track(it.key, l)}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
                        {l.label} →
                      </Link>
                    ) : (
                      <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => track(it.key, l)}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border text-white" style={{ borderColor: 'var(--border)' }}>
                        {l.label} ↗
                      </a>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-[var(--text-muted)] mt-2 opacity-80">{it.source}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-3">
        Listing links open other sites. Cash Pedal isn't affiliated with them, and their prices and availability are their own.
      </p>
    </div>
  )
}
