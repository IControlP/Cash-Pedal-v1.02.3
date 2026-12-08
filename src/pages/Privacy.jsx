import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

const LAST_UPDATED = 'December 2026'
const CONTACT_EMAIL = 'support@cashpedal.io'

function Section({ title, children }) {
  return (
    <div className="mb-8">
      <h2 className="font-display font-bold text-white text-xl mb-3">{title}</h2>
      <div className="card text-sm text-[var(--text-muted)] leading-relaxed space-y-3">
        {children}
      </div>
    </div>
  )
}

function Table({ rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-left border-collapse">
        <thead>
          <tr className="border-b border-[var(--border)]">
            {rows[0].map((h, i) => (
              <th key={i} className="py-2 pr-4 font-semibold text-white whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, ri) => (
            <tr key={ri} className="border-b border-[var(--border)]/40">
              {row.map((cell, ci) => (
                <td key={ci} className="py-2 pr-4 align-top">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Privacy() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 pt-20 pb-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10">

          <div className="anim-0 mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">
            <span className="w-4 h-px bg-[var(--accent)]" />
            Privacy Policy
          </div>
          <h1 className="anim-1 font-display font-extrabold text-white text-3xl sm:text-4xl leading-tight mt-1 mb-2">
            Your Data &amp; Privacy
          </h1>
          <p className="text-[var(--text-muted)] text-sm mb-8 anim-1">
            Last updated: {LAST_UPDATED} &nbsp;·&nbsp; Version 1.2
          </p>

          <Section title="1. Who we are">
            <p>
              Cash Pedal (cashpedal.io) is operated by a sole proprietor doing business under the
              trade name "CashPedal." We are the data controller for personal data collected through
              this website.
            </p>
            <p>
              <strong className="text-white">Contact:</strong>{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-[var(--accent)] underline">{CONTACT_EMAIL}</a>
            </p>
          </Section>

          <Section title="2. What data we collect and why">
            <p>
              We collect the minimum data needed to operate the service. Here is every category,
              with the purpose and legal basis for each.
            </p>
            <Table rows={[
              ['Category', 'What it includes', 'Purpose', 'Legal basis', 'Kept for'],
              [
                'Consent records',
                'Session ID, anonymized IP (last octet masked), browser user-agent, terms version, timestamp',
                'Proof of legal agreement (captured when you provide an email, subscribe, or check out) — required to defend against liability claims',
                'Legal obligation (GDPR Art. 6(1)(c))',
                'Indefinitely — exempt from erasure under Art. 17(3)(b)',
              ],
              [
                'Subscriber data',
                'Email address, Stripe customer ID, subscription status, access expiry',
                'Delivering and managing the paid subscription',
                'Contract performance (Art. 6(1)(b))',
                'Duration of subscription + 7 years for financial records',
              ],
              [
                'Device records',
                'HMAC-pseudonymized IP (irreversible hash — original IP never stored), email, timestamps',
                'Enforcing the 2-device access limit per subscription',
                'Legitimate interests (Art. 6(1)(f)) — preventing credential sharing',
                '30 days of inactivity, then auto-deleted',
              ],
              [
                'User-submitted profile',
                'First name, last name, email address, calculator usage count',
                'Optional: sending vehicle-buying tips by email (only if you opted in), and granting free Pro calculations claimed through the email offer',
                'Consent (Art. 6(1)(a))',
                '365 days, then auto-deleted',
              ],
              [
                'Free Pro calculation balance',
                'Email address, name, credits granted and used, session ID, HMAC-pseudonymized IP',
                'Enforcing the one-time grant of free Pro calculations per email',
                'Legitimate interests (Art. 6(1)(f)) — preventing abuse of the free offer',
                '365 days after last update, or on erasure request',
              ],
              [
                'Usage events',
                'Random session ID, tool/feature used, anonymized IP (last octet masked), browser user-agent; email only if you have identified yourself',
                'Understanding which tools are used and how often, including by anonymous visitors',
                'Legitimate interests (Art. 6(1)(f)) — product analytics',
                '365 days, then auto-deleted',
              ],
              [
                'Vehicle searches',
                'Random session ID, vehicle make, model and year you selected, and your state (if entered)',
                'Ranking the most-searched vehicles nationally and by state, published only in aggregate on our Market Data page and in aggregate market reports',
                'Legitimate interests (Art. 6(1)(f)) — product analytics and aggregate market research',
                '365 days, then auto-deleted',
              ],
              [
                'Calculation snapshots',
                'Random session ID, vehicle make, model and year, and the values you entered: asking price, mileage, loan term, APR, down payment and dealer vs. private sale; your state and the first 3 digits of your ZIP code',
                'Aggregate research on real-world car prices and financing terms',
                'Legitimate interests (Art. 6(1)(f)) — product analytics and aggregate market research',
                '365 days after last update, then auto-deleted',
              ],
              [
                'Money Values Assessment results',
                'Random session ID, your answers and the personality type, spending-value scores and tags they produce; if you take the optional deep dive, those answers too and what they produce (money-belief scores, spending style, overspending trigger, and your housing, commute, car and grocery preferences); optionally your state, the kind of area you live in (city, metro area or rural), age range, household type, number of children and a household income band (never your exact income or debt)',
                'Saving your results so you can return to or share them, and aggregate research on spending values (only groups of 5+ people are ever reported)',
                'Legitimate interests (Art. 6(1)(f)) — providing the feature and product analytics',
                '365 days after your last update, or immediately via "Delete my saved results"',
              ],
            ]} />
            <p className="text-xs italic">
              Calculator math runs in your browser, but some calculator inputs are sent to our servers.
              The vehicle you pick and your state are recorded for market rankings, and the numbers you enter
              in the cost-of-ownership calculators (asking price, mileage, loan term, APR, down payment) are
              recorded with your state and the first three digits of your ZIP code (see the two analytics
              rows above). These records carry only your random session ID, never your name, email or IP
              address. Your full ZIP code is also sent to look up local electricity rates (via OpenEI) and,
              for Pro members, local market prices (via Marketcheck or Auto.dev). Those lookups are cached
              by ZIP code only and are not linked to you, and your full ZIP code is never stored with your
              calculator inputs.
            </p>
          </Section>

          <Section title="3. Cookies, tracking technologies & browser storage">
            <p>
              <strong className="text-white">Strictly necessary storage (always active).</strong> We use your
              browser's <code className="text-white bg-white/10 px-1 rounded">localStorage</code> for functional
              purposes that are essential to the service. This does not require consent:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-white">Session ID</strong> — a random UUID generated in your browser, used to link anonymous activity (market rankings, consent records, and abuse prevention) to a session</li>
              <li><strong className="text-white">Subscriber email &amp; expiry</strong> — so you stay logged in without a password</li>
              <li><strong className="text-white">Calculator state</strong> — your last vehicle inputs, saved locally for convenience</li>
              <li><strong className="text-white">Assessment results</strong> — your Money Values answers and profile, saved locally so you can come back to them. The city and ZIP you type for listing searches stay only in your browser and in the links you choose to open</li>
              <li><strong className="text-white">Usage counters</strong> — to enforce free-tier limits locally</li>
              <li><strong className="text-white">Cookie-consent choice</strong> — remembers which optional cookies you allowed</li>
            </ul>
            <p>
              <strong className="text-white">Optional analytics &amp; advertising cookies (consent required).</strong>{' '}
              With your consent, we load the third-party services below. <strong className="text-white">None of
              them load until you accept them</strong> in our cookie banner — if you reject or ignore the banner,
              none of these run and no data is sent to these providers.
            </p>
            <Table rows={[
              ['Service', 'Category', 'Purpose', 'Set / read by'],
              [
                'Google Analytics 4',
                'Analytics',
                'Aggregate, anonymized traffic and usage statistics',
                'google.com (cookies + local identifiers)',
              ],
              [
                'Microsoft Clarity',
                'Analytics',
                'Anonymized session insights and heatmaps to improve usability',
                'clarity.ms (cookies + local identifiers)',
              ],
              [
                'Meta (Facebook) Pixel',
                'Advertising',
                'Measures ad performance; may share activity with Meta for cross-context behavioral advertising',
                'facebook.com / connect.facebook.net (cookies)',
              ],
            ]} />
            <p>
              <strong className="text-white">Managing your choice.</strong> You can change or withdraw your consent
              at any time using the <em>"Cookie Preferences"</em> link in the site footer. Withdrawing consent
              stops these services from loading on your next page view. You can also clear all stored data via your
              browser's site-data settings.
            </p>
            <p>
              <strong className="text-white">Proof of consent.</strong> When you make a choice in the cookie banner
              we keep a pseudonymous record of it — your browser's random session ID, the categories you allowed,
              a timestamp, and your IP address with the last octet masked. This lets us demonstrate your choice as
              required by GDPR Art. 7(1). It contains no name or email address.
            </p>
          </Section>

          <Section title="4. Third-party data processors">
            <p>
              We share data with the following processors only as needed to provide the service:
            </p>
            <Table rows={[
              ['Processor', 'Purpose', 'Data shared', 'Their privacy policy'],
              [
                'Stripe',
                'Payment processing and subscription management',
                'Email address, payment card (handled entirely by Stripe — we never see your card number)',
                'stripe.com/privacy',
              ],
              [
                'Railway',
                'Cloud hosting (server + database)',
                'All data stored in our PostgreSQL database is hosted on Railway infrastructure',
                'railway.app/legal/privacy',
              ],
              [
                'Resend',
                'Sending transactional & welcome emails',
                'Email address and first name (to address and personalize the message)',
                'resend.com/legal/privacy-policy',
              ],
              [
                'HubSpot',
                'CRM — managing leads and customers',
                'Name, email address, and purchase status',
                'legal.hubspot.com/privacy-policy',
              ],
              [
                'OpenEI (NREL Utility Rate Database); Marketcheck and Auto.dev',
                'Local electricity rates for EV running costs; local vehicle market prices (Pro members only)',
                'ZIP code (and, for market prices, vehicle year, make and model). Requests are sent from our servers, so these providers never receive your IP address or any identifier',
                'openei.org · marketcheck.com · auto.dev',
              ],
              [
                'Google (Analytics 4)',
                'Website analytics — only if you consent to analytics cookies',
                'Anonymized usage events, device/browser type, IP-based approximate location',
                'policies.google.com/privacy',
              ],
              [
                'Microsoft (Clarity)',
                'Session analytics / heatmaps — only if you consent to analytics cookies',
                'Anonymized interaction data (clicks, scrolls, page views)',
                'privacy.microsoft.com',
              ],
              [
                'Meta Platforms (Pixel)',
                'Advertising measurement — only if you consent to advertising cookies',
                'Page views and conversion events tied to a Meta advertising identifier',
                'facebook.com/privacy/policy',
              ],
            ]} />
            <p>
              The analytics and advertising services above run <strong className="text-white">only after you
              consent</strong> to the relevant cookie category, and you can withdraw consent at any time via
              the <em>"Cookie Preferences"</em> link in the footer.
            </p>
            <p>
              We do not sell your personal data for money. However, the Meta Pixel's use of advertising
              identifiers may qualify as "sharing" (for cross-context behavioral advertising) or a "sale"
              under California law. You can opt out of this at any time using the
              <strong className="text-white"> "Do Not Sell or Share My Personal Information"</strong> or
              <strong className="text-white"> "Cookie Preferences"</strong> links in the footer, or by rejecting
              advertising cookies in the banner. We honor Global Privacy Control (GPC) signals where required.
            </p>
          </Section>

          <Section title="5. Data transfers">
            <p>
              Our servers and database are hosted in the United States (Railway infrastructure). If
              you access Cash Pedal from outside the US, your data is transferred to and processed
              in the US. By using the service you acknowledge this transfer.
            </p>
            <p>
              Stripe maintains Standard Contractual Clauses for EU/UK data transfers. Railway's
              infrastructure is subject to US law. For EU residents: by accepting our Terms you
              consent to this transfer under Article 49(1)(b) GDPR (necessary for the performance
              of a contract).
            </p>
          </Section>

          <Section title="6. Your rights">
            <p>
              Depending on your location you have the following rights over your personal data.
              To exercise any of these, email{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-[var(--accent)] underline">{CONTACT_EMAIL}</a>{' '}
              or use the tools below.
            </p>
            <Table rows={[
              ['Right', 'What it means', 'How to exercise it'],
              [
                'Access (Art. 15)',
                'Request a copy of the personal data we hold about you',
                `Email ${CONTACT_EMAIL} with subject "Data Access Request"`,
              ],
              [
                'Erasure (Art. 17)',
                'Request deletion of your personal data (where no legal obligation requires retention)',
                'Use the erasure form below, or email us',
              ],
              [
                'Rectification (Art. 16)',
                'Correct inaccurate data we hold',
                `Email ${CONTACT_EMAIL}`,
              ],
              [
                'Portability (Art. 20)',
                'Receive your data in a machine-readable format',
                `Email ${CONTACT_EMAIL}`,
              ],
              [
                'Objection (Art. 21)',
                'Object to processing based on legitimate interests (device tracking)',
                `Email ${CONTACT_EMAIL} — we will stop and delete the records`,
              ],
              [
                'Withdraw consent (Art. 7)',
                'Withdraw marketing consent at any time; withdrawal does not affect past processing',
                'Use the erasure form below or email us',
              ],
              [
                'Complaint',
                'Lodge a complaint with your national data protection authority',
                'EU residents: your national DPA. UK residents: ico.org.uk. California residents: state AG or CPPA.',
              ],
            ]} />
            <p className="text-xs italic">
              Note: Consent records (your agreement to our Terms) are exempt from the right to erasure
              under GDPR Art. 17(3)(b) because they are required as legal evidence of agreement.
              Stripe payment records are retained for financial dispute resolution and must be
              addressed directly to Stripe if you wish them deleted.
            </p>
          </Section>

          <Section title="7. Erase your data">
            <p>
              To delete your user profile data (name, email, and calculator history) from our
              database, send an erasure request. We process requests within 30 days.
            </p>
            <p>
              <strong className="text-white">Important:</strong> If you have an active subscription,
              cancel it first — we cannot erase data while access is still being delivered.
            </p>
            <div className="mt-3 p-4 rounded-xl border border-[var(--border)]"
              style={{ background: 'var(--surface)' }}>
              <p className="font-semibold text-white text-sm mb-1">Request erasure by email</p>
              <p className="mb-3">
                Send an email to{' '}
                <a href={`mailto:${CONTACT_EMAIL}?subject=Data Erasure Request&body=Please erase all personal data associated with this email address.`}
                  className="text-[var(--accent)] underline font-semibold">
                  {CONTACT_EMAIL}
                </a>{' '}
                with subject <em>"Data Erasure Request"</em> from the email address you used on
                Cash Pedal. We will confirm deletion within 30 days.
              </p>
              <p className="text-xs italic">
                We may ask you to verify ownership of the email address before processing the request.
              </p>
            </div>
          </Section>

          <Section title="8. Data security">
            <p>
              We use the following technical safeguards:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>All traffic encrypted in transit via TLS</li>
              <li>Database connections require TLS with certificate verification</li>
              <li>IP addresses in device records stored as irreversible HMAC-SHA256 hashes — the original IP is never written to disk</li>
              <li>IP addresses in consent records have the last octet masked before storage</li>
              <li>Email addresses in logs are always redacted (only first character and domain shown)</li>
              <li>Stripe handles all payment card data — we never receive or store card numbers</li>
            </ul>
          </Section>

          <Section title="9. Children's data">
            <p>
              Cash Pedal is intended for users aged 18 and over. We do not knowingly collect
              personal data from anyone under 18. If you believe a minor has provided us with
              personal data, please contact us and we will delete it promptly.
            </p>
          </Section>

          <Section title="10. Changes to this policy">
            <p>
              We may update this Privacy Policy when our practices change. We will update the
              "Last updated" date at the top, and material changes affecting your rights will be
              reflected here and in our Terms of Service. Your continued use after the updated
              policy is posted constitutes acceptance.
            </p>
          </Section>

          <Section title="11. Contact">
            <p>
              For any privacy-related questions, data subject requests, or complaints:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-[var(--accent)] underline font-semibold">
                {CONTACT_EMAIL}
              </a>
            </p>
            <p>
              We are a small operation and read every email. Response time is typically within 5
              business days; legal deadline for data requests is 30 days.
            </p>
          </Section>

          <div className="mt-4 mb-10 flex flex-wrap gap-4 text-sm">
            <Link to="/about" className="text-[var(--accent)] hover:underline">← About &amp; FAQ</Link>
            <Link to="/subscribe" className="text-[var(--accent)] hover:underline">Manage subscription →</Link>
          </div>

        </div>
      </main>
      <Footer />
    </div>
  )
}
