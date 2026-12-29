import express from 'express'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { readFileSync } from 'fs'
import pg from 'pg'
import crypto from 'crypto'
import Stripe from 'stripe'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import compression from 'compression'
import { registerAiSearchRoutes, createSpaHandler, refreshPageVersions } from './ai-search.js'
import { assess, validAnswers, validDeepAnswers, cleanTierOverrides, INCOME_BANDS } from './src/utils/moneyValues.js'
import { DEEP_VERSION as MONEY_VALUES_DEEP_VERSION, MINDSET_KEYS as MONEY_VALUES_MINDSETS } from './src/data/moneyValuesDeep.js'
import { QUIZ_VERSION as MONEY_VALUES_QUIZ_VERSION, CATEGORY_KEYS as MONEY_VALUES_CATEGORIES } from './src/data/moneyValuesQuiz.js'
import { AGE_RANGES } from './src/utils/lifestyle.js'

const { Pool } = pg
const __dirname = dirname(fileURLToPath(import.meta.url))
const app = express()

// Vehicle database — loaded once at boot. Used to validate search-tracking input
// so the market-analytics tables only ever store real make/model combinations.
let VEHICLES = {}
try {
  VEHICLES = JSON.parse(readFileSync(join(__dirname, 'src', 'data', 'vehicles.json'), 'utf8'))
} catch (err) {
  console.warn('[market] could not load vehicles.json — search validation will reject all input:', err.message)
}

// Trust Railway's single load-balancer hop so req.ip reflects the real client IP
// rather than the proxy's IP. This also prevents X-Forwarded-For spoofing at the
// left-most position since Railway appends (not prepends) the real client IP.
app.set('trust proxy', 1)

// One canonical host: permanently redirect www.cashpedal.io → cashpedal.io so
// search engines index a single copy of each page instead of splitting
// ranking signals across two hostnames. Registered first so it also covers
// static assets and /api.
app.use((req, res, next) => {
  if (req.hostname === 'www.cashpedal.io') {
    return res.redirect(301, `https://cashpedal.io${req.originalUrl}`)
  }
  next()
})

const PORT             = process.env.PORT || 3000
const APP_URL          = (process.env.APP_URL || 'https://cashpedal.io').replace(/\/$/, '')
const PRICE_ID         = process.env.STRIPE_PRICE_ID || ''
const ONE_TIME_PRICE_ID = process.env.STRIPE_ONE_TIME_PRICE_ID || ''
const WEBHOOK_SEC      = process.env.STRIPE_WEBHOOK_SECRET || ''

const MAX_DEVICES        = 2
const DEVICE_EXPIRY_DAYS = 30
const ACCESS_DAYS        = 60

// Email-funnel bonus credits — granted once per email in exchange for name + email
const BONUS_CREDITS = 5

// Allowlists for the first-party usage tracker
const USAGE_FEATURES = new Set([
  'visit_tco', 'visit_compare', 'visit_salary', 'visit_checklist',
  'tco_detailed', 'checklist_generated', 'salary_pro', 'compare_unlock',
  'salary_add_to_compare', 'visit_affordability', 'visit_guide', 'visit_cost_of_living', 'visit_income',
  'visit_calc_take_home', 'visit_calc_rent', 'visit_calc_house', 'visit_calc_col', 'visit_calc_car', 'calc_handoff_take_home', 'calc_handoff_rent', 'calc_handoff_house', 'calc_handoff_col', 'calc_handoff_car',
])
const USAGE_GATES = new Set(['free', 'bonus', 'subscribed'])

// Valid US state / territory codes for the market-analytics search tracker.
const US_STATES = new Set([
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY','DC',
])

// Rolling window (days) used for all public market-analytics aggregations.
const MARKET_WINDOW_DAYS = 90
// Retention window for raw search rows (pseudonymous — keyed only by session UUID).
const MARKET_RETENTION_DAYS = 365
// Admin key that unlocks the full, sellable per-state insights export.
const INSIGHTS_API_KEY = (process.env.INSIGHTS_API_KEY || '').trim()
// Emails that bypass all subscription and device checks — configure via env var
// PRO_USER_EMAILS=pro@cashpedal.io,owner@example.com
const PRO_USERS_SERVER = new Set(
  (process.env.PRO_USER_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
)

// Promo codes that grant pro access — configure via env var
// PROMO_CODES=Sumo2026!,AnotherCode
const PROMO_CODES = new Set(
  (process.env.PROMO_CODES || '')
    .split(',')
    .map(c => c.trim())
    .filter(Boolean)
)

// Limited beta promo code — unlike PROMO_CODES (unlimited, permanent), this
// code is capped at a fixed number of redemptions and each grant expires.
// Redemptions are keyed by the anonymous browser session UUID and counted in
// the promo_redemptions table, so the cap survives restarts and redeploys.
// Matching is case-insensitive; override the code via BETA_PROMO_CODE.
const BETA_PROMO_CODE            = (process.env.BETA_PROMO_CODE || 'BETAPEDAL50').trim().toUpperCase()
const BETA_PROMO_MAX_REDEMPTIONS = 50
const BETA_PROMO_ACCESS_DAYS     = 30

// ── Stripe ────────────────────────────────────────────
const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null

// ── Stripe webhook must receive the raw body ──────────
// Register BEFORE express.json() so the body isn't pre-parsed
app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe) return res.status(503).send('Payments not configured')

  const sig = req.headers['stripe-signature']
  let event
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, WEBHOOK_SEC)
  } catch (err) {
    console.error('[webhook] sig fail:', err.message)
    return res.status(400).send('Webhook signature verification failed')
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        const email = (session.customer_details?.email || '').toLowerCase()
        if (!email || !pool) break

        if (session.mode === 'subscription') {
          const sub = await stripe.subscriptions.retrieve(session.subscription)
          await pool.query(
            `INSERT INTO subscribers
               (email, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end, purchase_type)
             VALUES ($1,$2,$3,'active',to_timestamp($4),'subscription')
             ON CONFLICT (email) DO UPDATE SET
               stripe_customer_id     = EXCLUDED.stripe_customer_id,
               stripe_subscription_id = EXCLUDED.stripe_subscription_id,
               subscription_status    = 'active',
               current_period_end     = to_timestamp($4),
               purchase_type          = 'subscription',
               updated_at             = NOW()`,
            [email, session.customer, session.subscription, sub.current_period_end]
          )
          queuePurchaseEmail(email, session.id, 'subscription', null)
          queueCrmPurchase(email, session.id, 'subscription', session.amount_total)
        } else if (session.mode === 'payment') {
          const accessUntil = new Date(Date.now() + ACCESS_DAYS * 24 * 60 * 60 * 1000)
          await pool.query(
            `INSERT INTO subscribers
               (email, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end, purchase_type)
             VALUES ($1,$2,NULL,'active',$3,'one_time')
             ON CONFLICT (email) DO UPDATE SET
               stripe_customer_id     = EXCLUDED.stripe_customer_id,
               stripe_subscription_id = NULL,
               subscription_status    = 'active',
               current_period_end     = $3,
               purchase_type          = 'one_time',
               updated_at             = NOW()`,
            [email, session.customer, accessUntil]
          )
          queuePurchaseEmail(email, session.id, 'one_time', accessUntil)
          queueCrmPurchase(email, session.id, 'one_time', session.amount_total)
        }
        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object
        const status = sub.status === 'active' ? 'active'
          : sub.status === 'canceled' ? 'inactive'
          : sub.status
        if (!pool) break
        await pool.query(
          `UPDATE subscribers
           SET subscription_status = $1,
               current_period_end  = to_timestamp($2),
               updated_at          = NOW()
           WHERE stripe_subscription_id = $3`,
          [status, sub.current_period_end, sub.id]
        )
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object
        if (!pool || !invoice.subscription) break
        await pool.query(
          `UPDATE subscribers SET subscription_status = 'past_due', updated_at = NOW()
           WHERE stripe_subscription_id = $1`,
          [invoice.subscription]
        )
        break
      }
    }
    res.json({ received: true })
  } catch (err) {
    console.error('[webhook] processing error:', err.message)
    res.status(500).send('Webhook processing error')
  }
})

// ── Gzip compression ─────────────────────────────────
// Applied before all routes so both API JSON and static assets are compressed.
// Skips already-compressed content types (images, video) automatically.
app.use(compression())

// ── Security headers ──────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:              ["'self'"],
      // Analytics: Microsoft Clarity, Google Analytics (gtag), Meta Pixel.
      // The three inline bootstrap snippets in index.html are pinned by their
      // SHA-256 hashes (regenerate these if those snippets are ever edited).
      // Each provider's loader injects a further <script> from its own origin,
      // so those origins are allowlisted here too.
      scriptSrc:               [
        "'self'",
        "'sha256-VIXIVMTLdCz6TviHvNWyf45Q9138C/47GZTs0fP77JQ='", // Clarity bootstrap
        "'sha256-oz2xh8YLXn81ZM73Eaw3s5E4PZb/rBg4LDYQpzWrDXw='", // gtag config
        "'sha256-irTpNMUQ0ne6m1/a5pIj3szjcqIgskBNLca5j2XaBxk='", // Meta Pixel
        "https://*.clarity.ms", // tag host + the collector script it injects (scripts.clarity.ms)
        "https://www.googletagmanager.com",
        "https://connect.facebook.net",
      ],
      // index.html's non-blocking font loader swaps the preload to a stylesheet
      // via an inline onload attribute; pinned by hash (regenerate if edited).
      scriptSrcAttr:           ["'unsafe-hashes'", "'sha256-1jAmyYXcRq6zFldLe/GCgIDJBiOONdXjTLgEFMDnDSM='"],
      styleSrc:                ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc:                  [
        "'self'",
        "data:",
        "https://*.clarity.ms",
        "https://c.bing.com",
        "https://www.google-analytics.com",
        "https://www.googletagmanager.com", // GA4 (GT- tag) sends measurement hits as pixels to /a and /td
        "https://stats.g.doubleclick.net", // GA4 Google Signals / Ads beacons
        "https://www.facebook.com",
      ],
      fontSrc:                 ["'self'", "https://fonts.gstatic.com"],
      connectSrc:              [
        "'self'",
        "https://*.clarity.ms",
        "https://c.bing.com",
        "https://*.google-analytics.com",
        "https://*.analytics.google.com",
        "https://www.googletagmanager.com",
        "https://stats.g.doubleclick.net", // GA4 Google Signals / Ads beacons
        "https://*.facebook.com",
        "https://ipwho.is", // IP → US state auto-detect on /salary and /affordability
      ],
      // Clarity's session-replay processing runs in a blob: web worker; without
      // this it falls back to script-src (no blob:) and recordings are dropped.
      workerSrc:               ["'self'", "blob:"],
      frameSrc:                ["'none'"],
      objectSrc:               ["'none'"],
      baseUri:                 ["'self'"],
      formAction:              ["'self'", "https://checkout.stripe.com"],
      frameAncestors:          ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  // COEP is intentionally relaxed — the SPA loads no cross-origin subresources
  // that require explicit CORP headers, so strict COEP would break nothing but
  // is unnecessary overhead here.
  crossOriginEmbedderPolicy: false,
  permissionsPolicy: {
    features: {
      camera:      "'none'",
      microphone:  "'none'",
      geolocation: "'none'",
      payment:     "'self'",
    },
  },
}))

// ── Rate limiting ─────────────────────────────────────
// General cap for all API routes (webhook is already handled above and won't reach this)
const apiLimiter = rateLimit({
  windowMs:       15 * 60 * 1000,
  max:            100,
  standardHeaders: true,
  legacyHeaders:  false,
  message:        { error: 'Too many requests — please try again later.' },
  handler(req, res, next, options) {
    console.warn(`[rate-limit] ${req.method} ${req.path} blocked — IP: ${anonymizeIp(req.ip)}`)
    res.status(options.statusCode).json(options.message)
  },
})

// Tighter cap for endpoints that mutate subscription / device state
const sensitiveLimiter = rateLimit({
  windowMs:       15 * 60 * 1000,
  max:            15,
  standardHeaders: true,
  legacyHeaders:  false,
  message:        { error: 'Too many requests — please try again later.' },
  handler(req, res, next, options) {
    console.warn(`[rate-limit:sensitive] ${req.method} ${req.path} blocked — IP: ${anonymizeIp(req.ip)}`)
    res.status(options.statusCode).json(options.message)
  },
})

// Very strict cap for subscription cancellation — destructive, irreversible
const cancelLimiter = rateLimit({
  windowMs:       60 * 60 * 1000,
  max:            5,
  standardHeaders: true,
  legacyHeaders:  false,
  message:        { error: 'Too many cancellation attempts — please try again later.' },
  handler(req, res, next, options) {
    console.warn(`[rate-limit:cancel] cancellation blocked — IP: ${anonymizeIp(req.ip)}, email: ${redactEmail(req.body?.email || '')}`)
    res.status(options.statusCode).json(options.message)
  },
})

// ── Health check ──────────────────────────────────────
// Used by Railway's deploy healthcheck (railway.toml) and the scheduled smoke
// test. Registered before the rate limiter so infrastructure probes never eat
// into visitor API quota. Returns 503 when a configured database is
// unreachable, so Railway keeps the previous deploy serving traffic instead
// of switching to one that can't reach Postgres.
app.get('/api/health', async (_req, res) => {
  if (!pool) return res.json({ status: 'ok', db: 'not_configured' })
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok', db: 'ok' })
  } catch (err) {
    console.error('[health] database ping failed:', err.message)
    res.status(503).json({ status: 'degraded', db: 'unreachable' })
  }
})

app.use('/api/', apiLimiter)

// ── PII helpers ───────────────────────────────────────
const UUID_RE  = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/

function isValidUUID(v)  { return typeof v === 'string' && UUID_RE.test(v) }
function isValidEmail(v) { return typeof v === 'string' && v.length <= 255 && EMAIL_RE.test(v) }
function clamp(str, max) { return typeof str === 'string' ? str.slice(0, max) : str }

// Canonical email form — lowercase, trimmed. Used everywhere email is stored or queried.
function normalizeEmail(raw) {
  return (typeof raw === 'string' ? raw : '').trim().toLowerCase()
}

// Strip HTML tags, ASCII control characters, and collapse whitespace in name fields.
// Keeps Unicode letters/punctuation so international names work correctly.
function sanitizeName(raw) {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/[\x00-\x1F\x7F-\x9F]/g, '')  // ASCII control chars
    .replace(/<[^>]*>/g, '')                  // HTML tags
    .replace(/\s+/g, ' ')                     // collapse whitespace
    .trim()
    .slice(0, 100)
}

// Anonymize IP before storing: mask the last IPv4 octet or last 64 IPv6 bits.
function anonymizeIp(ip) {
  if (!ip || ip === 'unknown') return 'unknown'
  if (ip.includes('.'))  return ip.replace(/\.\d+$/, '.0')        // 192.168.1.x → .0
  if (ip.includes(':'))  return ip.split(':').slice(0, 4).join(':') + '::/64'  // /64 prefix
  return 'unknown'
}

// Pseudonymize IP for device-tracking storage using a keyed HMAC so the value
// is unlinkable without the secret but still uniquely matchable per-IP.
// Requires IP_HMAC_SECRET env var; without it device tracking is bypassed (returns 'unknown').
function pseudonymizeIp(ip) {
  const secret = process.env.IP_HMAC_SECRET
  if (!secret || !ip || ip === 'unknown') return 'unknown'
  return crypto.createHmac('sha256', secret).update(ip).digest('hex')
}

