import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import TrustLine from '../components/TrustLine'
import { ROUTE_META } from '../data/seo'
import { METHODOLOGY_SECTIONS } from '../data/methodology'

// /methodology — data sources, formulas, verification, editorial policy,
// corrections and authorship. Content in src/data/methodology.js (also
// pre-rendered by ai-search.js).
export default function Methodology() {
  const meta = ROUTE_META['/methodology']
  useEffect(() => {
    document.title = meta.title
    // Honor #author / #sources links once the page has rendered.
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [meta])

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <Navbar />
      <main className="flex-1 pt-20 pb-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10">
          <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">
            <span className="w-4 h-px bg-[var(--accent)]" />Methodology
          </div>
          <h1 className="font-display font-extrabold text-white text-3xl sm:text-4xl leading-tight mt-1 mb-3">{meta.h1}</h1>
          <TrustLine />
          <nav className="card mb-6" aria-label="On this page">
            <ul className="grid sm:grid-cols-2 gap-1 text-sm">
              {METHODOLOGY_SECTIONS.map(s => (
                <li key={s.id}><a href={`#${s.id}`} className="text-[var(--accent)] hover:underline">{s.heading}</a></li>
              ))}
            </ul>
          </nav>
          {METHODOLOGY_SECTIONS.map(s => (
            <section key={s.id} id={s.id} className="card mb-6 scroll-mt-24">
              <h2 className="font-display font-bold text-white text-xl mb-3">{s.heading}</h2>
              {s.paragraphs?.map(p => <p key={p} className="text-[var(--text-muted)] leading-relaxed mb-3">{p}</p>)}
              {s.list && (
                <ul className="list-disc pl-5 text-[var(--text-muted)] space-y-2 mb-3">
                  {s.list.map(item => <li key={item} className="leading-relaxed">{item}</li>)}
                </ul>
              )}
              {s.links?.map(l => (
                l.href.startsWith('/')
                  ? <Link key={l.href} to={l.href} className="text-sm text-[var(--accent)] underline mr-4">{l.label}</Link>
                  : <a key={l.href} href={l.href} className="text-sm text-[var(--accent)] underline mr-4">{l.label}</a>
              ))}
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
