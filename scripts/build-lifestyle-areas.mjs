// Builds src/data/lifestyleAreas.json: Regional Price Parities for the
// metropolitan and nonmetropolitan portions of each state, so the lifestyle
// engine can price "elsewhere in a metro area" and "small town / rural"
// locations instead of only the statewide average or a listed city.
// Run scripts/fetch-lifestyle-sources.sh first (it downloads PARPP).
//
//   node scripts/build-lifestyle-areas.mjs [cache-dir]     (default .cache/lifestyle)
//
// Source: BEA Regional Price Parities by portion (PARPP), apps.bea.gov/regional/zip/PARPP.zip
//   line 1 all items · 2 goods · 3 services: housing · 4 services: utilities · 5 services: other

import fs from 'node:fs'
import path from 'node:path'

const DIR = process.argv[2] || '.cache/lifestyle'
const OUT = 'src/data/lifestyleAreas.json'
const YEAR = '2024'
const LINES = { 1: 'all', 2: 'goods', 3: 'housing', 4: 'utilities', 5: 'other' }

const STATES = JSON.parse(fs.readFileSync('src/data/lifestyleData.json', 'utf8')).states
// Map full state name → code using the BEA FIPS prefix order isn't available
// here, so match on the names used by the Census/BEA files.
const NAMES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL',
  Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT',
  Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA',
  'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT',
  Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
}

const file = path.join(DIR, 'bea', 'PARPP_PORT_2008_2024.csv')
const rows = fs.readFileSync(file, 'latin1').split(/\r?\n/)
const header = rows[0].split(',')
const col = header.indexOf(YEAR)
if (col < 0) throw new Error(`PARPP has no ${YEAR} column`)

// CSV with quoted fields; no embedded commas in the fields we read.
const split = line => line.match(/("[^"]*"|[^,]*)(,|$)/g).map(s => s.replace(/,$/, '').trim().replace(/^"|"$/g, '').trim())

const out = {}
for (const line of rows.slice(1)) {
  if (!/^\s*"\d{5}"/.test(line)) continue
  const f = split(line)
  const m = f[1].match(/^(.+?) \((Metropolitan|Nonmetropolitan) Portion\)$/)
  if (!m) continue
  const st = NAMES[m[1]]
  const key = LINES[f[4]]
  const val = Number(f[col])
  if (!st || !key || !Number.isFinite(val)) continue
  const portion = m[2] === 'Metropolitan' ? 'metro' : 'nonmetro'
  ;((out[st] ??= {})[portion] ??= {})[key] = Math.round(val * 10) / 10
}

// Keep only complete portions; a state with no nonmetro area (DC, NJ, RI) simply lacks it.
for (const st of Object.keys(out)) {
  for (const p of Object.keys(out[st])) {
    if (Object.values(LINES).some(k => !(out[st][p][k] > 0))) delete out[st][p]
  }
}
const missing = Object.keys(STATES).filter(st => !out[st]?.metro)
if (missing.length) console.warn('no metro portion for', missing.join(' '))

fs.writeFileSync(OUT, JSON.stringify({
  _meta: {
    source: `BEA Regional Price Parities by portion (PARPP) ${YEAR}, apps.bea.gov/regional/zip/PARPP.zip`,
    fields: 'RPP index (US = 100) for each state\'s metropolitan and nonmetropolitan portion: all, goods, housing, utilities, other',
  },
  states: out,
}, null, 0) + '\n')
console.log(`areas: ${Object.keys(out).length} states, nonmetro for ${Object.values(out).filter(s => s.nonmetro).length}`)
