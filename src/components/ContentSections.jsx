import { Link } from 'react-router-dom'

// Shared building blocks for the data-driven answer pages (/guides and
// /cost-of-living): both describe a page as { heading, paragraphs, table,
// links, note } sections, rendered here and pre-rendered by ai-search.js.

export function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            {head.map(h => (
              <th key={h} className="text-left text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide px-2 py-2 border-b border-[var(--border)] whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-[var(--border)] last:border-0">
              {r.map((c, j) => (
                <td key={j} className={`px-2 py-2 ${j === 0 ? 'text-white' : 'text-[var(--text-muted)] whitespace-nowrap'}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function LinkList({ links }) {
  if (!links?.length) return null
  return (
    <ul className="grid sm:grid-cols-2 gap-2 mt-3">
      {links.map(l => (
        <li key={l.href}>
          <Link to={l.href} className="block text-sm text-white hover:text-[var(--accent)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] rounded-lg px-3 py-2 transition-colors">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

// One { heading, paragraphs?, table?, links?, note? } section as a card.
export function Section({ section: s }) {
  return (
    <section className="card mb-6">
      <h2 className="font-display font-bold text-white text-xl mb-3">{s.heading}</h2>
      {s.paragraphs?.map(p => <p key={p} className="text-[var(--text-muted)] leading-relaxed mb-3">{p}</p>)}
      {s.table && <Table {...s.table} />}
      <LinkList links={s.links} />
      {s.note && <p className="text-xs text-[var(--text-muted)] mt-3">{s.note}</p>}
    </section>
  )
}

export function Faq({ items }) {
  if (!items?.length) return null
  return (
    <section className="card mb-6">
      <h2 className="font-display font-bold text-white text-xl mb-3">Frequently asked questions</h2>
      {items.map(([q, a]) => (
        <div key={q} className="mb-4 last:mb-0">
          <h3 className="text-white font-semibold mb-1">{q}</h3>
          <p className="text-[var(--text-muted)] leading-relaxed">{a}</p>
        </div>
      ))}
    </section>
  )
}
