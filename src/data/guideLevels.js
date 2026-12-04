// Salary / price levels that get a programmatic guide page (/guides/...).
// Kept in their own dependency-free module so pages can link to the right
// guide without pulling in guides.js (which imports the 520 KB vehicle database).
export const SALARY_LEVELS = [
  30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000,
  80000, 85000, 90000, 100000, 110000, 120000, 130000, 150000, 175000, 200000, 250000,
]
export const salaryGuidePath = s => `/guides/how-much-car-can-i-afford-${s}-salary`

// The guide level closest to a salary (null for no salary).
export function nearestSalaryLevel(salary) {
  const n = Number(salary) || 0
  if (n <= 0) return null
  return SALARY_LEVELS.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best))
}
