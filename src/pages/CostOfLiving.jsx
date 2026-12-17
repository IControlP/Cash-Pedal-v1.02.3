import { useLocation } from 'react-router-dom'
import AnswerPage from '../components/AnswerPage'
import { costOfLivingPage } from '../data/costOfLiving'

// /cost-of-living, /cost-of-living/:state and /cost-of-living/:state/:city —
// all content comes from src/data/costOfLiving.js (shared with the server
// pre-render in ai-search.js).
export default function CostOfLiving() {
  const { pathname } = useLocation()
  return <AnswerPage page={costOfLivingPage(pathname)} usageKey="visit_cost_of_living" />
}
