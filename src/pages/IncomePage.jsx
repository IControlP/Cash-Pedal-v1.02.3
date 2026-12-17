import { useLocation } from 'react-router-dom'
import AnswerPage from '../components/AnswerPage'
import { incomePageFor } from '../data/incomePages'

// /income and /income/:amount-a-year — content from src/data/incomePages.js
// (shared with the server pre-render in ai-search.js).
export default function IncomePage() {
  const { pathname } = useLocation()
  return (
    <AnswerPage
      page={incomePageFor(pathname)}
      usageKey="visit_income"
      ctaLabel="See the life this salary builds →"
      closingTitle="Make it yours"
      closingText="Taxes, rent and prices depend on where you live and who you live with. The free lifestyle calculator turns your exact income, state, city and household into a full budget: the home, neighborhood, dining, travel and car it supports."
    />
  )
}