// Redact email middle for audit logs — keeps domain and first char for debugging
// without writing full PII to log output.
function redactEmail(email) {
  if (!email || !email.includes('@')) return '[invalid]'
  const [local, domain] = email.split('@')
  return `${local[0]}***@${domain}`
}

// ── Transactional email (Resend) ──────────────────────
// Thank-you automations: a one-time welcome email when a visitor shares their
// email (tips opt-in or bonus-credit funnel) and a purchase confirmation when
// a checkout completes. Sends go through Resend's HTTPS API — no SDK needed.
// Without RESEND_API_KEY every send is a logged no-op, matching how the rest
// of the server degrades when an integration isn't configured.
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim()
const EMAIL_FROM     = (process.env.EMAIL_FROM || 'Cash Pedal <hello@cashpedal.io>').trim()

// Branded wrapper shared by all transactional emails. Inline styles only —
// email clients strip <style> blocks.
// Address visitors can email to opt out / exercise data rights.
const SUPPORT_EMAIL = 'support@cashpedal.io'

function emailLayout(bodyHtml, { unsubscribe = false } = {}) {
  // Promotional emails (the welcome) carry a visible opt-out line; purely
  // transactional messages (purchase receipts) do not — you can't unsubscribe
  // from a receipt.
  const footerNote = unsubscribe
    ? `You're receiving this because you shared your email on cashpedal.io. Don't want emails from us? <a href="mailto:${SUPPORT_EMAIL}?subject=Unsubscribe" style="color:#a1a1aa;text-decoration:underline;">Unsubscribe</a> and we'll remove you.`
    : `You're receiving this because of a purchase or account action on cashpedal.io. This is a transactional message about your account.`
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="background-color:#111111;padding:24px 32px;">
          <span style="font-size:20px;font-weight:700;color:#ffffff;">Cash <span style="color:rgb(200,255,0);">Pedal</span></span>
        </td></tr>
        <tr><td style="padding:32px;color:#27272a;font-size:15px;line-height:1.6;">
          ${bodyHtml}
        </td></tr>
        <tr><td style="padding:20px 32px;border-top:1px solid #e4e4e7;color:#a1a1aa;font-size:12px;line-height:1.5;">
          Cash Pedal &middot; <a href="${APP_URL}" style="color:#a1a1aa;">cashpedal.io</a><br>
          ${footerNote}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function welcomeEmailContent(firstName) {
  const greeting = firstName ? `Hi ${firstName},` : 'Hi there,'
  return {
    subject: 'Thanks for trying Cash Pedal',
    // List-Unsubscribe lets mail clients show a native unsubscribe button and
    // is expected for promotional mail (CAN-SPAM / GDPR opt-out).
    headers: { 'List-Unsubscribe': `<mailto:${SUPPORT_EMAIL}?subject=Unsubscribe>` },
    text: `${greeting}\n\nThanks for trying Cash Pedal! We built it to take the guesswork out of car buying.\n\nHere's what you can do with it:\n- True Cost to Own calculator — see the real monthly cost of any vehicle\n- Side-by-side comparison — line up to 5 vehicles\n- Salary calculator — know what you can actually afford (20/4/10 rule)\n- Used-car checklist — a mileage-based maintenance audit\n\nJump back in any time: ${APP_URL}\n\nDon't want emails from us? Reply "unsubscribe" or email ${SUPPORT_EMAIL} and we'll remove you.\n\nHappy car hunting,\nThe Cash Pedal team`,
    html: emailLayout(`
      <p style="margin:0 0 16px;">${greeting}</p>
      <p style="margin:0 0 16px;">Thanks for trying <strong>Cash Pedal</strong>! We built it to take the guesswork out of car buying.</p>
      <p style="margin:0 0 8px;">Here's what you can do with it:</p>
      <ul style="margin:0 0 20px;padding-left:20px;">
        <li style="margin-bottom:6px;"><strong>True Cost to Own calculator</strong> — see the real monthly cost of any vehicle</li>
        <li style="margin-bottom:6px;"><strong>Side-by-side comparison</strong> — line up to 5 vehicles</li>
        <li style="margin-bottom:6px;"><strong>Salary calculator</strong> — know what you can actually afford (20/4/10 rule)</li>
        <li><strong>Used-car checklist</strong> — a mileage-based maintenance audit</li>
      </ul>
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background-color:rgb(200,255,0);">
        <a href="${APP_URL}" style="display:inline-block;padding:12px 24px;color:#111111;font-weight:700;text-decoration:none;">Open Cash Pedal</a>
      </td></tr></table>
      <p style="margin:20px 0 0;">Happy car hunting,<br>The Cash Pedal team</p>
    `, { unsubscribe: true }),
  }
}

function purchaseEmailContent(purchaseType, accessUntil) {
  const isSub = purchaseType === 'subscription'
  const untilDate = accessUntil
    ? new Date(accessUntil).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : null
  const accessLine = isSub
    ? 'Your Pro subscription is now active and renews automatically. You can manage or cancel it any time on the subscribe page.'
    : `Your ${ACCESS_DAYS}-day Pro pass is now active${untilDate ? ` and runs through ${untilDate}` : ''}. No auto-renewal — access simply expires on its own.`
  return {
    subject: 'Thanks for your purchase — Pro access is live',
    text: `Thanks for buying Cash Pedal Pro!\n\n${accessLine}\n\nPro unlocks detailed TCO breakdowns, multi-vehicle comparisons, salary insights, and more — on up to ${MAX_DEVICES} devices.\n\nGet started: ${APP_URL}\nManage your access: ${APP_URL}/subscribe\n\nThanks for the support,\nThe Cash Pedal team`,
    html: emailLayout(`
      <p style="margin:0 0 16px;">Thanks for buying <strong>Cash Pedal Pro</strong>!</p>
      <p style="margin:0 0 16px;">${accessLine}</p>
      <p style="margin:0 0 20px;">Pro unlocks detailed TCO breakdowns, multi-vehicle comparisons, salary insights, and more — on up to ${MAX_DEVICES} devices.</p>
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background-color:rgb(200,255,0);">
        <a href="${APP_URL}" style="display:inline-block;padding:12px 24px;color:#111111;font-weight:700;text-decoration:none;">Start using Pro</a>
      </td></tr></table>
      <p style="margin:20px 0 0;">Manage your access any time at <a href="${APP_URL}/subscribe" style="color:#27272a;">cashpedal.io/subscribe</a>.</p>
      <p style="margin:16px 0 0;">Thanks for the support,<br>The Cash Pedal team</p>
    `),
  }
}

async function deliverEmail(to, { subject, text, html, headers }) {
  const payload = { from: EMAIL_FROM, to: [to], subject, text, html }
  if (headers) payload.headers = headers   // e.g. List-Unsubscribe for promotional mail
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  if (!resp.ok) {
    const body = await resp.text().catch(() => '')
    throw new Error(`Resend ${resp.status}: ${body.slice(0, 200)}`)
  }
}

// Idempotency gate shared by the email and CRM automations. The automation_log
// unique constraint is the gate: the row is claimed before the side effect runs
// so concurrent triggers (e.g. the Stripe webhook and /api/verify-session racing
// on the same checkout) can't double-fire. If the provider call fails the claim
// is released so a later trigger can retry.
async function claimAutomation(eventType, email, reference) {
  if (!pool) return true
  const claim = await pool.query(
    `INSERT INTO automation_log (email, event_type, reference)
     VALUES ($1,$2,$3)
     ON CONFLICT (email, event_type, reference) DO NOTHING
     RETURNING id`,
    [email, eventType, reference]
  )
  return claim.rows.length > 0
}

async function releaseAutomation(eventType, email, reference) {
  if (!pool) return
  await pool.query(
    `DELETE FROM automation_log WHERE email = $1 AND event_type = $2 AND reference = $3`,
    [email, eventType, reference]
  ).catch(() => {})
}

// Idempotent send. Never throws — callers fire-and-forget without awaiting.
async function sendTransactionalEmail(emailType, email, reference, content) {
  if (!RESEND_API_KEY) {
    console.log(`[email] RESEND_API_KEY not set — skipping ${emailType} for ${redactEmail(email)}`)
    return
  }
  try {
    if (!(await claimAutomation(emailType, email, reference))) return // already sent (or in flight)
    try {
      await deliverEmail(email, content)
      console.log(`[email] sent ${emailType} to ${redactEmail(email)}`)
    } catch (err) {
      await releaseAutomation(emailType, email, reference)
      throw err
    }
  } catch (err) {
    console.error(`[email] ${emailType} failed for ${redactEmail(email)}:`, err.message)
  }
}

// Automation 1: thank-you for trying the tool, once per email address ever,
// regardless of which funnel (tips opt-in or bonus-credit unlock) captured it.
function queueWelcomeEmail(email, firstName) {
  sendTransactionalEmail('welcome', email, email, welcomeEmailContent(firstName))
}

// Automation 2: thank-you for purchasing, once per checkout session. Keyed on
// the Stripe session ID so a repeat one-time purchase still gets its own email.
function queuePurchaseEmail(email, checkoutSessionId, purchaseType, accessUntil) {
  sendTransactionalEmail('purchase_thanks', email, checkoutSessionId, purchaseEmailContent(purchaseType, accessUntil))
}

// ── HubSpot CRM sync ──────────────────────────────────
// Mirrors leads and purchases into HubSpot's free CRM so engagement and
// opportunities can be worked from a real pipeline. Same conventions as the
// email module: plain HTTPS API (no SDK), fire-and-forget, logged no-op when
// HUBSPOT_ACCESS_TOKEN isn't configured. The token is a HubSpot private-app
// token with crm.objects.contacts and crm.objects.deals read/write scopes.
const HUBSPOT_TOKEN = (process.env.HUBSPOT_ACCESS_TOKEN || '').trim()

async function hubspotRequest(path, body) {
  const resp = await fetch(`https://api.hubapi.com${path}`, {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${HUBSPOT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(`HubSpot ${resp.status}: ${String(data.message || '').slice(0, 200)}`)
  return data
}

// Create-or-update a contact keyed by email. Returns the HubSpot contact id.
async function upsertHubSpotContact(email, properties) {
  const res = await hubspotRequest('/crm/v3/objects/contacts/batch/upsert', {
    inputs: [{ idProperty: 'email', id: email, properties }],
  })
  return res.results?.[0]?.id
}

// CRM erasure: archive the HubSpot contact when a visitor exercises their right
// to erasure, so deletion propagates to the disclosed CRM processor. Keyed by
// email via idProperty. Fire-and-forget — logged no-op when HubSpot isn't
// configured or the contact doesn't exist (404).
function queueCrmErasure(email) {
  if (!HUBSPOT_TOKEN) return
  ;(async () => {
    const resp = await fetch(
      `https://api.hubapi.com/crm/v3/objects/contacts/${encodeURIComponent(email)}?idProperty=email`,
      { method: 'DELETE', headers: { Authorization: `Bearer ${HUBSPOT_TOKEN}` } }
    )
    if (resp.ok || resp.status === 404) {
      console.log(`[crm] erasure processed — ${redactEmail(email)}`)
      return
    }
    throw new Error(`HubSpot ${resp.status}`)
  })().catch(err => console.error(`[crm] erasure failed for ${redactEmail(email)}:`, err.message))
}

// CRM automation 1: a shared email becomes (or refreshes) a HubSpot contact.
// Upserts are idempotent so no automation_log claim is needed here.
function queueCrmLead(email, firstName, lastName, source) {
  if (!HUBSPOT_TOKEN) return
  ;(async () => {
    const props = { lifecyclestage: 'lead' }
    if (firstName) props.firstname    = firstName
    if (lastName)  props.lastname     = lastName
    if (source)    props.lead_source  = source
    props.signup_date = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
    try {
      await upsertHubSpotContact(email, props)
    } catch (err) {
      // HubSpot rejects backwards lifecycle moves (an existing customer coming
      // back through a lead funnel) — retry without the stage so name updates land.
      if (!/lifecycle/i.test(err.message)) throw err
      delete props.lifecyclestage
      await upsertHubSpotContact(email, props)
    }
    console.log(`[crm] lead synced — ${redactEmail(email)} (${source})`)
  })().catch(err => console.error(`[crm] lead sync failed for ${redactEmail(email)}:`, err.message))
}

// CRM automation 2: a completed checkout marks the contact as a customer and
// logs a closed-won deal in the default pipeline. Keyed on the Stripe checkout
// session ID so the webhook and /api/verify-session can't create duplicates.
function queueCrmPurchase(email, checkoutSessionId, purchaseType, amountCents) {
  if (!HUBSPOT_TOKEN) return
  ;(async () => {
    if (!(await claimAutomation('crm_deal', email, checkoutSessionId))) return
    try {
      const contactId = await upsertHubSpotContact(email, { lifecyclestage: 'customer' })
      const properties = {
        dealname:  purchaseType === 'subscription'
          ? `Cash Pedal Pro subscription — ${email}`
          : `Cash Pedal Pro ${ACCESS_DAYS}-day pass — ${email}`,
        pipeline:  'default',
        dealstage: 'closedwon',
        closedate: new Date().toISOString(),
      }
      if (Number.isFinite(amountCents)) properties.amount = (amountCents / 100).toFixed(2)
      await hubspotRequest('/crm/v3/objects/deals', {
        properties,
        associations: contactId
          ? [{ to: { id: contactId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] }]
          : [],
      })
      console.log(`[crm] deal logged — ${redactEmail(email)} (${purchaseType})`)
    } catch (err) {
      await releaseAutomation('crm_deal', email, checkoutSessionId)
      throw err
    }
  })().catch(err => console.error(`[crm] purchase sync failed for ${redactEmail(email)}:`, err.message))
}

// ── JSON body for all other routes ────────────────────
app.use(express.json())

// ── PostgreSQL ────────────────────────────────────────
const dbUrl = (process.env.DATABASE_PRIVATE_URL || process.env.DATABASE_URL || '').trim()

const isInternalDb = dbUrl.includes('.railway.internal') || dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')
// Railway's public proxy endpoints (xxxx.proxy.rlwy.net, legacy *.railway.app)
// present a self-signed certificate, so strict verification can never succeed
// against them — encrypt without identity verification for those hosts only.
// The private-network URL (postgres.railway.internal) remains preferable:
// faster, no egress fees, and traffic never leaves the project.
const isRailwayProxy = dbUrl.includes('rlwy.net') || dbUrl.includes('railway.app')
const pool = dbUrl
  ? new Pool({
      connectionString: dbUrl,
      ssl: isInternalDb
        ? false
        : { rejectUnauthorized: !isRailwayProxy },
    })
  : null
if (isRailwayProxy) {
  console.warn('[db] connecting via Railway public proxy — consider switching DATABASE_URL to the private-network URL (postgres.railway.internal)')
}

async function initTables() {
  if (!pool) return
  const client = await pool.connect()
  try {
    // ── Existing tables ───────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS consent_records (
        id                       SERIAL PRIMARY KEY,
        record_id                VARCHAR(36) UNIQUE NOT NULL,
        session_id               VARCHAR(36) NOT NULL,
        timestamp_utc            TIMESTAMP WITH TIME ZONE NOT NULL,
        terms_version            VARCHAR(20) NOT NULL,
        ip_address               VARCHAR(45),
        user_agent               TEXT,
        disclaimers_acknowledged BOOLEAN DEFAULT FALSE,
        liability_acknowledged   BOOLEAN DEFAULT FALSE,
        final_consent_given      BOOLEAN DEFAULT FALSE,
        consent_method           VARCHAR(50),
        terms_text_hash          VARCHAR(64),
        integrity_hash           VARCHAR(64),
        created_at               TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_consent_timestamp
        ON consent_records(timestamp_utc)
    `)
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_data_collection (
        id                SERIAL PRIMARY KEY,
        record_id         VARCHAR(36) UNIQUE NOT NULL,
        session_id        VARCHAR(36) NOT NULL,
        timestamp_utc     TIMESTAMP WITH TIME ZONE NOT NULL,
        first_name        VARCHAR(100) NOT NULL,
        last_name         VARCHAR(100) NOT NULL,
        email             VARCHAR(255) NOT NULL,
        calculation_count INTEGER NOT NULL,
        ip_address        VARCHAR(45),
        user_agent        TEXT,
        created_at        TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_data_timestamp
        ON user_data_collection(timestamp_utc)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_data_email
        ON user_data_collection(email)
    `)
    // Lead source: 'tips_optin' (calc-count email prompt) or 'email_unlock' (5 free Pro calcs funnel)
    await client.query(`
      ALTER TABLE user_data_collection
        ADD COLUMN IF NOT EXISTS source VARCHAR(30) DEFAULT 'tips_optin'
    `)

    // ── Bonus credits (email funnel — server-enforced) ──
    await client.query(`
      CREATE TABLE IF NOT EXISTS bonus_credits (
        id              SERIAL PRIMARY KEY,
        email           VARCHAR(255) UNIQUE NOT NULL,
        session_id      VARCHAR(36) NOT NULL,
        first_name      VARCHAR(100) NOT NULL,
        last_name       VARCHAR(100) NOT NULL,
        credits_granted INTEGER NOT NULL DEFAULT 5,
        credits_used    INTEGER NOT NULL DEFAULT 0,
        ip_hash         VARCHAR(64),
        created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_bonus_credits_session
        ON bonus_credits(session_id)
    `)

    // ── Usage events (anonymous + identified visitors) ──
    // session_id is the same browser-generated UUID used for consent and
    // lead records, so anonymous usage can be joined to a lead if the
    // visitor later provides their email.
    await client.query(`
      CREATE TABLE IF NOT EXISTS usage_events (
        id          SERIAL PRIMARY KEY,
        session_id  VARCHAR(36) NOT NULL,
        email       VARCHAR(255),
        feature     VARCHAR(40) NOT NULL,
        gate        VARCHAR(20),
        ip_address  VARCHAR(45),
        user_agent  TEXT,
        created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_usage_events_session
        ON usage_events(session_id)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_usage_events_feature
        ON usage_events(feature, created_at)
    `)

    // ── Vehicle searches (market analytics) ───────────
    // One row per make/model a visitor inspects in a tool, tagged with the
    // resolved US state when the visitor has entered a ZIP/state. Keyed only by
    // the browser-generated session UUID — no email, no IP. Powers the public
    // /market page and the sellable per-state insights export.
    await client.query(`
      CREATE TABLE IF NOT EXISTS vehicle_searches (
        id          SERIAL PRIMARY KEY,
        session_id  VARCHAR(36) NOT NULL,
        state       VARCHAR(2),
        make        VARCHAR(50)  NOT NULL,
        model       VARCHAR(100) NOT NULL,
        year        SMALLINT,
        segment     VARCHAR(20),
        created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicle_searches_state
        ON vehicle_searches(state, created_at)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicle_searches_make_model
        ON vehicle_searches(make, model, created_at)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_vehicle_searches_created
        ON vehicle_searches(created_at)
    `)

    // ── Calculation snapshots (market analytics) ──────
    // One row per session+vehicle, capturing the numbers the visitor entered
    // into a TCO calculator (asking price, mileage, financing terms). Later
    // personalization passes upsert the same row in place — updated_at marks
    // how fresh the numbers are, so the dataset always holds each visitor's
    // latest values instead of a trail of stale intermediates. Location is
    // deliberately coarse — 2-letter state plus the first 3 zip digits only;
    // a full 5-digit zip is never stored. Keyed only by the browser session
    // UUID, same as vehicle_searches.
    await client.query(`
      CREATE TABLE IF NOT EXISTS calculation_snapshots (
        id                    SERIAL PRIMARY KEY,
        session_id            VARCHAR(36) NOT NULL,
        state                 VARCHAR(2),
        zip3                  VARCHAR(3),
        make                  VARCHAR(50)  NOT NULL,
        model                 VARCHAR(100) NOT NULL,
        year                  SMALLINT,
        segment               VARCHAR(20),
        listing_type          VARCHAR(20),
        asking_price          INTEGER,
        mileage               INTEGER,
        financing_term_months SMALLINT,
        apr                   NUMERIC(4,2),
        down_payment          INTEGER,
        created_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      ALTER TABLE calculation_snapshots
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_calculation_snapshots_make_model
        ON calculation_snapshots(make, model, created_at)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_calculation_snapshots_zip3
        ON calculation_snapshots(zip3, created_at)
    `)
    // Dedupe (keep the newest row) before building the unique index, so the
    // index can still build on a table populated before upserts existed.
    await client.query(`
      DELETE FROM calculation_snapshots a
      USING calculation_snapshots b
      WHERE a.session_id = b.session_id
        AND a.make = b.make AND a.model = b.model
        AND COALESCE(a.year, 0) = COALESCE(b.year, 0)
        AND a.id < b.id
    `)
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_calculation_snapshots_session_vehicle
        ON calculation_snapshots(session_id, make, model, COALESCE(year, 0))
    `)

    // ── Money Values Assessment results ───────────────
    // One row per browser session (a retake overwrites it, keeping the same
    // share code). Pseudonymous like vehicle_searches: session UUID only, no
    // email/IP. Scores/archetype are recomputed server-side from the raw
    // answers, never trusted from the client. Profile is coarse: state, age
    // range, household type, child count, area type (city/metro/rural) and an
    // income BAND — raw income, debt and the specific city never leave the browser.
    await client.query(`
      CREATE TABLE IF NOT EXISTS money_values_results (
        id             SERIAL PRIMARY KEY,
        result_id      VARCHAR(16) NOT NULL UNIQUE,
        session_id     VARCHAR(36) NOT NULL UNIQUE,
        quiz_version   SMALLINT    NOT NULL,
        answers        JSONB       NOT NULL,
        tier_overrides JSONB       NOT NULL DEFAULT '{}'::jsonb,
        archetype      VARCHAR(4)  NOT NULL,
        dims           JSONB       NOT NULL,
        scores         JSONB       NOT NULL,
        tiers          JSONB       NOT NULL,
        top_category   VARCHAR(20),
        state          VARCHAR(2),
        age_range      VARCHAR(8),
        household      VARCHAR(8),
        children       SMALLINT,
        income_band    VARCHAR(12),
        created_at     TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at     TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_money_values_results_updated
        ON money_values_results(updated_at)
    `)
    // Kind of place within the state: 'city' (a listed city), 'metro' or 'rural'.
    await client.query(`
      ALTER TABLE money_values_results
        ADD COLUMN IF NOT EXISTS area_type VARCHAR(8)
    `)
    // Optional deep dive: raw answers (re-scored server-side) plus its read-outs —
    // money-belief scores, top belief, pain-of-paying style, overspending trigger
    // and fixed-cost preferences (housing / commute / own / car / groceries).
    await client.query(`
      ALTER TABLE money_values_results
        ADD COLUMN IF NOT EXISTS deep_version   SMALLINT,
        ADD COLUMN IF NOT EXISTS deep_answers   JSONB,
        ADD COLUMN IF NOT EXISTS mindsets       JSONB,
        ADD COLUMN IF NOT EXISTS mindset        VARCHAR(12),
        ADD COLUMN IF NOT EXISTS spending_style VARCHAR(12),
        ADD COLUMN IF NOT EXISTS trigger_key    VARCHAR(12),
        ADD COLUMN IF NOT EXISTS prefs          JSONB
    `)

    // ── NHTSA reliability cache ───────────────────────
    // Caches recall + complaint summaries from NHTSA's public API for 7 days.
    // Keyed by "make|model|year"; stale rows are pruned in the daily sweep.
    await client.query(`
      CREATE TABLE IF NOT EXISTS nhtsa_cache (
        id         SERIAL PRIMARY KEY,
        cache_key  VARCHAR(200) UNIQUE NOT NULL,
        data       JSONB NOT NULL,
        fetched_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_nhtsa_cache_key ON nhtsa_cache(cache_key)
    `)

    // ── Promo redemptions (capped beta codes) ─────────
    // One row per browser that has redeemed a limited promo code. The row
    // count per code enforces the redemption cap; expires_at bounds each
    // grant. Rows are intentionally never purged — a redeemed slot stays
    // consumed even after the grant expires, so the cap means "50 people
    // ever", not "50 concurrently".
    await client.query(`
      CREATE TABLE IF NOT EXISTS promo_redemptions (
        id          SERIAL PRIMARY KEY,
        code        VARCHAR(50) NOT NULL,
        session_id  VARCHAR(36) NOT NULL,
        redeemed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        expires_at  TIMESTAMP WITH TIME ZONE NOT NULL,
        UNIQUE (code, session_id)
      )
    `)

    // ── Automation log (email + CRM dedupe) ───────────
    // One row per automation actually executed (transactional email sent,
    // CRM deal created). The unique constraint is what makes automations
    // idempotent across funnels and across webhook/verify-session races.
    await client.query(`
      CREATE TABLE IF NOT EXISTS automation_log (
        id          SERIAL PRIMARY KEY,
        email       VARCHAR(255) NOT NULL,
        event_type  VARCHAR(30)  NOT NULL,
        reference   VARCHAR(255) NOT NULL,
        created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (email, event_type, reference)
      )
    `)

    // ── Third-party API quota ledger ──────────────────
    // Persistent per-provider monthly call counters so free-tier limits
    // (Marketcheck, Auto.dev) survive server restarts and redeploys.
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_quota (
        provider  VARCHAR(30) NOT NULL,
        month     CHAR(7)     NOT NULL,
        calls     INTEGER     NOT NULL DEFAULT 0,
        PRIMARY KEY (provider, month)
      )
    `)

    // ── Market-value cache ────────────────────────────
    // Persistent zip-level listing-price cache (year|make|model|zip3). Kept
    // for 90 days so exhausted-quota months can still serve the most recent
    // real market data instead of falling back to the model, and so the
    // cache survives restarts/redeploys (each miss costs paid-API quota).
    await client.query(`
      CREATE TABLE IF NOT EXISTS market_value_cache (
        cache_key   VARCHAR(120) PRIMARY KEY,
        data        JSONB        NOT NULL,
        fetched_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)

    // ── Subscribers table (Stripe) ────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS subscribers (
        id                      SERIAL PRIMARY KEY,
        email                   VARCHAR(255) UNIQUE NOT NULL,
        stripe_customer_id      VARCHAR(100),
        stripe_subscription_id  VARCHAR(100),
        subscription_status     VARCHAR(50) DEFAULT 'active',
        current_period_end      TIMESTAMP WITH TIME ZONE,
        created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS purchase_type VARCHAR(20) DEFAULT 'subscription'`)
    await client.query(`CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email)`)
    await client.query(`CREATE INDEX IF NOT EXISTS idx_subscribers_stripe_sub ON subscribers(stripe_subscription_id)`)
    await client.query(`CREATE INDEX IF NOT EXISTS idx_subscribers_customer ON subscribers(stripe_customer_id)`)

    // ── Device-session tracking ───────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS subscriber_devices (
        id          SERIAL PRIMARY KEY,
        email       VARCHAR(255) NOT NULL,
        ip_address  VARCHAR(45)  NOT NULL,
        first_seen  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        last_seen   TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (email, ip_address)
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_sub_devices_email
        ON subscriber_devices(email)
    `)
    // Widen column for 64-char HMAC hashes (no-op if already wide enough)
    await client.query(`
      ALTER TABLE subscriber_devices
        ALTER COLUMN ip_address TYPE VARCHAR(64)
    `)
    // One-time migration: wipe any legacy rows that contain raw IP addresses.
    // HMAC hashes are always exactly 64 lowercase hex chars; raw IPs are shorter.
    // Affected subscribers re-register their device on next subscription check.
    await client.query(`
      DELETE FROM subscriber_devices
      WHERE ip_address != 'unknown'
        AND NOT ip_address ~ '^[0-9a-f]{64}$'
    `)

    // ── Cookie-consent log (GDPR Art. 7(1) demonstrable consent) ──
    // One row per cookie-banner decision (accept/reject/save). Pseudonymous:
    // keyed by the browser session UUID with a last-octet-masked IP, so we can
    // demonstrate what a visitor consented to and when, even if they later clear
    // their browser storage. Kept as legal evidence (not auto-purged), matching
    // how consent_records is treated.
    await client.query(`
      CREATE TABLE IF NOT EXISTS cookie_consent_log (
        id              SERIAL PRIMARY KEY,
        session_id      VARCHAR(36) NOT NULL,
        timestamp_utc   TIMESTAMP WITH TIME ZONE NOT NULL,
        consent_version INTEGER NOT NULL,
        analytics       BOOLEAN NOT NULL DEFAULT FALSE,
        advertising     BOOLEAN NOT NULL DEFAULT FALSE,
        gpc             BOOLEAN NOT NULL DEFAULT FALSE,
        consent_method  VARCHAR(30),
        ip_address      VARCHAR(45),
        user_agent      TEXT,
        created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_cookie_consent_session
        ON cookie_consent_log(session_id)
    `)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_cookie_consent_timestamp
        ON cookie_consent_log(timestamp_utc)
    `)

    // ── Data-retention enforcement ────────────────────
    // user_data_collection is marketing/analytics data — 365-day retention.
    // Consent records are legal evidence of agreement and are intentionally exempt
    // from automatic purging per GDPR Art. 17(3)(b).
    await client.query(`
      DELETE FROM user_data_collection
      WHERE created_at < NOW() - INTERVAL '365 days'
    `)
    // usage_events are pseudonymous analytics — same 365-day retention.
    await client.query(`
      DELETE FROM usage_events
      WHERE created_at < NOW() - INTERVAL '365 days'
    `)
    // Bonus-credit grants expire 365 days after last activity.
    await client.query(`
      DELETE FROM bonus_credits
      WHERE updated_at < NOW() - INTERVAL '365 days'
    `)
    // Vehicle searches are pseudonymous analytics — same 365-day retention.
    await client.query(`
      DELETE FROM vehicle_searches
      WHERE created_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'
    `)
    // Calculation snapshots are pseudonymous analytics — same retention,
    // keyed on updated_at so recently refreshed rows aren't purged as stale.
    await client.query(`
      DELETE FROM calculation_snapshots
      WHERE updated_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'
    `)
    // Money values results are pseudonymous analytics — same retention.
    await client.query(`
      DELETE FROM money_values_results
      WHERE updated_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'
    `)
    // Stale device slots (no login in 30 days) are cleaned per-request already,
    // but also sweep on startup to catch orphaned rows from inactive subscribers.
    await client.query(`
      DELETE FROM subscriber_devices
      WHERE last_seen < NOW() - INTERVAL '${DEVICE_EXPIRY_DAYS} days'
    `)
    // NHTSA cache — expire rows older than 30 days (TTL check in queries is 7 days,
    // this keeps the table from growing unbounded on dormant make/model combos).
    await client.query(`DELETE FROM nhtsa_cache WHERE fetched_at < NOW() - INTERVAL '30 days'`)
  } finally {
    client.release()
  }
}

// ── API: Save consent record ──────────────────────────
app.post('/api/consent', async (req, res) => {
  const {
    record_id, session_id, terms_version,
    disclaimers_acknowledged, liability_acknowledged, final_consent_given,
  } = req.body

  if (!isValidUUID(record_id) || !isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid record_id or session_id format' })
  }
  if (!terms_version || typeof terms_version !== 'string' || terms_version.length > 20) {
    return res.status(400).json({ success: false, error: 'Invalid terms_version' })
  }

  const rawIp        = req.ip || 'unknown'
  const storedIp     = anonymizeIp(rawIp)              // last octet masked for GDPR storage
  const user_agent   = clamp(req.headers['user-agent'] || 'unknown', 512)
  const timestamp_utc = new Date().toISOString()
  // Integrity hash uses the raw IP so the fingerprint stays unique per client,
  // even though we only store the anonymized form.
  const integrity_hash = crypto
    .createHash('sha256')
    .update(`${session_id}|${timestamp_utc}|${terms_version}|${rawIp}`)
    .digest('hex')

  if (!pool) {
    console.log('[consent] No DB configured — skipping save')
    return res.json({ success: true, record_id, storage: 'none' })
  }

  try {
    await pool.query(
      `INSERT INTO consent_records
         (record_id, session_id, timestamp_utc, terms_version, ip_address, user_agent,
          disclaimers_acknowledged, liability_acknowledged, final_consent_given,
          consent_method, integrity_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (record_id) DO NOTHING`,
      [
        record_id, session_id, timestamp_utc, terms_version, storedIp, user_agent,
        !!disclaimers_acknowledged, !!liability_acknowledged, !!final_consent_given,
        'explicit_checkbox_and_button', integrity_hash,
      ]
    )
    res.json({ success: true, record_id })
  } catch (err) {
    console.error('[consent] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Log a cookie-consent decision (demonstrable consent) ──
// Records each cookie-banner choice so we can prove, per GDPR Art. 7(1), what a
// visitor consented to and when. Pseudonymous — session UUID + anonymized IP,
// no email. Fired fire-and-forget by the client; failures never block the UI.
const VALID_CONSENT_METHODS = ['accept_all', 'reject_all', 'save_prefs']

app.post('/api/cookie-consent', async (req, res) => {
  const { session_id, consent_version, analytics, advertising, gpc, method } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  const version = parseInt(consent_version, 10)
  if (isNaN(version) || version < 1 || version > 9999) {
    return res.status(400).json({ success: false, error: 'Invalid consent_version' })
  }
  const consentMethod = VALID_CONSENT_METHODS.includes(method) ? method : 'save_prefs'
  const storedIp      = anonymizeIp(req.ip || 'unknown')   // last octet masked for GDPR storage
  const user_agent    = clamp(req.headers['user-agent'] || 'unknown', 512)
  const timestamp_utc = new Date().toISOString()

  if (!pool) {
    console.log('[cookie-consent] No DB configured — skipping save')
    return res.json({ success: true, storage: 'none' })
  }

  try {
    await pool.query(
      `INSERT INTO cookie_consent_log
         (session_id, timestamp_utc, consent_version, analytics, advertising,
          gpc, consent_method, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        session_id, timestamp_utc, version, !!analytics, !!advertising,
        !!gpc, consentMethod, storedIp, user_agent,
      ]
    )
    res.json({ success: true })
  } catch (err) {
    console.error('[cookie-consent] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Save user data ───────────────────────────────
const VALID_LEAD_SOURCES = ['tips_optin', 'email_unlock']

app.post('/api/user-data', async (req, res) => {
  const { record_id, session_id, first_name, last_name, email, calculation_count, source } = req.body

  if (!isValidUUID(record_id) || !isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid record_id or session_id format' })
  }
  // Names may be empty (the tips opt-in collects email only) but must be strings
  if (typeof first_name !== 'string' || typeof last_name !== 'string') {
    return res.status(400).json({ success: false, error: 'Missing required fields' })
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address' })
  }
  const count = parseInt(calculation_count, 10)
  if (isNaN(count) || count < 0 || count > 99999) {
    return res.status(400).json({ success: false, error: 'Invalid calculation_count' })
  }

  const storedIp      = anonymizeIp(req.ip || 'unknown')
  const user_agent    = clamp(req.headers['user-agent'] || 'unknown', 512)
  const timestamp_utc = new Date().toISOString()
  const leadSource    = VALID_LEAD_SOURCES.includes(source) ? source : 'tips_optin'

  if (!pool) {
    console.log('[user-data] No DB configured — skipping save')
    return res.json({ success: true, record_id, storage: 'none' })
  }

  try {
    await pool.query(
      `INSERT INTO user_data_collection
         (record_id, session_id, timestamp_utc, first_name, last_name,
          email, calculation_count, ip_address, user_agent, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (record_id) DO NOTHING`,
      [
        record_id, session_id, timestamp_utc,
        sanitizeName(first_name), sanitizeName(last_name),
        normalizeEmail(email),
        count,
        storedIp, user_agent,
        leadSource,
      ]
    )
    queueWelcomeEmail(normalizeEmail(email), sanitizeName(first_name))
    queueCrmLead(normalizeEmail(email), sanitizeName(first_name), sanitizeName(last_name), leadSource)
    res.json({ success: true, record_id })
  } catch (err) {
    console.error('[user-data] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Track usage event ────────────────────────────
// First-party usage tracking for ALL visitors, anonymous or identified.
// Keyed by the browser-generated session UUID; IP is anonymized before storage.
app.post('/api/track-usage', async (req, res) => {
  const { session_id, feature, gate, email } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  if (typeof feature !== 'string' || !USAGE_FEATURES.has(feature)) {
    return res.status(400).json({ success: false, error: 'Unknown feature' })
  }
  const cleanGate  = USAGE_GATES.has(gate) ? gate : null
  const cleanEmail = isValidEmail(email) ? normalizeEmail(email) : null

  if (!pool) return res.json({ success: true, storage: 'none' })

  try {
    await pool.query(
      `INSERT INTO usage_events (session_id, email, feature, gate, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        session_id, cleanEmail, feature, cleanGate,
        anonymizeIp(req.ip || 'unknown'),
        clamp(req.headers['user-agent'] || 'unknown', 512),
      ]
    )
    res.json({ success: true })
  } catch (err) {
    console.error('[track-usage] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Track a vehicle search (market analytics) ────
// Fired when a visitor selects a make/model in a tool. State is optional —
// it's recorded only when the visitor has entered a ZIP/state. make/model are
// validated against the vehicle database so the analytics tables stay clean.
app.post('/api/track-search', async (req, res) => {
  const { session_id, state, make, model, year } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  if (typeof make !== 'string' || typeof model !== 'string') {
    return res.status(400).json({ success: false, error: 'make and model required' })
  }
  // Only accept real make/model pairs that exist in the vehicle database.
  const modelData = VEHICLES[make]?.[model]
  if (!modelData) {
    return res.status(400).json({ success: false, error: 'Unknown make/model' })
  }

  const cleanState = typeof state === 'string' && US_STATES.has(state.toUpperCase())
    ? state.toUpperCase()
    : null

  // Trust the database for the year range and segment, not the client.
  let cleanYear = null
  const parsedYear = parseInt(year, 10)
  if (!isNaN(parsedYear) && parsedYear >= 1990 && parsedYear <= 2035) cleanYear = parsedYear
  const segment = typeof modelData.type === 'string' ? modelData.type.slice(0, 20) : null

  if (!pool) return res.json({ success: true, storage: 'none' })

  try {
    await pool.query(
      `INSERT INTO vehicle_searches (session_id, state, make, model, year, segment)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [session_id, cleanState, make, model, cleanYear, segment]
    )
    res.json({ success: true })
  } catch (err) {
    console.error('[track-search] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Track a completed calculation (market analytics) ────
// Fired alongside the calculator_completed GA4 event, capturing the numbers a
// visitor entered into a TCO calculator (asking price, mileage, financing
// terms). Same hygiene as /api/track-search: session UUID only, make/model
// validated against the vehicle database. Location is stored coarse — the
// 2-letter state and the first 3 zip digits; a full 5-digit zip is never
// persisted even if the client sends one. Out-of-range numbers are nulled
// rather than rejected so one bad field doesn't cost the whole row.
app.post('/api/track-calculation', async (req, res) => {
  const {
    session_id, state, zip3, make, model, year,
    listing_type, asking_price, mileage, financing_term_months, apr, down_payment,
  } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  if (typeof make !== 'string' || typeof model !== 'string') {
    return res.status(400).json({ success: false, error: 'make and model required' })
  }
  // Only accept real make/model pairs that exist in the vehicle database.
  const modelData = VEHICLES[make]?.[model]
  if (!modelData) {
    return res.status(400).json({ success: false, error: 'Unknown make/model' })
  }

  const cleanState = typeof state === 'string' && US_STATES.has(state.toUpperCase())
    ? state.toUpperCase()
    : null

  // Truncate whatever zip was sent to its first 3 digits before storing.
  const zipDigits = typeof zip3 === 'string' ? zip3.replace(/\D/g, '') : ''
  const cleanZip3 = zipDigits.length >= 3 ? zipDigits.slice(0, 3) : null

  // Trust the database for the year range and segment, not the client.
  let cleanYear = null
  const parsedYear = parseInt(year, 10)
  if (!isNaN(parsedYear) && parsedYear >= 1990 && parsedYear <= 2035) cleanYear = parsedYear
  const segment = typeof modelData.type === 'string' ? modelData.type.slice(0, 20) : null

  const cleanListing = listing_type === 'dealer' || listing_type === 'private_party'
    ? listing_type
    : 'unspecified'

  // Whole-integer field within [min, max], else null.
  const intInRange = (v, min, max) => {
    if (v === null || v === undefined || v === '') return null
    const n = Math.round(Number(v))
    return Number.isFinite(n) && n >= min && n <= max ? n : null
  }
  const cleanPrice   = intInRange(asking_price, 1, 499999)          // 0 < price < 500000
  const cleanMileage = intInRange(mileage, 0, 499999)               // 0 <= mileage < 500000
  const cleanTerm    = intInRange(financing_term_months, 1, 120)
  const cleanDown    = intInRange(down_payment, 0, 499999)
  const parsedApr    = Number(apr)
  const cleanApr     = apr !== null && apr !== undefined && apr !== ''
    && Number.isFinite(parsedApr) && parsedApr >= 0 && parsedApr <= 99.99
    ? Math.round(parsedApr * 100) / 100
    : null

  if (!pool) return res.json({ success: true, storage: 'none' })

  try {
    // Upsert: one row per session+vehicle. Later passes (the personalize
    // panel fires after the first snapshot) refresh the row and updated_at.
    // COALESCE keeps a previously captured value when a later pass sends
    // null (e.g. a slider moved back to its default) — the row always holds
    // the best numbers the visitor has entered so far.
    await pool.query(
      `INSERT INTO calculation_snapshots
         (session_id, state, zip3, make, model, year, segment, listing_type,
          asking_price, mileage, financing_term_months, apr, down_payment)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (session_id, make, model, COALESCE(year, 0)) DO UPDATE SET
         state        = COALESCE(EXCLUDED.state, calculation_snapshots.state),
         zip3         = COALESCE(EXCLUDED.zip3, calculation_snapshots.zip3),
         segment      = COALESCE(EXCLUDED.segment, calculation_snapshots.segment),
         listing_type = CASE WHEN EXCLUDED.listing_type = 'unspecified'
                             THEN calculation_snapshots.listing_type
                             ELSE EXCLUDED.listing_type END,
         asking_price          = COALESCE(EXCLUDED.asking_price, calculation_snapshots.asking_price),
         mileage               = COALESCE(EXCLUDED.mileage, calculation_snapshots.mileage),
         financing_term_months = COALESCE(EXCLUDED.financing_term_months, calculation_snapshots.financing_term_months),
         apr                   = COALESCE(EXCLUDED.apr, calculation_snapshots.apr),
         down_payment          = COALESCE(EXCLUDED.down_payment, calculation_snapshots.down_payment),
         updated_at            = CURRENT_TIMESTAMP`,
      [session_id, cleanState, cleanZip3, make, model, cleanYear, segment, cleanListing,
       cleanPrice, cleanMileage, cleanTerm, cleanApr, cleanDown]
    )
    res.json({ success: true })
  } catch (err) {
    console.error('[track-calculation] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Public market analytics ──────────────────────
// Aggregate-only, no PII. Powers the /market page. Counts DISTINCT sessions
// (not raw hits) so a single visitor can't skew the rankings. Optionally
// scoped to a state via ?state=CA.
app.get('/api/market-analytics', async (req, res) => {
  if (!pool) return res.json({ available: false, reason: 'db_not_configured' })

  const stateParam = typeof req.query.state === 'string' ? req.query.state.toUpperCase() : ''
  const state = US_STATES.has(stateParam) ? stateParam : null
  const win = `NOW() - INTERVAL '${MARKET_WINDOW_DAYS} days'`

  try {
    const [totals, topModels, topMakes, statesWithData] = await Promise.all([
      pool.query(
        `SELECT COUNT(DISTINCT state)          AS states_covered,
                COUNT(DISTINCT (make||model))  AS unique_models
         FROM vehicle_searches WHERE created_at > ${win}`
      ),
      pool.query(
        `SELECT make, model, COUNT(DISTINCT session_id)::int AS searches
         FROM vehicle_searches WHERE created_at > ${win}
         GROUP BY make, model ORDER BY searches DESC, make, model LIMIT 10`
      ),
      pool.query(
        `SELECT make, COUNT(DISTINCT session_id)::int AS searches
         FROM vehicle_searches WHERE created_at > ${win}
         GROUP BY make ORDER BY searches DESC, make LIMIT 10`
      ),
      pool.query(
        `SELECT DISTINCT state FROM vehicle_searches
         WHERE state IS NOT NULL AND created_at > ${win} ORDER BY state`
      ),
    ])

    // Public rankings expose ORDER and a relative weight only — never raw search
    // counts. The top item in each list is weight 100; everything else is scaled
    // against it. Absolute quantities remain backend-only (insights export).
    const toRanked = rows => {
      const max = rows.reduce((m, r) => Math.max(m, r.searches), 0) || 1
      return rows.map(({ searches, ...rest }) => ({
        ...rest,
        weight: Math.max(1, Math.round((searches / max) * 100)),
      }))
    }

    const payload = {
      available:  true,
      generatedAt: new Date().toISOString(),
      windowDays: MARKET_WINDOW_DAYS,
      totals: {
        statesCovered: parseInt(totals.rows[0].states_covered, 10),
        uniqueModels:  parseInt(totals.rows[0].unique_models, 10),
      },
      topModels:      toRanked(topModels.rows),
      topMakes:       toRanked(topMakes.rows),
      statesWithData: statesWithData.rows.map(r => r.state),
    }

    if (state) {
      const stateModels = await pool.query(
        `SELECT make, model, COUNT(DISTINCT session_id)::int AS searches
         FROM vehicle_searches
         WHERE state = $1 AND created_at > ${win}
         GROUP BY make, model ORDER BY searches DESC, make, model LIMIT 10`,
        [state]
      )
      payload.state = state
      payload.stateTopModels = toRanked(stateModels.rows)
    }

    res.json(payload)
  } catch (err) {
    console.error('[market-analytics] DB error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Full market insights export (sellable) ───────
// Protected by the INSIGHTS_API_KEY header. Returns the complete per-state
// ranking breakdown — the dataset that can be licensed to dealers, lenders,
// and market researchers. Not exposed to the public /market page.
// Shared x-api-key gate for the /api/insights/* exports. Sends the error
// response and returns false when the caller isn't authorized.
function requireInsightsKey(req, res) {
  if (!INSIGHTS_API_KEY) {
    res.status(503).json({ error: 'Insights export not configured' })
    return false
  }
  const provided = req.get('x-api-key') || ''
  // Constant-time comparison to avoid leaking the key via timing.
  const ok = provided.length === INSIGHTS_API_KEY.length &&
    crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(INSIGHTS_API_KEY))
  if (!ok) {
    console.warn(`[insights] unauthorized attempt — IP: ${anonymizeIp(req.ip)}`)
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }
  return true
}

app.get('/api/insights/market', async (req, res) => {
  if (!requireInsightsKey(req, res)) return
  if (!pool) return res.status(503).json({ error: 'DB not configured' })

  const windowDays = Math.min(Math.max(parseInt(req.query.windowDays, 10) || MARKET_WINDOW_DAYS, 1), MARKET_RETENTION_DAYS)
  const perState   = Math.min(Math.max(parseInt(req.query.perState, 10) || 25, 1), 100)
  const win = `NOW() - INTERVAL '${windowDays} days'`

  try {
    const [byStateRows, makeRows, nationalRows] = await Promise.all([
      pool.query(
        `SELECT state, make, model, segment,
                COUNT(DISTINCT session_id)::int AS searchers,
                COUNT(*)::int                   AS hits
         FROM vehicle_searches
         WHERE state IS NOT NULL AND created_at > ${win}
         GROUP BY state, make, model, segment
         ORDER BY state, searchers DESC, hits DESC`
      ),
      pool.query(
        `SELECT state, make,
                COUNT(DISTINCT session_id)::int AS searchers
         FROM vehicle_searches
         WHERE state IS NOT NULL AND created_at > ${win}
         GROUP BY state, make ORDER BY state, searchers DESC`
      ),
      pool.query(
        `SELECT make, model, segment,
                COUNT(DISTINCT session_id)::int AS searchers,
                COUNT(*)::int                   AS hits
         FROM vehicle_searches WHERE created_at > ${win}
         GROUP BY make, model, segment
         ORDER BY searchers DESC, hits DESC LIMIT 100`
      ),
    ])

    // Assemble per-state breakdown, capping each state's model list at perState.
    const byState = {}
    for (const row of byStateRows.rows) {
      const s = (byState[row.state] ||= { totalSearchers: 0, topModels: [], topMakes: [] })
      if (s.topModels.length < perState) {
        s.topModels.push({
          make: row.make, model: row.model, segment: row.segment,
          searchers: row.searchers, hits: row.hits,
        })
      }
    }
    for (const row of makeRows.rows) {
      const s = byState[row.state]
      if (s && s.topMakes.length < perState) {
        s.topMakes.push({ make: row.make, searchers: row.searchers })
      }
    }
    // totalSearchers per state = distinct sessions in that state
    const stateTotals = await pool.query(
      `SELECT state, COUNT(DISTINCT session_id)::int AS searchers
       FROM vehicle_searches
       WHERE state IS NOT NULL AND created_at > ${win}
       GROUP BY state`
    )
    for (const row of stateTotals.rows) {
      if (byState[row.state]) byState[row.state].totalSearchers = row.searchers
    }

    res.json({
      generatedAt: new Date().toISOString(),
      windowDays,
      perState,
      national: nationalRows.rows,
      byState,
    })
  } catch (err) {
    console.error('[insights] DB error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Money Values Assessment results ──────────────
// Save (upsert per session), read back by share code, and delete. Raw
// answers are validated against the current question bank and re-scored
// here so the analytics table never holds client-computed numbers.
const MV_RESULT_ID_RE = /^[A-Za-z0-9_-]{12}$/
const MV_INCOME_BANDS = new Set(INCOME_BANDS.map(([, label]) => label))

app.post('/api/money-values', async (req, res) => {
  const { session_id, quiz_version, answers, tier_overrides, profile, deep_version, deep_answers } = req.body || {}
  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  if (quiz_version !== MONEY_VALUES_QUIZ_VERSION || !validAnswers(answers)) {
    return res.status(400).json({ success: false, error: 'Answers do not match the current assessment' })
  }
  // The deep dive is optional; answers from another deep version are dropped.
  const deepAnswers = deep_version === MONEY_VALUES_DEEP_VERSION && validDeepAnswers(deep_answers) ? deep_answers : null
  const overrides = cleanTierOverrides(tier_overrides)
  const r = assess(answers, deepAnswers)
  const d = r.deep
  const tiers = { ...r.tiers, ...overrides }
  const round3 = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1000) / 1000]))

  // Coarse profile only; anything unrecognized is stored as null.
  const p = profile && typeof profile === 'object' ? profile : {}
  const state = typeof p.state === 'string' && US_STATES.has(p.state.toUpperCase()) ? p.state.toUpperCase() : null
  const ageRange = AGE_RANGES.includes(p.age_range) ? p.age_range : null
  const household = p.household === 'single' || p.household === 'couple' ? p.household : null
  const children = Number.isInteger(p.children) && p.children >= 0 && p.children <= 3 ? p.children : null
  const incomeBandVal = MV_INCOME_BANDS.has(p.income_band) ? p.income_band : null
  const areaType = ['city', 'metro', 'rural'].includes(p.area_type) ? p.area_type : null

  if (!pool) return res.json({ success: true, storage: 'none', result_id: null })

  try {
    const resultId = crypto.randomBytes(9).toString('base64url') // 12 chars, unguessable share code
    // A retake overwrites the row but keeps its share code. Profile fields use
    // COALESCE so a later "skip the profile" save doesn't erase earlier ones.
    const { rows } = await pool.query(
      `INSERT INTO money_values_results
         (result_id, session_id, quiz_version, answers, tier_overrides, archetype, dims, scores, tiers,
          top_category, state, age_range, household, children, income_band, area_type,
          deep_version, deep_answers, mindsets, mindset, spending_style, trigger_key, prefs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (session_id) DO UPDATE SET
         quiz_version   = EXCLUDED.quiz_version,
         answers        = EXCLUDED.answers,
         tier_overrides = EXCLUDED.tier_overrides,
         archetype      = EXCLUDED.archetype,
         dims           = EXCLUDED.dims,
         scores         = EXCLUDED.scores,
         tiers          = EXCLUDED.tiers,
         top_category   = EXCLUDED.top_category,
         state          = COALESCE(EXCLUDED.state, money_values_results.state),
         age_range      = COALESCE(EXCLUDED.age_range, money_values_results.age_range),
         household      = COALESCE(EXCLUDED.household, money_values_results.household),
         children       = COALESCE(EXCLUDED.children, money_values_results.children),
         income_band    = COALESCE(EXCLUDED.income_band, money_values_results.income_band),
         area_type      = COALESCE(EXCLUDED.area_type, money_values_results.area_type),
         deep_version   = EXCLUDED.deep_version,
         deep_answers   = EXCLUDED.deep_answers,
         mindsets       = EXCLUDED.mindsets,
         mindset        = EXCLUDED.mindset,
         spending_style = EXCLUDED.spending_style,
         trigger_key    = EXCLUDED.trigger_key,
         prefs          = EXCLUDED.prefs,
         updated_at     = CURRENT_TIMESTAMP
       RETURNING result_id`,
      [resultId, session_id, MONEY_VALUES_QUIZ_VERSION, JSON.stringify(answers), JSON.stringify(overrides),
       r.archetype.code, JSON.stringify(round3(r.dims)), JSON.stringify(round3(r.scores)), JSON.stringify(tiers),
       r.ranked[0]?.key ?? null, state, ageRange, household, children, incomeBandVal, areaType,
       d ? MONEY_VALUES_DEEP_VERSION : null, d ? JSON.stringify(deepAnswers) : null,
       d ? JSON.stringify(round3(d.mindsets)) : null, d?.mindset ?? null, d?.spendingStyle ?? null,
       d?.trigger ?? null, d ? JSON.stringify(d.prefs) : null]
    )
    res.json({ success: true, result_id: rows[0].result_id })
  } catch (err) {
    console.error('[money-values] save error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// Public read by share code: answers + tag overrides only (the page re-scores
// them). Never returns the session id or any profile field.
app.get('/api/money-values/:resultId', async (req, res) => {
  const { resultId } = req.params
  if (!MV_RESULT_ID_RE.test(resultId)) return res.status(404).json({ error: 'Not found' })
  if (!pool) return res.status(404).json({ error: 'Not found' })
  try {
    const { rows } = await pool.query(
      `SELECT quiz_version, answers, tier_overrides, deep_version, deep_answers, updated_at
       FROM money_values_results WHERE result_id = $1`, [resultId]
    )
    if (!rows.length) return res.status(404).json({ error: 'Not found' })
    const row = rows[0]
    if (row.quiz_version !== MONEY_VALUES_QUIZ_VERSION) return res.status(410).json({ error: 'Result is from an older version of the assessment' })
    res.json({
      answers: row.answers, tier_overrides: row.tier_overrides,
      deep_answers: row.deep_version === MONEY_VALUES_DEEP_VERSION ? row.deep_answers : null,
      saved_at: row.updated_at,
    })
  } catch (err) {
    console.error('[money-values] read error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Visitor-initiated erasure of their saved result (keyed by session UUID).
app.post('/api/money-values/delete', async (req, res) => {
  const { session_id } = req.body || {}
  if (!isValidUUID(session_id)) return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  if (!pool) return res.json({ success: true })
  try {
    await pool.query('DELETE FROM money_values_results WHERE session_id = $1', [session_id])
    res.json({ success: true })
  } catch (err) {
    console.error('[money-values] delete error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Money values insights export (protected) ─────
// Aggregate spending-values data: archetype mix, per-category average score
// and love/cut rates, overall and by income band, area type and state. Groups smaller
// than MV_MIN_CELL respondents are suppressed so no breakdown can single out
// an individual.
const MV_MIN_CELL = 5
app.get('/api/insights/money-values', async (req, res) => {
  if (!requireInsightsKey(req, res)) return
  if (!pool) return res.status(503).json({ error: 'DB not configured' })
  const windowDays = Math.min(Math.max(parseInt(req.query.windowDays, 10) || MARKET_RETENTION_DAYS, 1), MARKET_RETENTION_DAYS)
  const win = `NOW() - INTERVAL '${windowDays} days'`
  // Per-category stats, optionally grouped by one coarse profile column.
  const categoryStats = groupCol => pool.query(
    `SELECT ${groupCol ? `${groupCol} AS grp,` : ''} k AS category,
            COUNT(*)::int AS n,
            ROUND(AVG((m.scores->>k)::numeric), 3)::float AS avg_score,
            ROUND(AVG(CASE WHEN m.tiers->>k = 'love' THEN 1 ELSE 0 END), 3)::float AS love_rate,
            ROUND(AVG(CASE WHEN m.tiers->>k = 'cut'  THEN 1 ELSE 0 END), 3)::float AS cut_rate
     FROM money_values_results m, unnest($1::text[]) AS k
     WHERE m.updated_at > ${win} ${groupCol ? `AND ${groupCol} IS NOT NULL` : ''}
     GROUP BY ${groupCol ? 'grp, ' : ''}k`,
    [MONEY_VALUES_CATEGORIES]
  )
  const nest = rows => {
    const out = {}
    for (const r of rows) {
      if (r.n < MV_MIN_CELL) continue
      const g = (out[r.grp] ||= { respondents: r.n, categories: {} })
      g.categories[r.category] = { avgScore: r.avg_score, loveRate: r.love_rate, cutRate: r.cut_rate }
    }
    return out
  }
  try {
    // Deep-dive mixes: share of deep-dive respondents per value, overall and by
    // income band and area type (same small-cell suppression).
    const mix = (expr, groupCol) => pool.query(
      `SELECT ${groupCol ? `${groupCol} AS grp,` : `'all' AS grp,`} ${expr} AS v, COUNT(*)::int AS n
       FROM money_values_results
       WHERE updated_at > ${win} AND deep_version IS NOT NULL ${groupCol ? `AND ${groupCol} IS NOT NULL` : ''}
       GROUP BY grp, v`
    )
    const DEEP_FIELDS = {
      mindset: `COALESCE(mindset, 'none')`, spendingStyle: 'spending_style', trigger: `COALESCE(trigger_key, 'none')`,
      housing: `prefs->>'housing'`, commute: `prefs->>'commute'`, own: `prefs->>'own'`, carAge: `prefs->>'carAge'`, groceries: `prefs->>'groceries'`,
    }
    const deepMix = async groupCol => {
      const out = {}
      await Promise.all(Object.entries(DEEP_FIELDS).map(async ([field, expr]) => {
        const { rows } = await mix(expr, groupCol)
        const totals = {}
        for (const r of rows) totals[r.grp] = (totals[r.grp] ?? 0) + r.n
        for (const r of rows) {
          if (totals[r.grp] < MV_MIN_CELL || r.n < MV_MIN_CELL) continue
          const g = (out[r.grp] ||= { respondents: totals[r.grp] })
          ;(g[field] ||= {})[r.v] = Math.round(r.n / totals[r.grp] * 1000) / 1000
        }
      }))
      return groupCol ? out : out.all ?? { respondents: 0 }
    }
    const [deepAll, deepByBand, deepByArea] = await Promise.all([deepMix(null), deepMix('income_band'), deepMix('area_type')])

    const [total, archetypes, overall, byBand, byArea, byState, byStateArch] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS n FROM money_values_results WHERE updated_at > ${win}`),
      pool.query(`SELECT archetype, COUNT(*)::int AS n FROM money_values_results WHERE updated_at > ${win} GROUP BY archetype ORDER BY n DESC`),
      categoryStats(null),
      categoryStats('income_band'),
      categoryStats('area_type'),
      categoryStats('state'),
      pool.query(`SELECT state, archetype, COUNT(*)::int AS n FROM money_values_results
                  WHERE updated_at > ${win} AND state IS NOT NULL GROUP BY state, archetype`),
    ])
    const states = nest(byState.rows)
    for (const r of byStateArch.rows) {
      if (!states[r.state] || r.n < MV_MIN_CELL) continue
      ;(states[r.state].archetypes ||= {})[r.archetype] = r.n
    }
    res.json({
      generatedAt: new Date().toISOString(),
      windowDays,
      quizVersion: MONEY_VALUES_QUIZ_VERSION,
      minCellSize: MV_MIN_CELL,
      respondents: total.rows[0].n,
      archetypes: archetypes.rows.filter(r => r.n >= MV_MIN_CELL),
      categories: Object.fromEntries(overall.rows.map(r => [r.category, { avgScore: r.avg_score, loveRate: r.love_rate, cutRate: r.cut_rate }])),
      byIncomeBand: nest(byBand.rows),
      byAreaType: nest(byArea.rows),
      byState: states,
      // Optional deep dive: shares of respondents per money belief, spending
      // style, overspending trigger and fixed-cost preference.
      deepDive: { version: MONEY_VALUES_DEEP_VERSION, mindsetKeys: MONEY_VALUES_MINDSETS, ...deepAll, byIncomeBand: deepByBand, byAreaType: deepByArea },
    })
  } catch (err) {
    console.error('[insights/money-values] DB error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Claim bonus credits (email funnel) ───────────
// Trades name + email for BONUS_CREDITS free Pro calculations.
// One claim per email (re-claiming restores the remaining balance) and
// one claim per anonymous session, so a device can't farm credits with
// throwaway emails. Also records the lead in user_data_collection.
app.post('/api/claim-bonus', sensitiveLimiter, async (req, res) => {
  const { session_id, first_name, last_name, email } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  const cleanFirst = sanitizeName(first_name)
  const cleanLast  = sanitizeName(last_name)
  if (!cleanFirst || !cleanLast) {
    return res.status(400).json({ success: false, error: 'First and last name required' })
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address' })
  }
  const normEmail = normalizeEmail(email)

  if (!pool) {
    console.log('[claim-bonus] No DB configured — granting without persistence')
    return res.json({ success: true, creditsLeft: BONUS_CREDITS, storage: 'none' })
  }

  try {
    // Re-claim with a known email → restore the remaining balance (new device, cleared storage)
    const existing = await pool.query(
      `SELECT credits_granted, credits_used FROM bonus_credits WHERE email = $1`,
      [normEmail]
    )
    if (existing.rows.length > 0) {
      const { credits_granted, credits_used } = existing.rows[0]
      return res.json({
        success:     true,
        restored:    true,
        creditsLeft: Math.max(0, credits_granted - credits_used),
      })
    }

    // One claim per anonymous session
    const sess = await pool.query(
      `SELECT 1 FROM bonus_credits WHERE session_id = $1 LIMIT 1`,
      [session_id]
    )
    if (sess.rows.length > 0) {
      return res.json({ success: false, error: 'device_claimed' })
    }

    await pool.query(
      `INSERT INTO bonus_credits (email, session_id, first_name, last_name, credits_granted, ip_hash)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [normEmail, session_id, cleanFirst, cleanLast, BONUS_CREDITS, pseudonymizeIp(req.ip || 'unknown')]
    )
    // Record the lead alongside the credit grant
    await pool.query(
      `INSERT INTO user_data_collection
         (record_id, session_id, timestamp_utc, first_name, last_name,
          email, calculation_count, ip_address, user_agent, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (record_id) DO NOTHING`,
      [
        crypto.randomUUID(), session_id, new Date().toISOString(),
        cleanFirst, cleanLast, normEmail, 0,
        anonymizeIp(req.ip || 'unknown'),
        clamp(req.headers['user-agent'] || 'unknown', 512),
        'email_unlock',
      ]
    )
    queueWelcomeEmail(normEmail, cleanFirst)
    queueCrmLead(normEmail, cleanFirst, cleanLast, 'email_unlock')
    res.json({ success: true, creditsLeft: BONUS_CREDITS })
  } catch (err) {
    console.error('[claim-bonus] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Spend one bonus credit ───────────────────────
// Atomic decrement — the server is the source of truth for the balance.
app.post('/api/spend-bonus', sensitiveLimiter, async (req, res) => {
  const { session_id, email, feature } = req.body

  if (!isValidUUID(session_id)) {
    return res.status(400).json({ success: false, error: 'Invalid session_id format' })
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address' })
  }
  const normEmail = normalizeEmail(email)

  if (!pool) {
    console.log('[spend-bonus] No DB configured — allowing without persistence')
    return res.json({ success: true, creditsLeft: BONUS_CREDITS, storage: 'none' })
  }

  try {
    const result = await pool.query(
      `UPDATE bonus_credits
         SET credits_used = credits_used + 1, updated_at = NOW()
       WHERE email = $1 AND credits_used < credits_granted
       RETURNING credits_granted - credits_used AS credits_left`,
      [normEmail]
    )
    if (result.rows.length > 0) {
      // Log the spend as a usage event so bonus usage is queryable server-side
      const cleanFeature = USAGE_FEATURES.has(feature) ? feature : 'bonus_spend'
      await pool.query(
        `INSERT INTO usage_events (session_id, email, feature, gate, ip_address, user_agent)
         VALUES ($1,$2,$3,'bonus',$4,$5)`,
        [
          session_id, normEmail, cleanFeature,
          anonymizeIp(req.ip || 'unknown'),
          clamp(req.headers['user-agent'] || 'unknown', 512),
        ]
      )
      return res.json({ success: true, creditsLeft: result.rows[0].credits_left })
    }
    const claimedRow = await pool.query(`SELECT 1 FROM bonus_credits WHERE email = $1`, [normEmail])
    res.json({
      success:     false,
      reason:      claimedRow.rows.length > 0 ? 'exhausted' : 'not_claimed',
      creditsLeft: 0,
    })
  } catch (err) {
    console.error('[spend-bonus] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Bonus credit balance ─────────────────────────
app.post('/api/bonus-status', sensitiveLimiter, async (req, res) => {
  const { email } = req.body
  if (!isValidEmail(email)) {
    return res.status(400).json({ success: false, error: 'Invalid email address' })
  }
  if (!pool) return res.json({ success: true, claimed: null, storage: 'none' })

  try {
    const result = await pool.query(
      `SELECT credits_granted, credits_used FROM bonus_credits WHERE email = $1`,
      [normalizeEmail(email)]
    )
    if (result.rows.length === 0) {
      return res.json({ success: true, claimed: false, creditsLeft: 0 })
    }
    const { credits_granted, credits_used } = result.rows[0]
    res.json({
      success:     true,
      claimed:     true,
      creditsLeft: Math.max(0, credits_granted - credits_used),
    })
  } catch (err) {
    console.error('[bonus-status] DB error:', err.message)
    res.status(500).json({ success: false, error: 'Internal server error' })
  }
})

// ── API: Create Stripe checkout session ───────────────
app.post('/api/create-checkout-session', sensitiveLimiter, async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Payments not configured' })

  const { email, passType = 'one_time' } = req.body
  // Only allow relative paths that start with / to prevent URL manipulation
  const rawCancel = typeof req.body.cancelPath === 'string' ? req.body.cancelPath : ''
  const cancelPath = /^\/[^/]/.test(rawCancel) ? rawCancel : '/tco'

  const isSubscription = passType === 'subscription'
  const priceId = isSubscription ? PRICE_ID : ONE_TIME_PRICE_ID

  if (!priceId) return res.status(503).json({ error: 'Stripe price not configured' })

  try {
    const session = await stripe.checkout.sessions.create({
      mode: isSubscription ? 'subscription' : 'payment',
      payment_method_types: ['card'],
      customer_email: email ? email.trim().toLowerCase() : undefined,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${APP_URL}/subscribe?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${APP_URL}${cancelPath}`,
      metadata: { source: 'cashpedal' },
    })
    res.json({ url: session.url })
  } catch (err) {
    console.error('[checkout] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Verify Stripe checkout session ───────────────
// Called on the success page to confirm payment and get email
app.get('/api/verify-session', async (req, res) => {
  if (!stripe) return res.json({ valid: false, reason: 'payments_not_configured' })

  const { session_id } = req.query
  if (!session_id) return res.status(400).json({ error: 'session_id required' })

  try {
    const session = await stripe.checkout.sessions.retrieve(session_id, {
      expand: ['subscription'],
    })
    if (session.payment_status !== 'paid') {
      return res.json({ valid: false, reason: 'not_paid' })
    }

    const email = (session.customer_details?.email || '').toLowerCase()

    if (session.mode === 'payment') {
      const accessUntil = new Date(Date.now() + ACCESS_DAYS * 24 * 60 * 60 * 1000)
      if (email && pool) {
        await pool.query(
          `INSERT INTO subscribers
             (email, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end, purchase_type)
           VALUES ($1,$2,NULL,'active',$3,'one_time')
           ON CONFLICT (email) DO UPDATE SET
             stripe_customer_id     = EXCLUDED.stripe_customer_id,
             stripe_subscription_id = NULL,
             subscription_status    = 'active',
             current_period_end     = $3,
             purchase_type          = 'one_time',
             updated_at             = NOW()`,
          [email, session.customer, accessUntil]
        )
        queuePurchaseEmail(email, session.id, 'one_time', accessUntil)
        queueCrmPurchase(email, session.id, 'one_time', session.amount_total)
      }
      return res.json({ valid: true, email, expires: accessUntil.toISOString(), purchaseType: 'one_time' })
    }

    const sub = session.subscription

    if (email && pool && sub) {
      const periodEnd = typeof sub === 'object' ? sub.current_period_end : null
      await pool.query(
        `INSERT INTO subscribers
           (email, stripe_customer_id, stripe_subscription_id, subscription_status, current_period_end, purchase_type)
         VALUES ($1,$2,$3,'active', ${periodEnd ? 'to_timestamp($4)' : 'NULL'},'subscription')
         ON CONFLICT (email) DO UPDATE SET
           stripe_customer_id     = EXCLUDED.stripe_customer_id,
           stripe_subscription_id = EXCLUDED.stripe_subscription_id,
           subscription_status    = 'active',
           current_period_end     = ${periodEnd ? 'to_timestamp($4)' : 'NULL'},
           purchase_type          = 'subscription',
           updated_at             = NOW()`,
        periodEnd
          ? [email, session.customer, typeof sub === 'object' ? sub.id : sub, periodEnd]
          : [email, session.customer, typeof sub === 'object' ? sub.id : sub]
      )
      queuePurchaseEmail(email, session.id, 'subscription', null)
      queueCrmPurchase(email, session.id, 'subscription', session.amount_total)
    }

    const expiresAt = (typeof sub === 'object' && sub.current_period_end)
      ? new Date(sub.current_period_end * 1000).toISOString()
      : null

    res.json({ valid: true, email, expires: expiresAt, purchaseType: 'subscription' })
  } catch (err) {
    console.error('[verify-session] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Check subscription status by email ───────────
// POST (not GET) so the email address never appears in server access logs,
// browser history, CDN logs, or Referer headers.
app.post('/api/subscription-status', sensitiveLimiter, async (req, res) => {
  const email = normalizeEmail((req.body && req.body.email) || '')
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required' })
  if (!pool)  return res.json({ active: false, reason: 'db_not_configured' })

  // Pro users bypass all checks
  if (PRO_USERS_SERVER.has(email)) {
    return res.json({ active: true, status: 'active', expires: null })
  }

  try {
    const result = await pool.query(
      `SELECT subscription_status, current_period_end, purchase_type
       FROM subscribers WHERE email = $1`,
      [email]
    )
    if (result.rows.length === 0) return res.json({ active: false })

    const { subscription_status, current_period_end, purchase_type } = result.rows[0]
    const active = (subscription_status === 'active' || subscription_status === 'canceling') &&
      (!current_period_end || new Date(current_period_end) > new Date())

    if (!active) {
      // Return the same shape as "email not found" — callers must not be able
      // to distinguish "unknown email" from "email exists but inactive".
      return res.json({ active: false })
    }

    // ── Device-limit enforcement ──────────────────────
    // Raw IP is used only in-process for HMAC computation and never persisted.
    const pseudoIp = pseudonymizeIp(req.ip || 'unknown')

    // Expire stale devices (not seen in DEVICE_EXPIRY_DAYS days)
    await pool.query(
      `DELETE FROM subscriber_devices
       WHERE email = $1
         AND last_seen < NOW() - INTERVAL '${DEVICE_EXPIRY_DAYS} days'`,
      [email]
    )

    if (pseudoIp === 'unknown') {
      // IP_HMAC_SECRET not configured — skip device enforcement, allow access
    } else {
      // Check if this IP is already registered for this subscriber
      const existing = await pool.query(
        `SELECT id FROM subscriber_devices WHERE email = $1 AND ip_address = $2`,
        [email, pseudoIp]
      )

      if (existing.rows.length > 0) {
        // Known device — refresh last_seen and allow
        await pool.query(
          `UPDATE subscriber_devices SET last_seen = NOW()
           WHERE email = $1 AND ip_address = $2`,
          [email, pseudoIp]
        )
      } else {
        // New device — count how many active devices exist
        const countResult = await pool.query(
          `SELECT COUNT(*) AS cnt FROM subscriber_devices WHERE email = $1`,
          [email]
        )
        const deviceCount = parseInt(countResult.rows[0].cnt, 10)

        if (deviceCount >= MAX_DEVICES) {
          console.log(`[device-limit] ${redactEmail(email)} blocked — ${deviceCount} devices registered`)
          return res.json({
            active:  false,
            reason:  'device_limit',
            limit:   MAX_DEVICES,
            current: deviceCount,
          })
        }

        // Slot available — register new device
        await pool.query(
          `INSERT INTO subscriber_devices (email, ip_address)
           VALUES ($1, $2)
           ON CONFLICT (email, ip_address) DO UPDATE SET last_seen = NOW()`,
          [email, pseudoIp]
        )
      }
    }

    res.json({ active: true, status: subscription_status, expires: current_period_end, purchaseType: purchase_type })
  } catch (err) {
    console.error('[subscription-status] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Reset all registered devices for an email ────
app.post('/api/reset-devices', sensitiveLimiter, async (req, res) => {
  const email = normalizeEmail((req.body && req.body.email) || '')
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required' })
  if (!pool)  return res.status(503).json({ error: 'DB not configured' })
  console.log(`[reset-devices] attempt — email: ${redactEmail(email)}, IP: ${anonymizeIp(req.ip)}`)

  // Only allow reset for confirmed active subscribers
  try {
    const result = await pool.query(
      `SELECT subscription_status, current_period_end
       FROM subscribers WHERE email = $1`,
      [email]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No subscription found for this email' })
    }
    const { subscription_status, current_period_end } = result.rows[0]
    const active = (subscription_status === 'active' || subscription_status === 'canceling') &&
      (!current_period_end || new Date(current_period_end) > new Date())
    if (!active) {
      return res.status(403).json({ error: 'No active subscription found for this email' })
    }

    await pool.query(`DELETE FROM subscriber_devices WHERE email = $1`, [email])
    console.log(`[reset-devices] cleared devices for ${redactEmail(email)}`)
    res.json({ success: true })
  } catch (err) {
    console.error('[reset-devices] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Cancel subscription ──────────────────────────
// Uses the stricter cancelLimiter (5/hr) on top of the general apiLimiter (100/15min)
app.post('/api/cancel-subscription', cancelLimiter, async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Payments not configured' })

  const { email } = req.body
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required' })
  if (!pool)  return res.status(503).json({ error: 'DB not configured' })

  const normalizedEmail = normalizeEmail(email)
  console.log(`[cancel-subscription] attempt — email: ${redactEmail(normalizedEmail)}, IP: ${anonymizeIp(req.ip)}`)

  try {
    const result = await pool.query(
      `SELECT stripe_subscription_id, purchase_type FROM subscribers
       WHERE email = $1 AND subscription_status = 'active'`,
      [normalizedEmail]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'No active subscription found for this email' })
    }

    const { stripe_subscription_id, purchase_type } = result.rows[0]

    if (purchase_type === 'one_time') {
      return res.status(400).json({ error: 'One-time passes cannot be canceled — access expires automatically.' })
    }
    await stripe.subscriptions.update(stripe_subscription_id, {
      cancel_at_period_end: true,
    })
    await pool.query(
      `UPDATE subscribers SET subscription_status = 'canceling', updated_at = NOW()
       WHERE email = $1`,
      [normalizedEmail]
    )

    // Get the period end so we can tell the user when access ends
    const sub = await stripe.subscriptions.retrieve(stripe_subscription_id)
    const endsAt = sub.current_period_end
      ? new Date(sub.current_period_end * 1000).toISOString()
      : null

    res.json({
      success: true,
      message: 'Your subscription will cancel at the end of the billing period.',
      access_until: endsAt,
    })
  } catch (err) {
    console.error('[cancel-subscription] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: GDPR / CCPA right-to-erasure ────────────────
// Deletes all user-submitted profile data (name, email, calculation count).
// Consent records are retained — they are legal proof of agreement and are
// exempt from erasure under GDPR Art. 17(3)(b). Stripe payment records are
// also retained for financial dispute resolution; erasure requests for those
// must be submitted directly to Stripe.
app.post('/api/delete-my-data', sensitiveLimiter, async (req, res) => {
  const { email } = req.body
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required' })
  if (!pool) return res.status(503).json({ error: 'DB not configured' })

  const normalizedEmail = normalizeEmail(email)

  try {
    const subResult = await pool.query(
      `SELECT subscription_status FROM subscribers WHERE email = $1`,
      [normalizedEmail]
    )
    const isActive = subResult.rows.length > 0 &&
      ['active', 'canceling'].includes(subResult.rows[0].subscription_status)

    if (isActive) {
      return res.status(409).json({
        error: 'Cannot erase data while a subscription is active. Please cancel your subscription first.',
      })
    }

    // Remove user-provided profile data
    await pool.query(`DELETE FROM user_data_collection WHERE email = $1`, [normalizedEmail])
    // Remove bonus-credit grant and any usage events linked to this email
    await pool.query(`DELETE FROM bonus_credits WHERE email = $1`, [normalizedEmail])
    await pool.query(`DELETE FROM usage_events WHERE email = $1`, [normalizedEmail])
    // Remove device registrations — no longer needed once subscription is gone
    await pool.query(`DELETE FROM subscriber_devices WHERE email = $1`, [normalizedEmail])
    // Soft-delete the subscriber row so Stripe audit trail is preserved
    // but the email is no longer queryable for access checks.
    await pool.query(
      `UPDATE subscribers SET
         subscription_status = 'erased',
         email               = $2,
         updated_at          = NOW()
       WHERE email = $1`,
      [normalizedEmail, crypto.createHash('sha256').update(normalizedEmail).digest('hex')]
    )
    // Propagate erasure to the CRM processor (HubSpot) so the disclosed
    // recipient of this personal data drops it too.
    queueCrmErasure(normalizedEmail)

    console.log(`[delete-my-data] erasure completed — email: ${redactEmail(normalizedEmail)}, IP: ${anonymizeIp(req.ip)}`)
    // Return the same shape whether or not the email existed to prevent enumeration.
    res.json({ success: true, message: 'Your data has been erased.' })
  } catch (err) {
    console.error('[delete-my-data] error:', err.message)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// ── API: Verify / redeem promo code ───────────────────
// Two kinds of codes:
//  • PROMO_CODES (env) — unlimited redemptions, permanent access (legacy).
//  • BETA_PROMO_CODE — capped at BETA_PROMO_MAX_REDEMPTIONS distinct
//    browsers; each grant expires BETA_PROMO_ACCESS_DAYS after redemption.
//    Re-submitting from a browser that already redeemed returns its original
//    grant instead of consuming another slot.
app.post('/api/verify-promo-code', sensitiveLimiter, async (req, res) => {
  const { code, session_id } = req.body
  if (typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ valid: false, error: 'Code required' })
  }
  const cleanCode = code.trim()

  // Unlimited env-var codes — exact match, original behavior
  if (PROMO_CODES.has(cleanCode)) return res.json({ valid: true })

  if (cleanCode.toUpperCase() !== BETA_PROMO_CODE) {
    console.log(`[promo] invalid attempt — IP: ${anonymizeIp(req.ip)}`)
    return res.json({ valid: false })
  }

  // Beta code — server-enforced redemption cap + per-grant expiry
  if (!isValidUUID(session_id)) {
    return res.status(400).json({ valid: false, error: 'Invalid session_id format' })
  }
  if (!pool) {
    return res.status(503).json({ valid: false, error: 'Redemptions unavailable' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Serialize redemptions of this code so concurrent requests can't race
    // past the cap (count-then-insert is not atomic under READ COMMITTED).
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [BETA_PROMO_CODE])

    const existing = await client.query(
      `SELECT expires_at FROM promo_redemptions WHERE code = $1 AND session_id = $2`,
      [BETA_PROMO_CODE, session_id]
    )
    if (existing.rows.length > 0) {
      await client.query('COMMIT')
      const expiresAt = existing.rows[0].expires_at
      if (new Date(expiresAt) <= new Date()) {
        return res.json({ valid: false, error: 'expired' })
      }
      return res.json({ valid: true, expiresAt })
    }

    const used = (await client.query(
      `SELECT COUNT(*)::int AS used FROM promo_redemptions WHERE code = $1`,
      [BETA_PROMO_CODE]
    )).rows[0].used
    if (used >= BETA_PROMO_MAX_REDEMPTIONS) {
      await client.query('COMMIT')
      console.log(`[promo] beta code fully redeemed — attempt from IP: ${anonymizeIp(req.ip)}`)
      return res.json({ valid: false, error: 'fully_redeemed' })
    }

    const inserted = await client.query(
      `INSERT INTO promo_redemptions (code, session_id, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '${BETA_PROMO_ACCESS_DAYS} days')
       RETURNING expires_at`,
      [BETA_PROMO_CODE, session_id]
    )
    await client.query('COMMIT')
    console.log(`[promo] beta redemption ${used + 1}/${BETA_PROMO_MAX_REDEMPTIONS} — IP: ${anonymizeIp(req.ip)}`)
    res.json({ valid: true, expiresAt: inserted.rows[0].expires_at })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[promo] DB error:', err.message)
    res.status(500).json({ valid: false, error: 'Internal server error' })
  } finally {
    client.release()
  }
})

// ── API: Reliability data (NHTSA proxy + 7-day cache) ─
// Fetches recall counts and complaint summaries from NHTSA's free public API.
// Results are cached in nhtsa_cache so repeated page loads don't hammer NHTSA.
// Returns a degraded response (cached:false, error) on NHTSA timeout rather
// than a 502 so the UI can show a partial state without breaking the checklist.
app.get('/api/reliability/:make/:model/:year', async (req, res) => {
  const { make, model, year } = req.params

  const yearNum = parseInt(year, 10)
  if (!make || !model || isNaN(yearNum) || yearNum < 1990 || yearNum > 2030) {
    return res.status(400).json({ error: 'Invalid make, model, or year' })
  }

  const cleanMake  = clamp(String(make),  50)
  const cleanModel = clamp(String(model), 100)
  const cacheKey   = `${cleanMake}|${cleanModel}|${yearNum}`
  const CACHE_TTL  = 7 // days

  // Serve from cache when fresh
  if (pool) {
    try {
      const hit = await pool.query(
        `SELECT data FROM nhtsa_cache
         WHERE cache_key = $1 AND fetched_at > NOW() - INTERVAL '${CACHE_TTL} days'`,
        [cacheKey]
      )
      if (hit.rows.length > 0) return res.json({ ...hit.rows[0].data, cached: true })
    } catch (err) {
      console.warn('[reliability] cache read error:', err.message)
    }
  }

  // Fetch from NHTSA (both endpoints in parallel, 8 s timeout each)
  try {
    const enc  = s => encodeURIComponent(s)
    const base = `https://api.nhtsa.dot.gov`
    const sig  = AbortSignal.timeout(8000)

    const [recallsRes, complaintsRes] = await Promise.allSettled([
      fetch(`${base}/recalls/recallsByVehicle?make=${enc(cleanMake)}&model=${enc(cleanModel)}&modelYear=${yearNum}`,    { signal: sig }),
      fetch(`${base}/complaints/complaintsByVehicle?make=${enc(cleanMake)}&model=${enc(cleanModel)}&modelYear=${yearNum}`, { signal: sig }),
    ])

    let recalls = []
    let complaintCount = 0
    let topComponents = []

    if (recallsRes.status === 'fulfilled' && recallsRes.value.ok) {
      const d = await recallsRes.value.json().catch(() => ({}))
      recalls = (d.results || []).map(r => ({
        id:          r.NHTSAActionNumber || '',
        component:   r.Component         || '',
        summary:    (r.Summary           || '').slice(0, 220),
        consequence:(r.Consequence       || '').slice(0, 160),
      }))
    }

    if (complaintsRes.status === 'fulfilled' && complaintsRes.value.ok) {
      const d = await complaintsRes.value.json().catch(() => ({}))
      complaintCount = d.Count || 0
      const tally = {}
      for (const c of (d.results || [])) {
        const comp = (c.components || '').split(',')[0].trim()
        if (comp) tally[comp] = (tally[comp] || 0) + 1
      }
      topComponents = Object.entries(tally)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 4)
        .map(([name, count]) => ({ name, count }))
    }

    const payload = {
      make: cleanMake, model: cleanModel, year: yearNum,
      recallCount: recalls.length,
      recalls: recalls.slice(0, 5),
      complaintCount,
      topComponents,
      source: 'NHTSA',
      asOf: new Date().toISOString(),
    }

    if (pool) {
      pool.query(
        `INSERT INTO nhtsa_cache (cache_key, data) VALUES ($1, $2)
         ON CONFLICT (cache_key) DO UPDATE SET data = $2, fetched_at = NOW()`,
        [cacheKey, JSON.stringify(payload)]
      ).catch(err => console.warn('[reliability] cache write error:', err.message))
    }

    res.json({ ...payload, cached: false })
  } catch (err) {
    console.error('[reliability] NHTSA fetch error:', err.message)
    res.status(502).json({ error: 'Could not fetch reliability data', detail: err.message })
  }
})

// ── EIA Fuel Price Cache ──────────────────────────────
// Fetches weekly retail regular-unleaded prices by state from the EIA v2 API.
// Cached in-memory for 24 h; falls back to static defaults if no API key or
// the fetch fails.
const EIA_API_KEY = (process.env.EIA_API_KEY || '').trim()
const FUEL_CACHE_TTL = 24 * 60 * 60 * 1000
let fuelPriceCache = { prices: null, fetchedAt: 0 }

const FALLBACK_FUEL_PRICES = {
  AL:3.05,AK:3.95,AZ:3.70,AR:2.95,CA:4.80,CO:3.30,CT:3.55,
  DE:3.20,FL:3.25,GA:3.05,HI:4.90,ID:3.50,IL:3.55,IN:3.25,
  IA:3.10,KS:2.95,KY:3.05,LA:2.90,ME:3.45,MD:3.35,MA:3.60,
  MI:3.40,MN:3.30,MS:2.90,MO:2.95,MT:3.40,NE:3.10,NV:3.90,
  NH:3.35,NJ:3.45,NM:3.10,NY:3.75,NC:3.10,ND:3.05,OH:3.15,
  OK:2.95,OR:3.95,PA:3.55,RI:3.50,SC:3.05,SD:3.15,TN:3.05,
  TX:3.00,UT:3.55,VT:3.50,VA:3.20,WA:4.10,WV:3.25,WI:3.30,
  WY:3.25,DC:3.75,
}

async function fetchEIAFuelPrices() {
  // EIA v2 — weekly retail regular unleaded (product EPM0), all state duoareas
  // Duoarea format: "S" + 2-letter state code (e.g., SCA, STX, SDC)
  const url = new URL('https://api.eia.gov/v2/petroleum/pri/gnd/data/')
  url.searchParams.set('api_key', EIA_API_KEY)
  url.searchParams.set('frequency', 'weekly')
  url.searchParams.append('data[0]', 'value')
  url.searchParams.append('facets[product][0]', 'EPM0')
  url.searchParams.set('sort[0][column]', 'period')
  url.searchParams.set('sort[0][direction]', 'desc')
  url.searchParams.set('length', '100')

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error(`EIA API responded ${res.status}`)
  const json = await res.json()

  const prices = { ...FALLBACK_FUEL_PRICES }
  const seen = new Set()
  for (const row of json.response?.data ?? []) {
    const duoarea = row.duoarea // e.g. "SCA"
    if (!duoarea || duoarea === 'NUS') continue
    if (!duoarea.startsWith('S') || duoarea.length !== 3) continue
    const state = duoarea.slice(1) // "CA"
    if (seen.has(state) || row.value == null) continue
    if (Object.prototype.hasOwnProperty.call(FALLBACK_FUEL_PRICES, state)) {
      prices[state] = Math.round(parseFloat(row.value) * 100) / 100
      seen.add(state)
    }
  }
  console.log(`[fuel-prices] EIA refresh — ${seen.size} states updated`)
  return prices
}

app.get('/api/fuel-prices', async (req, res) => {
  const now = Date.now()

  if (fuelPriceCache.prices && now - fuelPriceCache.fetchedAt < FUEL_CACHE_TTL) {
    return res.json({ prices: fuelPriceCache.prices, source: 'cache', fetchedAt: fuelPriceCache.fetchedAt })
  }

  if (!EIA_API_KEY) {
    return res.json({ prices: FALLBACK_FUEL_PRICES, source: 'fallback' })
  }

  try {
    const prices = await fetchEIAFuelPrices()
    fuelPriceCache = { prices, fetchedAt: now }
    return res.json({ prices, source: 'eia', fetchedAt: now })
  } catch (err) {
    console.error('[fuel-prices] EIA fetch error:', err.message)
  }

  if (fuelPriceCache.prices) {
    return res.json({ prices: fuelPriceCache.prices, source: 'stale-cache', fetchedAt: fuelPriceCache.fetchedAt })
  }
  return res.json({ prices: FALLBACK_FUEL_PRICES, source: 'fallback' })
})

// ── OpenEI Electricity Rate (zip-level) ──────────────
// Queries the OpenEI Utility Rate Database for residential $/kWh by zip code.
// Cached per zip for 30 days — retail residential rates change infrequently.
// Falls back gracefully (returns null) when no key, zip not found, or parse fails.
const OPENEI_API_KEY  = (process.env.OPENEI_API_KEY || '').trim()
const ELEC_CACHE_TTL  = 30 * 24 * 60 * 60 * 1000
const elecRateCache   = new Map() // zip → { rate, fetchedAt }

function extractResidentialKwhRate(items) {
  const rates = []
  for (const item of items ?? []) {
    const sector = (item.sector ?? '').toLowerCase()
    if (!sector.includes('residential')) continue
    const struct = item.energyratestructure
    if (!Array.isArray(struct)) continue
    let sum = 0, count = 0
    for (const period of struct) {
      if (!Array.isArray(period)) continue
      for (const tier of period) {
        const r = (tier.rate ?? 0) + (tier.adj ?? 0)
        if (r > 0.01 && r < 2.0) { sum += r; count++ }
      }
    }
    if (count > 0) rates.push(sum / count)
  }
  if (rates.length === 0) return null
  return Math.round(rates.reduce((a, b) => a + b, 0) / rates.length * 1000) / 1000
}

app.get('/api/electricity-rate', async (req, res) => {
  const zip = (req.query.zip ?? '').trim()
  if (!/^\d{5}$/.test(zip)) return res.status(400).json({ error: 'zip must be a 5-digit US zip code' })

  const now = Date.now()
  const cached = elecRateCache.get(zip)
  if (cached && now - cached.fetchedAt < ELEC_CACHE_TTL) {
    return res.json({ rate: cached.rate, source: 'cache', zip })
  }

  if (!OPENEI_API_KEY) return res.json({ rate: null, source: 'no-key', zip })

  try {
    const url = new URL('https://api.openei.org/utility_rates')
    url.searchParams.set('version', '8')
    url.searchParams.set('format', 'json')
    url.searchParams.set('api_key', OPENEI_API_KEY)
    url.searchParams.set('address', zip)
    url.searchParams.set('sector', 'Residential')
    url.searchParams.set('limit', '10')
    url.searchParams.set('detail', 'full')

    const r = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`OpenEI responded ${r.status}`)
    const json = await r.json()
    const rate = extractResidentialKwhRate(json.items)
    elecRateCache.set(zip, { rate, fetchedAt: now })
    return res.json({ rate, source: 'openei', zip })
  } catch (err) {
    console.error('[electricity-rate] OpenEI fetch error:', err.message)
    if (cached) return res.json({ rate: cached.rate, source: 'stale-cache', zip })
    return res.json({ rate: null, source: 'error', zip })
  }
})

// ── Local Market Value (zip-level used-car pricing) ───
// Returns the median asking price of live dealer listings for a given
// year/make/model near a zip code, so the TCO calculator can anchor its
// depreciation estimate to the user's actual local market instead of the
// national model. Pro-only: requires an active subscriber email (the free
// tier gets the regionally-adjusted model estimate client-side).
//
// Two free-tier providers are supported, tried in order with fallback:
//   1. Marketcheck  (MARKETCHECK_API_KEY) — 500 calls/mo, 5/sec
//   2. Auto.dev     (AUTO_DEV_API_KEY)    — 1,000 calls/mo
// Monthly quotas are tracked in the api_quota Postgres table (atomic claim,
// survives restarts; in-memory fallback without a DB) with defaults held a
// little under the published caps for safety headroom. When a provider is
// over quota or errors, the next provider is tried; when all are exhausted
// the endpoint returns { price: null, source: 'quota-exhausted' } and the
// client falls back to the depreciation model. Cached 24h per
// year|make|model|zip3 — cache hits consume no quota.
const MARKETCHECK_API_KEY = (process.env.MARKETCHECK_API_KEY || '').trim()
const AUTO_DEV_API_KEY    = (process.env.AUTO_DEV_API_KEY || '').trim()
const MARKETCHECK_MONTHLY_LIMIT = parseInt(process.env.MARKETCHECK_MONTHLY_LIMIT || '480', 10)
const AUTO_DEV_MONTHLY_LIMIT    = parseInt(process.env.AUTO_DEV_MONTHLY_LIMIT    || '960', 10)
const MARKET_VALUE_TTL      = 24 * 60 * 60 * 1000 // fresh window — served without a provider call
const MARKET_VALUE_MAX_DAYS = 90                  // stale window — served only when quota/providers fail
const MARKET_VALUE_RADIUS   = 100 // miles
const marketValueCache      = new Map() // L1 hot cache: year|make|model|zip3 → { data, fetchedAt }

// Two-tier cache: in-memory L1 for the running instance, Postgres L2 so
// entries survive restarts/redeploys and stale data stays available for up
// to MARKET_VALUE_MAX_DAYS. Rows past the window are removed by the daily
// retention sweep; getMarketValueCache additionally guards against serving
// anything older.
async function getMarketValueCache(key) {
  const mem = marketValueCache.get(key)
  if (mem) return mem
  if (!pool) return null
  try {
    const r = await pool.query(
      `SELECT data, fetched_at FROM market_value_cache WHERE cache_key = $1`, [key]
    )
    if (r.rows.length === 0) return null
    const entry = { data: r.rows[0].data, fetchedAt: new Date(r.rows[0].fetched_at).getTime() }
    if (Date.now() - entry.fetchedAt > MARKET_VALUE_MAX_DAYS * 86400000) return null
    if (marketValueCache.size > 2000) marketValueCache.clear()
    marketValueCache.set(key, entry) // warm L1 for subsequent hits
    return entry
  } catch (err) {
    console.error('[market-value] cache read error:', err.message)
    return null
  }
}

async function setMarketValueCache(key, data, fetchedAt) {
  if (marketValueCache.size > 2000) marketValueCache.clear()
  marketValueCache.set(key, { data, fetchedAt })
  if (!pool) return
  try {
    await pool.query(
      `INSERT INTO market_value_cache (cache_key, data, fetched_at)
       VALUES ($1, $2, to_timestamp($3 / 1000.0))
       ON CONFLICT (cache_key)
       DO UPDATE SET data = EXCLUDED.data, fetched_at = EXCLUDED.fetched_at`,
      [key, JSON.stringify(data), fetchedAt]
    )
  } catch (err) {
    console.error('[market-value] cache write error:', err.message)
  }
}

// Atomically claim one call against a provider's monthly quota. Returns true
// when the call may proceed. Uses Postgres so counts survive restarts; falls
// back to an in-process counter when no DB is configured.
const memQuota = new Map() // provider|month → calls
async function tryConsumeQuota(provider, limit) {
  if (!Number.isFinite(limit) || limit <= 0) return false
  const month = new Date().toISOString().slice(0, 7) // e.g. 2026-07
  if (pool) {
    try {
      const r = await pool.query(
        `INSERT INTO api_quota (provider, month, calls) VALUES ($1, $2, 1)
         ON CONFLICT (provider, month)
         DO UPDATE SET calls = api_quota.calls + 1 WHERE api_quota.calls < $3
         RETURNING calls`,
        [provider, month, limit]
      )
      return r.rows.length > 0
    } catch (err) {
      console.error('[api-quota] ledger error, using in-memory counter:', err.message)
    }
  }
  const key = `${provider}|${month}`
  const n = memQuota.get(key) ?? 0
  if (n >= limit) return false
  memQuota.set(key, n + 1)
  return true
}

// Marketcheck also enforces 5 requests/second — keep a 1s sliding window and
// stay one call under the cap. Purely in-memory (single Railway instance).
let mcCallTimes = []
function underMarketcheckRateLimit() {
  const now = Date.now()
  mcCallTimes = mcCallTimes.filter(t => now - t < 1000)
  if (mcCallTimes.length >= 4) return false
  mcCallTimes.push(now)
  return true
}

// Active-subscriber check for pro-gated endpoints. Same criteria as
// /api/subscription-status but read-only — no device registration.
async function isActiveSubscriber(email) {
  if (PRO_USERS_SERVER.has(email)) return true
  if (!pool) return false
  const r = await pool.query(
    `SELECT subscription_status, current_period_end FROM subscribers WHERE email = $1`,
    [email]
  )
  if (r.rows.length === 0) return false
  const { subscription_status, current_period_end } = r.rows[0]
  return (subscription_status === 'active' || subscription_status === 'canceling') &&
    (!current_period_end || new Date(current_period_end) > new Date())
}

// Median + quartiles over listing prices, ignoring junk (missing / <$500 / >$500k)
function priceStats(prices) {
  const clean = prices.filter(p => Number.isFinite(p) && p >= 500 && p <= 500000).sort((a, b) => a - b)
  if (clean.length === 0) return null
  const q = f => clean[Math.min(clean.length - 1, Math.floor(f * clean.length))]
  return {
    price: Math.round(q(0.5)),
    low:   Math.round(q(0.25)),
    high:  Math.round(q(0.75)),
    sampleSize: clean.length,
  }
}

async function fetchMarketcheckListings(year, make, model, zip) {
  const url = new URL('https://mc-api.marketcheck.com/v2/search/car/active')
  url.searchParams.set('api_key', MARKETCHECK_API_KEY)
  url.searchParams.set('year', String(year))
  url.searchParams.set('make', make)
  url.searchParams.set('model', model)
  url.searchParams.set('zip', zip)
  url.searchParams.set('radius', String(MARKET_VALUE_RADIUS))
  url.searchParams.set('rows', '50')
  url.searchParams.set('start', '0')
  const r = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`Marketcheck responded ${r.status}`)
  const json = await r.json()
  const prices = (json.listings ?? []).map(l => Number(l.price))
  return { stats: priceStats(prices), provider: 'marketcheck' }
}

async function fetchAutoDevListings(year, make, model, zip) {
  const url = new URL('https://auto.dev/api/listings')
  url.searchParams.set('apikey', AUTO_DEV_API_KEY)
  url.searchParams.set('year_min', String(year))
  url.searchParams.set('year_max', String(year))
  url.searchParams.set('make', make)
  url.searchParams.set('model', model)
  url.searchParams.set('zip', zip)
  url.searchParams.set('radius', String(MARKET_VALUE_RADIUS))
  const r = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`Auto.dev responded ${r.status}`)
  const json = await r.json()
  const prices = (json.records ?? []).map(l =>
    Number.isFinite(l.priceUnformatted) ? l.priceUnformatted : Number(String(l.price ?? '').replace(/[^0-9.]/g, ''))
  )
  return { stats: priceStats(prices), provider: 'autodev' }
}

app.post('/api/market-value', async (req, res) => {
  const body  = req.body ?? {}
  const zip   = String(body.zip ?? '').trim()
  const make  = String(body.make ?? '').trim()
  const model = String(body.model ?? '').trim()
  const year  = parseInt(body.year, 10)
  const email = normalizeEmail(body.email || '')

  if (!/^\d{5}$/.test(zip)) return res.status(400).json({ error: 'zip must be a 5-digit US zip code' })
  if (!Number.isFinite(year) || year < 1981 || year > new Date().getFullYear() + 1) {
    return res.status(400).json({ error: 'invalid year' })
  }
  // Only accept real make/model pairs that exist in the vehicle database
  if (!VEHICLES[make]?.[model]) return res.status(400).json({ error: 'Unknown make/model' })

  const noKey = !MARKETCHECK_API_KEY && !AUTO_DEV_API_KEY
  if (noKey) return res.json({ price: null, source: 'no-key', zip })

  // Pro-only: live listing data spends limited third-party quota, so it is
  // reserved for active subscribers. Same "don't leak account state" shape
  // as /api/subscription-status — invalid email and non-subscriber both get
  // the plain fallback response.
  try {
    if (!isValidEmail(email) || !(await isActiveSubscriber(email))) {
      return res.json({ price: null, source: 'not-subscribed', zip })
    }
  } catch (err) {
    console.error('[market-value] subscriber check error:', err.message)
    return res.json({ price: null, source: 'error', zip })
  }

  // Cache on the 3-digit zip prefix — a ~100mi search radius makes finer
  // granularity pointless, keeps the cache small, and stretches the quota.
  const cacheKey = `${year}|${make}|${model}|${zip.slice(0, 3)}`
  const now = Date.now()
  const cached = await getMarketValueCache(cacheKey)
  const cacheAgeDays = cached ? Math.floor((now - cached.fetchedAt) / 86400000) : null
  if (cached && now - cached.fetchedAt < MARKET_VALUE_TTL) {
    return res.json({ ...cached.data, source: 'cache', ageDays: cacheAgeDays, zip })
  }

  // Provider chain: each is skipped when unconfigured, over monthly quota, or
  // (Marketcheck) over the per-second cap; a provider that errors falls
  // through to the next. Quota is claimed before the call — provider-side
  // accounting counts failed requests too, so ours must as well.
  let result = null
  let exhausted = false
  if (!result && MARKETCHECK_API_KEY) {
    if (underMarketcheckRateLimit() && await tryConsumeQuota('marketcheck', MARKETCHECK_MONTHLY_LIMIT)) {
      try {
        result = await fetchMarketcheckListings(year, make, model, zip)
      } catch (err) {
        console.error('[market-value] Marketcheck fetch error:', err.message)
      }
    } else {
      exhausted = true
    }
  }
  if (!result && AUTO_DEV_API_KEY) {
    if (await tryConsumeQuota('autodev', AUTO_DEV_MONTHLY_LIMIT)) {
      try {
        result = await fetchAutoDevListings(year, make, model, zip)
      } catch (err) {
        console.error('[market-value] Auto.dev fetch error:', err.message)
      }
    } else {
      exhausted = true
    }
  }

  if (!result) {
    // Quota spent or providers down — serve the most recent data we have
    // (up to MARKET_VALUE_MAX_DAYS old, age-stamped) before giving up.
    if (cached) return res.json({ ...cached.data, source: 'stale-cache', ageDays: cacheAgeDays, zip })
    return res.json({ price: null, source: exhausted ? 'quota-exhausted' : 'error', zip })
  }

  const data = result.stats
    ? { ...result.stats, radiusMiles: MARKET_VALUE_RADIUS }
    : { price: null, sampleSize: 0, radiusMiles: MARKET_VALUE_RADIUS }
  await setMarketValueCache(cacheKey, data, now)
  return res.json({ ...data, source: result.provider, ageDays: 0, zip })
})

// ── AI search / agent discoverability ─────────────────
// Public calculator API, OpenAPI spec, robots.txt, sitemap.xml, llms.txt.
registerAiSearchRoutes(app)

// ── Serve Vite build ──────────────────────────────────
app.use(express.static(join(__dirname, 'dist'), {
  // '/' must fall through to the SPA handler below so it gets per-route SEO.
  index: false,
  // Long-lived cache for hashed assets (JS chunks, CSS). index.html uses
  // no-cache so browsers always revalidate and pick up new deployments.
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache')
    } else if (/\.(js|css|woff2?|svg|png|jpg|webp|avif)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    }
  },
}))
// Every other path serves the SPA shell with that route's title, description,
// structured data and a pre-rendered summary injected (see ai-search.js).
app.get('*', createSpaHandler(join(__dirname, 'dist')))

// ── Daily data-retention sweep ────────────────────────
// initTables() handles the startup sweep; this catches long-running Railway
// instances that haven't restarted in days or weeks.
async function runRetentionSweep() {
  if (!pool) return
  try {
    await pool.query(`DELETE FROM user_data_collection WHERE created_at < NOW() - INTERVAL '365 days'`)
    await pool.query(`DELETE FROM usage_events WHERE created_at < NOW() - INTERVAL '365 days'`)
    await pool.query(`DELETE FROM bonus_credits WHERE updated_at < NOW() - INTERVAL '365 days'`)
    await pool.query(`DELETE FROM vehicle_searches WHERE created_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'`)
    await pool.query(`DELETE FROM calculation_snapshots WHERE updated_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'`)
    await pool.query(`DELETE FROM money_values_results WHERE updated_at < NOW() - INTERVAL '${MARKET_RETENTION_DAYS} days'`)
    await pool.query(`DELETE FROM subscriber_devices WHERE last_seen < NOW() - INTERVAL '${DEVICE_EXPIRY_DAYS} days'`)
    await pool.query(`DELETE FROM market_value_cache WHERE fetched_at < NOW() - INTERVAL '${MARKET_VALUE_MAX_DAYS} days'`)
    await pool.query(`DELETE FROM nhtsa_cache WHERE fetched_at < NOW() - INTERVAL '30 days'`)
  } catch (err) {
    console.error('[retention] daily sweep error:', err.message)
  }
}

// ── Start ─────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', async () => {
  console.log(`Cash Pedal server running on port ${PORT}`)
  if (pool) {
    try {
      await initTables()
      console.log('Database tables ready')
      refreshPageVersions(pool) // sitemap lastmod + IndexNow; fire-and-forget, logs its own outcome
    } catch (err) {
      console.error('Database init error:', err.message)
    }
  } else {
    console.log('No DATABASE_URL configured — running without DB')
  }
  if (!stripe) console.log('No STRIPE_SECRET_KEY configured — payments disabled')
  if (!RESEND_API_KEY) console.log('No RESEND_API_KEY configured — thank-you emails disabled')
  if (!HUBSPOT_TOKEN) console.log('No HUBSPOT_ACCESS_TOKEN configured — CRM sync disabled')
  if (!process.env.IP_HMAC_SECRET) console.warn('[privacy] IP_HMAC_SECRET not set — device tracking disabled; set this env var on Railway')
})

setInterval(runRetentionSweep, 24 * 60 * 60 * 1000)
