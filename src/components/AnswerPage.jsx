import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import NotFound from '../pages/NotFound'
import { Section, Faq } from './ContentSections'
import { trackUsage } from '../utils/usage'
import TrustLine from './TrustLine'

const DEFAULT_CLOSING_TEXT = 'The free lifestyle calculator uses your exact income, household, debt and priorities to show the home, neighborhood, dining, travel and car your budget supports — and lets you compare moving to another city.'

// Layout shared by the data-driven answer pages (/cost-of-living, /income):
// breadcrumbs, a "short answer" card, sections, FAQ and a calculator CTA.
// `page` is a page object from src/data/costOfLiving.js or incomePages.js —
// the same objects the server pre-renders in ai-search.js.
export default function AnswerPage({
  page, usageKey,
  ctaLabel = 'Personalize it for your income & household →',
  closingTitle = 'Your situation is unique',
  closingText = DEFAULT_CLOSING_TEXT,
}) {
  useEffect(() => {
    if (!page) return
    document.title = page.title
    if (usageKey) trackUsage(usageKey)
  }, [page, usageKey])

  if (!page) return <NotFound />
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 pt-20 pb-16">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-10">
          <nav className="text-xs text-[var(--text-muted)] mb-4" aria-label="Breadcrumb">
            {page.breadcrumbs.map(([label, href], i) => (
              <span key={href}>
                {i > 0 && <span className="mx-1.5">/</span>}
                {i < page.breadcrumbs.length - 1
                  ? <Link to={href} className="hover:text-[var(--accent)]">{label}</Link>
                  : <span>{label}</span>}
              </span>
            ))}
          </nav>
          <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl leading-tight mb-5">{page.h1}</h1>
          <TrustLine />

          <div className="card mb-6" style={{ borderColor: 'rgba(255,184,0,0.35)' }}>
            <div className="text-xs font-semibold text-[var(--accent)] uppercase tracking-wider mb-2">Short answer</div>
            <p className="text-white leading-relaxed">{page.answer}</p>
            <Link to={page.calculatorUrl} className="btn-primary inline-block mt-4 text-sm text-center" style={{ whiteSpace: 'normal' }}>
              {ctaLabel}
            </Link>
          </div>

          {page.sections.map(s => <Section key={s.heading} section={s} />)}
          <Faq items={page.faq} />

          <section className="card mb-6 text-center">
            <h2 className="font-display font-bold text-white text-xl mb-2">{closingTitle}</h2>
            <p className="text-[var(--text-muted)] leading-relaxed mb-4">{closingText}</p>
            <Link to={page.calculatorUrl} className="btn-primary text-sm">Open the lifestyle calculator</Link>
          </section>

          <p className="text-xs text-[var(--text-muted)]">{page.sources}</p>
        </article>
      </main>
      <Footer />
    </div>
  )
}
