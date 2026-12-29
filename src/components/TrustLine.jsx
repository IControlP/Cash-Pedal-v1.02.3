import { Link } from 'react-router-dom'
import { AUTHOR, CONTENT_UPDATED, formatUpdated } from '../data/methodology'

// "Updated … · By … · How we calculate" — the freshness and authorship line
// shown on the content pages (search engines weigh both for money topics).
export default function TrustLine({ updated = CONTENT_UPDATED, label = 'Updated', className = 'mb-6' }) {
  return (
    <p className={`text-xs text-[var(--text-muted)] ${className}`}>
      {label} {formatUpdated(updated)} · Built by <Link to={AUTHOR.url} className="hover:text-[var(--accent)] underline underline-offset-2">{AUTHOR.name}</Link>, {AUTHOR.role.split(',')[0]} · <Link to="/methodology" className="hover:text-[var(--accent)] underline underline-offset-2">How we calculate</Link>
    </p>
  )
}
