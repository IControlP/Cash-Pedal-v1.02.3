// ─── HOW TO ADD A BLOG POST ────────────────────────────────────────────────
//
//  1. Copy the example object below and paste it at the TOP of the `posts`
//     array (newest post first).
//
//  2. Fill in every field:
//       slug    – URL-safe string, e.g. "how-to-negotiate-car-price"
//                 Must be unique. Use only letters, numbers, and hyphens.
//       title   – Full post title shown on the card and post page.
//       date    – ISO date string "YYYY-MM-DD".
//       excerpt – One or two sentences shown on the blog index card.
//       faq     – (optional) [[question, answer], …] shown under the post and
//                 published as FAQPage structured data for search and AI answers.
//       description – (optional) Search-result snippet, 25–160 characters.
//                 Falls back to the excerpt; set it when the excerpt is longer
//                 than 160 characters (Bing flags longer descriptions).
//       tags    – Array of short label strings (optional, can be []).
//       content – HTML string. Write your post between the backticks.
//                 Supported tags: <h2>, <h3>, <p>, <ul>/<ol>/<li>,
//                 <strong>, <em>, <a href="...">, <blockquote>, <hr>.
//                 Tip: Wrap sections in <h2> headings for readability.
//
//  3. Save the file and deploy (push to the connected Railway branch).
//     The post will appear immediately — no server restart needed.
//
// ─────────────────────────────────────────────────────────────────────────────

export const posts = [
  {
    slug: "how-much-rent-can-i-afford",
    title: "How Much Rent Can I Afford? The 30% Rule by Salary",
    subtitle: "Three rules of thumb, and what they mean in 381 cities",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "6 min read",
    description: "How much rent you can afford on every salary from $40k to $150k under the 30% rule, the landlord 40x rule and a take-home budget, plus where it fits.",
    excerpt: "The 30% rule, the landlord's 40x rule and a take-home-pay budget give three different answers. Here is what each means on salaries from $40,000 to $150,000, and in how many US cities a one-bedroom fits.",
    tags: ["Housing","Rent","Budgeting"],
    faq: [["How much rent can I afford on $60,000 a year?","About $1,500 a month under the 30% rule, or $1,050 if you keep rent to 25% of take-home pay."],["What is the 40x rent rule?","Landlords often require gross annual income of at least 40 times the monthly rent, so a $1,500 apartment needs $60,000 a year. It works out to roughly 30% of gross income."],["Does the 30% rule include utilities?","In US housing policy, yes: the 30% covers rent plus utilities. If your rent excludes utilities, budget for them inside the 30%."]],
    content: `
<p>Rent is the biggest bill most people have, and the rules of thumb for it disagree. Here are the three you'll hear most often, what each one gives on common salaries, and how often the median one-bedroom in a US city actually fits.</p>

<h2>Three ways to set a rent budget</h2>
<ul>
  <li><strong>The 30% rule.</strong> Spend no more than 30% of your <em>gross</em> (pre-tax) monthly income on rent and utilities. It comes from US housing policy, which counts households above 30% as cost-burdened.</li>
  <li><strong>The landlord's 40x rule.</strong> Many landlords require annual income of at least 40 times the monthly rent. It's a screening test, not a budget: it works out to about 30% of gross pay.</li>
  <li><strong>25% of take-home pay.</strong> A stricter, more comfortable target based on what actually reaches your bank account after taxes, leaving more room for savings.</li>
</ul>

<h2>How much rent you can afford, by salary</h2>
<p>Take-home figures assume a single filer in a state with no income tax, after 2026 federal tax and FICA. The last column counts how many of the 381 US cities we track have a median one-bedroom rent (including utilities) at or under the 30% figure.</p>
<table>
<thead><tr><th>Salary</th><th>30% of gross</th><th>40x landlord rule</th><th>25% of take-home</th><th>Cities where a 1BR fits</th></tr></thead>
<tbody>
<tr><td><a href="/income/40000-a-year">$40,000</a></td><td>$1,000</td><td>$1,000</td><td>$715</td><td>102 of 381</td></tr>
<tr><td><a href="/income/50000-a-year">$50,000</a></td><td>$1,250</td><td>$1,250</td><td>$883</td><td>189 of 381</td></tr>
<tr><td><a href="/income/60000-a-year">$60,000</a></td><td>$1,500</td><td>$1,500</td><td>$1,050</td><td>264 of 381</td></tr>
<tr><td><a href="/income/75000-a-year">$75,000</a></td><td>$1,875</td><td>$1,875</td><td>$1,283</td><td>338 of 381</td></tr>
<tr><td><a href="/income/90000-a-year">$90,000</a></td><td>$2,250</td><td>$2,250</td><td>$1,503</td><td>370 of 381</td></tr>
<tr><td><a href="/income/100000-a-year">$100,000</a></td><td>$2,500</td><td>$2,500</td><td>$1,650</td><td>376 of 381</td></tr>
<tr><td><a href="/income/125000-a-year">$125,000</a></td><td>$3,125</td><td>$3,125</td><td>$2,015</td><td>381 of 381</td></tr>
<tr><td><a href="/income/150000-a-year">$150,000</a></td><td>$3,750</td><td>$3,750</td><td>$2,371</td><td>381 of 381</td></tr>
</tbody>
</table>

<h2>Where a one-bedroom costs the most</h2>
<p>These cities have the highest median one-bedroom rents (Census ACS, including utilities). The second column is the salary the 30% rule implies.</p>
<table>
<thead><tr><th>City</th><th>Median 1BR rent</th><th>Salary for 30% rule</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/california/sunnyvale">Sunnyvale, CA</a></td><td>$2,730</td><td>$109,200</td></tr>
<tr><td><a href="/cost-of-living/california/san-mateo">San Mateo, CA</a></td><td>$2,665</td><td>$106,600</td></tr>
<tr><td><a href="/cost-of-living/california/santa-clara">Santa Clara, CA</a></td><td>$2,655</td><td>$106,200</td></tr>
<tr><td><a href="/cost-of-living/california/irvine">Irvine, CA</a></td><td>$2,595</td><td>$103,800</td></tr>
<tr><td><a href="/cost-of-living/massachusetts/cambridge">Cambridge, MA</a></td><td>$2,505</td><td>$100,200</td></tr>
<tr><td><a href="/cost-of-living/california/san-francisco">San Francisco, CA</a></td><td>$2,455</td><td>$98,200</td></tr>
<tr><td><a href="/cost-of-living/california/fremont">Fremont, CA</a></td><td>$2,455</td><td>$98,200</td></tr>
<tr><td><a href="/cost-of-living/washington/bellevue">Bellevue, WA</a></td><td>$2,330</td><td>$93,200</td></tr>
<tr><td><a href="/cost-of-living/california/thousand-oaks">Thousand Oaks, CA</a></td><td>$2,315</td><td>$92,600</td></tr>
<tr><td><a href="/cost-of-living/california/san-jose">San Jose, CA</a></td><td>$2,295</td><td>$91,800</td></tr>
</tbody>
</table>

<h2>Which rule should you use?</h2>
<p>Use 30% of gross as a ceiling, not a target. If you have student loans, a car payment or child care, aim lower, closer to 25% of take-home. The 40x rule tells you whether you'll be approved, not whether you'll be comfortable.</p>
<p>Rent also isn't the only cost of where you live. The <a href="/cost-of-living">cost-of-living pages</a> add groceries, utilities, transport and taxes to show the salary needed to live comfortably in each city, and the <a href="/lifestyle">lifestyle calculator</a> builds a full budget from your income.</p>
    `.trim(),
  },
  {
    slug: "how-much-house-can-i-afford",
    title: "How Much House Can I Afford? The 28% Rule by Salary",
    subtitle: "What lenders approve vs. what you can comfortably own",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "7 min read",
    description: "How much house you can afford on $50k to $250k under the 28% rule, what lenders count vs. the full cost of owning, and how property tax changes it.",
    excerpt: "Lenders size your mortgage on principal, interest, taxes and insurance. Owners also pay for upkeep. Here is the home price each salary supports both ways, and why your state's property tax matters.",
    tags: ["Housing","Mortgages","Affordability"],
    faq: [["How much house can I afford on $100,000 a year?","About $285,000 if you keep the full cost of owning, upkeep included, at 28% of gross income with 10% down at 6.75%. Lenders counting only PITI may approve about $318,000."],["What is the 28/36 rule?","Housing costs at or below 28% of gross monthly income, and total debt payments at or below 36%."],["How much do I need for a down payment?","Conventional loans allow as little as 3–5% down, but under 20% adds PMI. Budget about 3% more for closing costs."]],
    content: `
<p>The classic guideline is the <strong>28/36 rule</strong>: keep housing costs under 28% of gross monthly income, and all debt payments (housing plus car, student and card payments) under 36%. The catch is what counts as "housing cost".</p>

<h2>What lenders count, and what they leave out</h2>
<p>Lenders look at PITI: principal, interest, property taxes and insurance, plus mortgage insurance (PMI) with less than 20% down. Owners also pay for maintenance and repairs, often budgeted at about 1% of the home's value a year. Including upkeep gives a more honest answer.</p>

<h2>Home price you can afford, by salary</h2>
<p>Assumes 10% down, a 30-year mortgage at 6.75%, a 0.8% property tax (the median state rate), insurance and PMI, with housing at 28% of gross income. "Cash needed" is the 10% down payment plus about 3% closing costs on the comfortable price.</p>
<table>
<thead><tr><th>Salary</th><th>28% budget / month</th><th>Lender-style max (PITI)</th><th>Comfortable max (with upkeep)</th><th>Cash needed</th></tr></thead>
<tbody>
<tr><td><a href="/income/50000-a-year">$50,000</a></td><td>$1,167</td><td>$159,000</td><td>$142,000</td><td>$18,460</td></tr>
<tr><td><a href="/income/75000-a-year">$75,000</a></td><td>$1,750</td><td>$238,000</td><td>$214,000</td><td>$27,820</td></tr>
<tr><td><a href="/income/100000-a-year">$100,000</a></td><td>$2,333</td><td>$318,000</td><td>$285,000</td><td>$37,050</td></tr>
<tr><td><a href="/income/125000-a-year">$125,000</a></td><td>$2,917</td><td>$397,000</td><td>$357,000</td><td>$46,410</td></tr>
<tr><td><a href="/income/150000-a-year">$150,000</a></td><td>$3,500</td><td>$477,000</td><td>$428,000</td><td>$55,640</td></tr>
<tr><td><a href="/income/200000-a-year">$200,000</a></td><td>$4,667</td><td>$636,000</td><td>$571,000</td><td>$74,230</td></tr>
<tr><td><a href="/income/250000-a-year">$250,000</a></td><td>$5,833</td><td>$795,000</td><td>$714,000</td><td>$92,820</td></tr>
</tbody>
</table>

<h2>Where the money goes on $100,000</h2>
<p>On a $100,000 salary the 28% budget is $2,333 a month. At the comfortable price that breaks down as: mortgage principal and interest $1,664, property tax $190, insurance $107, PMI $128 and upkeep $238.</p>
<p>That budget covers the full cost of owning the median home in 117 of the 381 US cities we track. See each city's numbers on its <a href="/cost-of-living">cost-of-living page</a>.</p>

<h2>Property tax changes the answer</h2>
<p>Property tax is a percentage of the home's value, so in high-tax states the same budget buys less house. On $100,000:</p>
<table>
<thead><tr><th>State</th><th>Effective property tax</th><th>Comfortable home price</th></tr></thead>
<tbody>
<tr><td>Hawaii</td><td>0.27%</td><td>$302,000</td></tr>
<tr><td>Alabama</td><td>0.38%</td><td>$298,000</td></tr>
<tr><td>Nevada</td><td>0.47%</td><td>$295,000</td></tr>
<tr><td>New Jersey</td><td>2.11%</td><td>$252,000</td></tr>
<tr><td>Illinois</td><td>2.01%</td><td>$254,000</td></tr>
<tr><td>Connecticut</td><td>1.81%</td><td>$259,000</td></tr>
</tbody>
</table>

<h2>Before you buy</h2>
<ul>
  <li>Keep total debt payments under 36% of gross income. A car payment directly reduces the mortgage you can carry; see <a href="/guides">how much car you can afford</a>.</li>
  <li>Compare buying with renting over the years you expect to stay. Each <a href="/cost-of-living">city page</a> runs a 7-year rent-vs-buy comparison.</li>
  <li>Keep an emergency fund on top of the down payment.</li>
</ul>
    `.trim(),
  },
  {
    slug: "rent-or-buy-by-city",
    title: "Is It Cheaper to Rent or Buy? 381 US Cities Ranked",
    subtitle: "Buying wins in 74 cities over 7 years — renting in 307",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "7 min read",
    description: "We compared 7 years of renting vs buying the median home in 381 US cities. See where buying wins, where renting does, and why the price-to-rent ratio decides.",
    excerpt: "Over a typical 7-year stay, buying the median home beats renting a comparable three-bedroom in 74 of 381 US cities. Renting wins in 307. Here are the extremes and what drives them.",
    tags: ["Housing","Data","Rent vs Buy"],
    faq: [["Is it cheaper to rent or buy a house?","It depends on the city. Over 7 years, buying the median home beat renting a comparable three-bedroom in 74 of 381 US cities we analyzed; renting won in the rest, mostly where home prices are high relative to rents."],["What is a good price-to-rent ratio for buying?","Lower is better for buyers. In our analysis, three-quarters of the cities where buying won had a price-to-rent ratio (home price ÷ a year's rent) below about 14."]],
    content: `
<p>"Rent is throwing money away" is only half true. Owners pay mortgage interest, property tax, insurance, upkeep, closing and selling costs, and give up the return the down payment could have earned. Whether that beats rent depends on where you live.</p>

<h2>How we compared</h2>
<p>For each city we took the median home value and the median rent for a three-bedroom (Census ACS), then added up seven years of costs:</p>
<ul>
  <li><strong>Buying:</strong> 10% down, a 30-year mortgage at 6.75%, mortgage interest, property tax, insurance, PMI, 1% a year upkeep, closing costs, 6% selling costs and a 5% return the down payment could have earned elsewhere, minus 3% a year appreciation. Principal you pay down counts as savings, not cost.</li>
  <li><strong>Renting:</strong> the three-bedroom's rent, rising 3% a year.</li>
</ul>

<h2>The result</h2>
<p>Buying comes out ahead in <strong>74</strong> of 381 cities; renting in <strong>307</strong>. The deciding number is the <strong>price-to-rent ratio</strong>, the home price divided by a year's rent. When it is high, renting tends to win.</p>

<h2>Where buying wins by the most</h2>
<table>
<thead><tr><th>City</th><th>Median home</th><th>3BR rent / month</th><th>Price-to-rent</th><th>7-year verdict</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/michigan/detroit">Detroit, MI</a></td><td>$83,900</td><td>$1,141</td><td>6.1</td><td>Buy by $56,715</td></tr>
<tr><td><a href="/cost-of-living/mississippi/jackson">Jackson, MS</a></td><td>$111,700</td><td>$1,067</td><td>8.7</td><td>Buy by $37,580</td></tr>
<tr><td><a href="/cost-of-living/ohio/cleveland">Cleveland, OH</a></td><td>$102,000</td><td>$1,044</td><td>8.1</td><td>Buy by $37,082</td></tr>
<tr><td><a href="/cost-of-living/ohio/dayton">Dayton, OH</a></td><td>$100,600</td><td>$1,030</td><td>8.1</td><td>Buy by $37,044</td></tr>
<tr><td><a href="/cost-of-living/west-virginia/huntington">Huntington, WV</a></td><td>$127,200</td><td>$1,058</td><td>10.0</td><td>Buy by $32,784</td></tr>
<tr><td><a href="/cost-of-living/michigan/lansing">Lansing, MI</a></td><td>$128,700</td><td>$1,196</td><td>9.0</td><td>Buy by $32,100</td></tr>
<tr><td><a href="/cost-of-living/texas/beaumont">Beaumont, TX</a></td><td>$166,400</td><td>$1,375</td><td>10.1</td><td>Buy by $31,957</td></tr>
<tr><td><a href="/cost-of-living/ohio/toledo">Toledo, OH</a></td><td>$114,500</td><td>$1,026</td><td>9.3</td><td>Buy by $29,049</td></tr>
<tr><td><a href="/cost-of-living/indiana/evansville">Evansville, IN</a></td><td>$143,100</td><td>$1,109</td><td>10.8</td><td>Buy by $28,372</td></tr>
<tr><td><a href="/cost-of-living/alaska/fairbanks">Fairbanks, AK</a></td><td>$268,400</td><td>$1,881</td><td>11.9</td><td>Buy by $27,127</td></tr>
<tr><td><a href="/cost-of-living/texas/abilene">Abilene, TX</a></td><td>$183,700</td><td>$1,398</td><td>10.9</td><td>Buy by $25,661</td></tr>
<tr><td><a href="/cost-of-living/indiana/south-bend">South Bend, IN</a></td><td>$140,400</td><td>$1,063</td><td>11.0</td><td>Buy by $24,155</td></tr>
</tbody>
</table>

<h2>Where renting wins by the most</h2>
<table>
<thead><tr><th>City</th><th>Median home</th><th>3BR rent / month</th><th>Price-to-rent</th><th>7-year verdict</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/california/sunnyvale">Sunnyvale, CA</a></td><td>$1,801,800</td><td>$3,220</td><td>46.6</td><td>Rent by $592,334</td></tr>
<tr><td><a href="/cost-of-living/california/san-mateo">San Mateo, CA</a></td><td>$1,618,700</td><td>$3,220</td><td>41.9</td><td>Rent by $514,517</td></tr>
<tr><td><a href="/cost-of-living/california/santa-clara">Santa Clara, CA</a></td><td>$1,582,600</td><td>$3,220</td><td>41.0</td><td>Rent by $492,008</td></tr>
<tr><td><a href="/cost-of-living/california/berkeley">Berkeley, CA</a></td><td>$1,413,900</td><td>$2,479</td><td>47.5</td><td>Rent by $488,965</td></tr>
<tr><td><a href="/cost-of-living/california/san-francisco">San Francisco, CA</a></td><td>$1,394,500</td><td>$3,192</td><td>36.4</td><td>Rent by $413,568</td></tr>
<tr><td><a href="/cost-of-living/washington/bellevue">Bellevue, WA</a></td><td>$1,340,300</td><td>$2,916</td><td>38.3</td><td>Rent by $410,524</td></tr>
<tr><td><a href="/cost-of-living/california/fremont">Fremont, CA</a></td><td>$1,403,800</td><td>$3,220</td><td>36.3</td><td>Rent by $409,850</td></tr>
<tr><td><a href="/cost-of-living/california/carlsbad">Carlsbad, CA</a></td><td>$1,257,000</td><td>$3,151</td><td>33.2</td><td>Rent by $341,493</td></tr>
<tr><td><a href="/cost-of-living/california/san-jose">San Jose, CA</a></td><td>$1,233,200</td><td>$3,202</td><td>32.1</td><td>Rent by $335,248</td></tr>
<tr><td><a href="/cost-of-living/california/irvine">Irvine, CA</a></td><td>$1,191,500</td><td>$3,220</td><td>30.8</td><td>Rent by $315,601</td></tr>
<tr><td><a href="/cost-of-living/california/glendale">Glendale, CA</a></td><td>$1,102,300</td><td>$2,700</td><td>34.0</td><td>Rent by $302,944</td></tr>
<tr><td><a href="/cost-of-living/california/pasadena">Pasadena, CA</a></td><td>$1,093,300</td><td>$2,700</td><td>33.7</td><td>Rent by $299,974</td></tr>
</tbody>
</table>

<h2>What this means for you</h2>
<ul>
  <li><strong>Time matters.</strong> Closing and selling costs make buying expensive over short stays. If you might move within five years, renting usually wins.</li>
  <li><strong>Your home isn't the median.</strong> Use the <a href="/lifestyle">lifestyle calculator</a> to see the home your budget supports and how long it takes to save the down payment.</li>
  <li><strong>Check your city.</strong> Every <a href="/cost-of-living">city page</a> shows this comparison with local numbers.</li>
</ul>
    `.trim(),
  },
  {
    slug: "cheapest-cities-to-live-comfortably",
    title: "Cheapest and Priciest Cities to Live Comfortably (2027)",
    subtitle: "The salary you need ranges from $50,000 to $160,500",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "6 min read",
    description: "The salary needed to live comfortably in 381 US cities, from $50,000 to $160,500 for a single adult. Cheapest and priciest ranked.",
    excerpt: "We priced rent, groceries, utilities, transport, health care, child care and taxes in 381 cities. A single adult needs anywhere from $50,000 to $160,500 a year to live comfortably.",
    tags: ["Cost of Living","Data","Relocation"],
    faq: [["What is the cheapest city to live comfortably in the US?","Of the 381 cities we track, Aberdeen, SD needs the lowest salary for a single adult: about $50,000 a year."],["What is the most expensive city to live comfortably?","Sunnyvale, CA, where a single adult needs about $160,500 a year."]],
    content: `
<p>"Comfortable" here means the median rent for the home you need, plus groceries, utilities, health care, a car and child care, fit in about half of your take-home pay after federal, FICA and state taxes, leaving roughly 30% for dining, travel and fun and 20% for savings. Single adults rent a one-bedroom; a family of four rents a three-bedroom with one child in daycare.</p>

<h2>The 15 cheapest cities to live comfortably</h2>
<table>
<thead><tr><th>City</th><th>Single adult</th><th>Family of four</th><th>1BR rent</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/south-dakota/aberdeen">Aberdeen, SD</a></td><td>$50,000</td><td>$135,000</td><td>$585</td></tr>
<tr><td><a href="/cost-of-living/florida/lehigh-acres">Lehigh Acres, FL</a></td><td>$51,000</td><td>$177,500</td><td>$590</td></tr>
<tr><td><a href="/cost-of-living/arkansas/fort-smith">Fort Smith, AR</a></td><td>$53,000</td><td>$152,000</td><td>$625</td></tr>
<tr><td><a href="/cost-of-living/montana/great-falls">Great Falls, MT</a></td><td>$55,000</td><td>$168,500</td><td>$675</td></tr>
<tr><td><a href="/cost-of-living/ohio/toledo">Toledo, OH</a></td><td>$55,000</td><td>$164,000</td><td>$670</td></tr>
<tr><td><a href="/cost-of-living/texas/brownsville">Brownsville, TX</a></td><td>$55,500</td><td>$142,000</td><td>$750</td></tr>
<tr><td><a href="/cost-of-living/ohio/akron">Akron, OH</a></td><td>$56,000</td><td>$166,500</td><td>$705</td></tr>
<tr><td><a href="/cost-of-living/texas/mcallen">McAllen, TX</a></td><td>$56,000</td><td>$151,500</td><td>$760</td></tr>
<tr><td><a href="/cost-of-living/wyoming/casper">Casper, WY</a></td><td>$56,000</td><td>$155,500</td><td>$755</td></tr>
<tr><td><a href="/cost-of-living/ohio/dayton">Dayton, OH</a></td><td>$56,500</td><td>$165,000</td><td>$710</td></tr>
<tr><td><a href="/cost-of-living/north-dakota/bismarck">Bismarck, ND</a></td><td>$57,000</td><td>$166,500</td><td>$790</td></tr>
<tr><td><a href="/cost-of-living/texas/laredo">Laredo, TX</a></td><td>$57,000</td><td>$143,000</td><td>$790</td></tr>
<tr><td><a href="/cost-of-living/wyoming/gillette">Gillette, WY</a></td><td>$57,000</td><td>$151,500</td><td>$785</td></tr>
<tr><td><a href="/cost-of-living/iowa/cedar-rapids">Cedar Rapids, IA</a></td><td>$57,500</td><td>$158,500</td><td>$740</td></tr>
<tr><td><a href="/cost-of-living/west-virginia/charleston">Charleston, WV</a></td><td>$57,500</td><td>$161,500</td><td>$705</td></tr>
</tbody>
</table>

<h2>The 15 most expensive</h2>
<table>
<thead><tr><th>City</th><th>Single adult</th><th>Family of four</th><th>1BR rent</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/california/sunnyvale">Sunnyvale, CA</a></td><td>$160,500</td><td>$330,000</td><td>$2,730</td></tr>
<tr><td><a href="/cost-of-living/california/san-mateo">San Mateo, CA</a></td><td>$158,000</td><td>$311,500</td><td>$2,665</td></tr>
<tr><td><a href="/cost-of-living/california/santa-clara">Santa Clara, CA</a></td><td>$157,000</td><td>$330,000</td><td>$2,655</td></tr>
<tr><td><a href="/cost-of-living/california/irvine">Irvine, CA</a></td><td>$154,500</td><td>$311,500</td><td>$2,595</td></tr>
<tr><td><a href="/cost-of-living/california/fremont">Fremont, CA</a></td><td>$149,500</td><td>$337,000</td><td>$2,455</td></tr>
<tr><td><a href="/cost-of-living/california/san-francisco">San Francisco, CA</a></td><td>$149,500</td><td>$335,500</td><td>$2,455</td></tr>
<tr><td><a href="/cost-of-living/massachusetts/cambridge">Cambridge, MA</a></td><td>$144,000</td><td>$319,000</td><td>$2,505</td></tr>
<tr><td><a href="/cost-of-living/california/carlsbad">Carlsbad, CA</a></td><td>$140,500</td><td>$312,500</td><td>$2,275</td></tr>
<tr><td><a href="/cost-of-living/california/thousand-oaks">Thousand Oaks, CA</a></td><td>$140,000</td><td>$296,500</td><td>$2,315</td></tr>
<tr><td><a href="/cost-of-living/california/san-jose">San Jose, CA</a></td><td>$139,000</td><td>$328,500</td><td>$2,295</td></tr>
<tr><td><a href="/cost-of-living/california/costa-mesa">Costa Mesa, CA</a></td><td>$136,000</td><td>$311,500</td><td>$2,220</td></tr>
<tr><td><a href="/cost-of-living/california/huntington-beach">Huntington Beach, CA</a></td><td>$136,000</td><td>$295,500</td><td>$2,220</td></tr>
<tr><td><a href="/cost-of-living/california/daly-city">Daly City, CA</a></td><td>$135,500</td><td>$311,500</td><td>$2,215</td></tr>
<tr><td><a href="/cost-of-living/california/simi-valley">Simi Valley, CA</a></td><td>$134,000</td><td>$292,000</td><td>$2,180</td></tr>
<tr><td><a href="/cost-of-living/california/santa-clarita">Santa Clarita, CA</a></td><td>$130,500</td><td>$286,500</td><td>$2,110</td></tr>
</tbody>
</table>

<h2>Cheapest cities for a family of four</h2>
<p>Child care and a bigger home weigh heavily for families, so the ranking shifts.</p>
<table>
<thead><tr><th>City</th><th>Single adult</th><th>Family of four</th><th>1BR rent</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/south-dakota/aberdeen">Aberdeen, SD</a></td><td>$50,000</td><td>$135,000</td><td>$585</td></tr>
<tr><td><a href="/cost-of-living/texas/brownsville">Brownsville, TX</a></td><td>$55,500</td><td>$142,000</td><td>$750</td></tr>
<tr><td><a href="/cost-of-living/texas/laredo">Laredo, TX</a></td><td>$57,000</td><td>$143,000</td><td>$790</td></tr>
<tr><td><a href="/cost-of-living/texas/el-paso">El Paso, TX</a></td><td>$59,500</td><td>$146,000</td><td>$850</td></tr>
<tr><td><a href="/cost-of-living/texas/wichita-falls">Wichita Falls, TX</a></td><td>$59,000</td><td>$146,000</td><td>$835</td></tr>
<tr><td><a href="/cost-of-living/texas/edinburg">Edinburg, TX</a></td><td>$58,500</td><td>$146,500</td><td>$825</td></tr>
<tr><td><a href="/cost-of-living/louisiana/shreveport">Shreveport, LA</a></td><td>$60,000</td><td>$149,000</td><td>$840</td></tr>
<tr><td><a href="/cost-of-living/georgia/macon-bibb-county">Macon-Bibb County, GA</a></td><td>$66,000</td><td>$150,500</td><td>$910</td></tr>
<tr><td><a href="/cost-of-living/kentucky/bowling-green">Bowling Green, KY</a></td><td>$61,500</td><td>$150,500</td><td>$840</td></tr>
<tr><td><a href="/cost-of-living/mississippi/jackson">Jackson, MS</a></td><td>$62,000</td><td>$150,500</td><td>$860</td></tr>
</tbody>
</table>

<h2>What drives the gap</h2>
<ul>
  <li><strong>Rent</strong> is the biggest single difference between cities.</li>
  <li><strong>State income tax</strong> takes a few thousand dollars a year on a typical salary in many states, and nothing in states like Texas, Florida and Washington.</li>
  <li><strong>Child care</strong> can cost more than rent for young families in expensive metros.</li>
</ul>
<p>See every city and state on the <a href="/cost-of-living">cost-of-living index</a>, or compare a move with the <a href="/lifestyle">lifestyle calculator</a>.</p>
    `.trim(),
  },
  {
    slug: "states-with-no-income-tax-take-home-pay",
    title: "No-Income-Tax States: How Much More Do You Take Home?",
    subtitle: "And where your paycheck really goes furthest",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "6 min read",
    description: "How much more you take home in states with no income tax on $50k, $100k and $200k, and which states stretch a paycheck furthest after local prices.",
    excerpt: "9 states don't tax wages. Here is how much more that leaves you on $50,000, $100,000 and $200,000, and why the cheapest state to earn in isn't always the best place to live.",
    tags: ["Taxes","Data","Relocation"],
    faq: [["Which states have no income tax?","Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington, Wyoming don't tax wage income."],["How much more do you take home in a state with no income tax?","On $100,000, between nothing and $7,920 a year more than in the highest-tax state, depending on where you'd otherwise live."]],
    content: `
<p>Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington, Wyoming don't tax wage income. On the same salary, people there keep more of every paycheck. But taxes are only part of the cost of living.</p>

<h2>How much state income tax costs, by salary</h2>
<p>Single filer, 2026 federal and state brackets, no local income tax. "Take-home with no state tax" is pay after federal tax and FICA only. The other columns show the three states with the highest state income tax at that salary.</p>
<table>
<thead><tr><th>Salary</th><th>Take-home, no state tax</th><th>Highest</th><th>2nd</th><th>3rd</th></tr></thead>
<tbody>
<tr><td><a href="/income/50000-a-year">$50,000</a></td><td>$42,355</td><td>Oregon: $3,545</td><td>Illinois: $2,330</td><td>Hawaii: $2,284</td></tr>
<tr><td><a href="/income/100000-a-year">$100,000</a></td><td>$79,180</td><td>Oregon: $7,920</td><td>Hawaii: $6,070</td><td>Maine: $5,654</td></tr>
<tr><td><a href="/income/200000-a-year">$200,000</a></td><td>$148,927</td><td>Oregon: $17,499</td><td>California: $14,370</td><td>Washington D.C.: $14,032</td></tr>
</tbody>
</table>

<h2>Where $100,000 goes furthest</h2>
<p>Prices differ too. Adjusting take-home pay for each state's price level (BEA regional price parities), here is where $100,000 buys the most and the least:</p>
<table>
<thead><tr><th>State</th><th>Take-home</th><th>Price level vs US</th><th>Buying power</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/south-dakota">South Dakota</a></td><td>$79,180</td><td>88.6</td><td>$89,368</td></tr>
<tr><td><a href="/cost-of-living/north-dakota">North Dakota</a></td><td>$78,489</td><td>89</td><td>$88,190</td></tr>
<tr><td><a href="/cost-of-living/mississippi">Mississippi</a></td><td>$75,912</td><td>87</td><td>$87,255</td></tr>
<tr><td><a href="/cost-of-living/arkansas">Arkansas</a></td><td>$75,493</td><td>86.9</td><td>$86,873</td></tr>
<tr><td><a href="/cost-of-living/louisiana">Louisiana</a></td><td>$76,566</td><td>88.2</td><td>$86,810</td></tr>
<tr><td><a href="/cost-of-living/iowa">Iowa</a></td><td>$76,032</td><td>87.8</td><td>$86,597</td></tr>
<tr><td><a href="/cost-of-living/tennessee">Tennessee</a></td><td>$79,180</td><td>91.9</td><td>$86,159</td></tr>
<tr><td><a href="/cost-of-living/oklahoma">Oklahoma</a></td><td>$75,226</td><td>87.8</td><td>$85,679</td></tr>
<tr><td><a href="/cost-of-living/oregon">Oregon</a></td><td>$71,260</td><td>103.4</td><td>$68,917</td></tr>
<tr><td><a href="/cost-of-living/new-york">New York</a></td><td>$74,320</td><td>107.9</td><td>$68,879</td></tr>
<tr><td><a href="/cost-of-living/washington-d-c">Washington D.C.</a></td><td>$73,649</td><td>109.9</td><td>$67,015</td></tr>
<tr><td><a href="/cost-of-living/california">California</a></td><td>$74,110</td><td>110.7</td><td>$66,947</td></tr>
<tr><td><a href="/cost-of-living/hawaii">Hawaii</a></td><td>$73,110</td><td>110</td><td>$66,464</td></tr>
</tbody>
</table>
<p>Several no-tax states rank high, but low-cost states with modest income taxes often beat high-cost states with none.</p>

<h2>Before you move for taxes</h2>
<ul>
  <li><strong>Property and sales taxes</strong> are often higher in states without income tax.</li>
  <li><strong>Rent and home prices</strong> usually matter more than tax. Compare cities with the <a href="/cost-of-living">cost-of-living pages</a>.</li>
  <li><strong>Pay differs by place.</strong> See what your salary is worth after taxes in every state on the <a href="/income">salary pages</a>.</li>
</ul>
    `.trim(),
  },
  {
    slug: "salary-to-live-comfortably-family-of-four",
    title: "What a Family of Four Needs to Live Comfortably, by State",
    subtitle: "From $143,500 to $291,000 a year",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "6 min read",
    description: "A family of four needs $143,500 to $291,000 a year to live comfortably depending on the state. Every state ranked, with child care and rent.",
    excerpt: "Rent for a three-bedroom, child care, groceries, health care and taxes: here is the household income a family of four needs to live comfortably in every state.",
    tags: ["Cost of Living","Family","Data"],
    faq: [["How much does a family of four need to live comfortably?","Between about $143,500 (Mississippi) and $291,000 (Washington D.C.) a year in household income, depending on the state."],["What is the most affordable state for a family of four?","Mississippi, where a family of four needs about $143,500 a year to live comfortably."]],
    content: `
<p>For a family of four we priced a three-bedroom at the median rent, groceries and utilities scaled by local prices, health care, a car, and child care for one child in daycare and one school-age child. "Comfortable" means those needs fit in about half of take-home pay after taxes (two earners, married filing jointly), leaving about 30% for lifestyle and 20% for savings.</p>

<h2>Every state, from least to most expensive</h2>
<table>
<thead><tr><th>State</th><th>Household income needed</th><th>Child care, 1 child / yr</th><th>3BR rent / month</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/mississippi">Mississippi</a></td><td>$143,500</td><td>$7,258</td><td>$1,055</td></tr>
<tr><td><a href="/cost-of-living/south-dakota">South Dakota</a></td><td>$146,000</td><td>$8,955</td><td>$1,169</td></tr>
<tr><td><a href="/cost-of-living/kentucky">Kentucky</a></td><td>$149,000</td><td>$8,419</td><td>$1,112</td></tr>
<tr><td><a href="/cost-of-living/tennessee">Tennessee</a></td><td>$149,500</td><td>$8,128</td><td>$1,319</td></tr>
<tr><td><a href="/cost-of-living/louisiana">Louisiana</a></td><td>$150,000</td><td>$8,658</td><td>$1,205</td></tr>
<tr><td><a href="/cost-of-living/arkansas">Arkansas</a></td><td>$151,500</td><td>$9,450</td><td>$1,134</td></tr>
<tr><td><a href="/cost-of-living/iowa">Iowa</a></td><td>$152,000</td><td>$8,568</td><td>$1,201</td></tr>
<tr><td><a href="/cost-of-living/wyoming">Wyoming</a></td><td>$152,000</td><td>$9,319</td><td>$1,290</td></tr>
<tr><td><a href="/cost-of-living/alabama">Alabama</a></td><td>$152,500</td><td>$7,977</td><td>$1,127</td></tr>
<tr><td><a href="/cost-of-living/west-virginia">West Virginia</a></td><td>$152,500</td><td>$9,552</td><td>$1,034</td></tr>
<tr><td><a href="/cost-of-living/north-dakota">North Dakota</a></td><td>$159,500</td><td>$11,743</td><td>$1,304</td></tr>
<tr><td><a href="/cost-of-living/oklahoma">Oklahoma</a></td><td>$159,500</td><td>$10,977</td><td>$1,208</td></tr>
<tr><td><a href="/cost-of-living/kansas">Kansas</a></td><td>$160,000</td><td>$8,931</td><td>$1,260</td></tr>
<tr><td><a href="/cost-of-living/south-carolina">South Carolina</a></td><td>$165,000</td><td>$10,394</td><td>$1,240</td></tr>
<tr><td><a href="/cost-of-living/new-mexico">New Mexico</a></td><td>$165,500</td><td>$11,647</td><td>$1,281</td></tr>
<tr><td><a href="/cost-of-living/ohio">Ohio</a></td><td>$166,000</td><td>$14,287</td><td>$1,176</td></tr>
<tr><td><a href="/cost-of-living/michigan">Michigan</a></td><td>$166,500</td><td>$9,989</td><td>$1,321</td></tr>
<tr><td><a href="/cost-of-living/missouri">Missouri</a></td><td>$166,500</td><td>$12,563</td><td>$1,220</td></tr>
<tr><td><a href="/cost-of-living/nebraska">Nebraska</a></td><td>$167,000</td><td>$12,286</td><td>$1,307</td></tr>
<tr><td><a href="/cost-of-living/north-carolina">North Carolina</a></td><td>$167,000</td><td>$10,879</td><td>$1,321</td></tr>
<tr><td><a href="/cost-of-living/georgia">Georgia</a></td><td>$171,500</td><td>$9,227</td><td>$1,419</td></tr>
<tr><td><a href="/cost-of-living/idaho">Idaho</a></td><td>$171,500</td><td>$9,523</td><td>$1,517</td></tr>
<tr><td><a href="/cost-of-living/texas">Texas</a></td><td>$171,500</td><td>$9,724</td><td>$1,650</td></tr>
<tr><td><a href="/cost-of-living/wisconsin">Wisconsin</a></td><td>$173,500</td><td>$13,680</td><td>$1,290</td></tr>
<tr><td><a href="/cost-of-living/indiana">Indiana</a></td><td>$177,000</td><td>$17,183</td><td>$1,220</td></tr>
<tr><td><a href="/cost-of-living/montana">Montana</a></td><td>$178,000</td><td>$13,923</td><td>$1,394</td></tr>
<tr><td><a href="/cost-of-living/florida">Florida</a></td><td>$184,500</td><td>$10,747</td><td>$1,884</td></tr>
<tr><td><a href="/cost-of-living/pennsylvania">Pennsylvania</a></td><td>$185,000</td><td>$15,226</td><td>$1,373</td></tr>
<tr><td><a href="/cost-of-living/utah">Utah</a></td><td>$187,000</td><td>$10,995</td><td>$1,716</td></tr>
<tr><td><a href="/cost-of-living/delaware">Delaware</a></td><td>$187,500</td><td>$10,318</td><td>$1,619</td></tr>
<tr><td><a href="/cost-of-living/arizona">Arizona</a></td><td>$188,000</td><td>$11,641</td><td>$1,808</td></tr>
<tr><td><a href="/cost-of-living/maine">Maine</a></td><td>$189,000</td><td>$13,008</td><td>$1,411</td></tr>
<tr><td><a href="/cost-of-living/illinois">Illinois</a></td><td>$189,500</td><td>$13,646</td><td>$1,480</td></tr>
<tr><td><a href="/cost-of-living/nevada">Nevada</a></td><td>$191,000</td><td>$13,725</td><td>$1,883</td></tr>
<tr><td><a href="/cost-of-living/virginia">Virginia</a></td><td>$195,500</td><td>$12,508</td><td>$1,680</td></tr>
<tr><td><a href="/cost-of-living/new-hampshire">New Hampshire</a></td><td>$202,500</td><td>$16,711</td><td>$1,816</td></tr>
<tr><td><a href="/cost-of-living/minnesota">Minnesota</a></td><td>$204,000</td><td>$17,341</td><td>$1,573</td></tr>
<tr><td><a href="/cost-of-living/vermont">Vermont</a></td><td>$205,000</td><td>$19,315</td><td>$1,481</td></tr>
<tr><td><a href="/cost-of-living/alaska">Alaska</a></td><td>$206,000</td><td>$16,443</td><td>$1,845</td></tr>
<tr><td><a href="/cost-of-living/rhode-island">Rhode Island</a></td><td>$206,500</td><td>$16,875</td><td>$1,647</td></tr>
<tr><td><a href="/cost-of-living/washington">Washington</a></td><td>$213,000</td><td>$17,350</td><td>$2,058</td></tr>
<tr><td><a href="/cost-of-living/maryland">Maryland</a></td><td>$216,500</td><td>$14,878</td><td>$1,948</td></tr>
<tr><td><a href="/cost-of-living/connecticut">Connecticut</a></td><td>$223,000</td><td>$20,218</td><td>$1,749</td></tr>
<tr><td><a href="/cost-of-living/new-york">New York</a></td><td>$223,000</td><td>$16,444</td><td>$1,828</td></tr>
<tr><td><a href="/cost-of-living/colorado">Colorado</a></td><td>$225,000</td><td>$18,791</td><td>$2,077</td></tr>
<tr><td><a href="/cost-of-living/new-jersey">New Jersey</a></td><td>$232,500</td><td>$17,946</td><td>$2,037</td></tr>
<tr><td><a href="/cost-of-living/oregon">Oregon</a></td><td>$232,500</td><td>$17,558</td><td>$1,850</td></tr>
<tr><td><a href="/cost-of-living/massachusetts">Massachusetts</a></td><td>$245,000</td><td>$23,448</td><td>$1,950</td></tr>
<tr><td><a href="/cost-of-living/california">California</a></td><td>$251,500</td><td>$15,617</td><td>$2,351</td></tr>
<tr><td><a href="/cost-of-living/hawaii">Hawaii</a></td><td>$272,000</td><td>$14,308</td><td>$2,624</td></tr>
<tr><td><a href="/cost-of-living/washington-d-c">Washington D.C.</a></td><td>$291,000</td><td>$26,923</td><td>$2,503</td></tr>
</tbody>
</table>

<h2>Why the family number is so much higher</h2>
<p>A single adult in most states needs well under half of what a family of four needs. The difference is mostly a bigger home and child care, which often costs as much as rent for parents of young children.</p>

<h2>Make it yours</h2>
<p>These figures assume typical costs. The <a href="/lifestyle">lifestyle calculator</a> uses your actual income, children's ages, debt and priorities, and the <a href="/cost-of-living">city pages</a> show family figures for 381 cities.</p>
    `.trim(),
  },
  {
    slug: "50-30-20-budget-rule-real-numbers",
    title: "The 50/30/20 Budget Rule, With Real Numbers by Salary",
    subtitle: "Needs, wants and savings on $40k to $150k",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "5 min read",
    description: "The 50/30/20 budget rule worked out on salaries from $40,000 to $150,000 after 2026 taxes, and whether the needs bucket covers rent in real cities.",
    excerpt: "Half of take-home pay for needs, 30% for wants, 20% for savings. Here is what that looks like on real salaries after taxes, and why rent decides whether it works.",
    tags: ["Budgeting","Guides"],
    faq: [["What is the 50/30/20 rule?","A budgeting guideline that puts 50% of take-home pay toward needs, 30% toward wants and 20% toward savings and extra debt payments."],["Is the 50/30/20 rule based on gross or net income?","Net (take-home) income, after taxes. Pre-tax retirement contributions can count toward the 20% savings bucket."]],
    content: `
<p>The 50/30/20 rule splits take-home pay into three buckets: <strong>50% for needs</strong> (housing, utilities, groceries, transport, insurance, minimum debt payments), <strong>30% for wants</strong> (dining, travel, hobbies) and <strong>20% for savings</strong> (emergency fund, retirement, extra debt payments).</p>

<h2>The rule on real salaries</h2>
<p>Monthly figures after 2026 federal tax and FICA, single filer, no state income tax.</p>
<table>
<thead><tr><th>Salary</th><th>Take-home / month</th><th>Needs (50%)</th><th>Wants (30%)</th><th>Savings (20%)</th></tr></thead>
<tbody>
<tr><td><a href="/income/40000-a-year">$40,000</a></td><td>$2,860</td><td>$1,430</td><td>$858</td><td>$572</td></tr>
<tr><td><a href="/income/60000-a-year">$60,000</a></td><td>$4,199</td><td>$2,100</td><td>$1,260</td><td>$840</td></tr>
<tr><td><a href="/income/80000-a-year">$80,000</a></td><td>$5,426</td><td>$2,713</td><td>$1,628</td><td>$1,085</td></tr>
<tr><td><a href="/income/100000-a-year">$100,000</a></td><td>$6,598</td><td>$3,299</td><td>$1,979</td><td>$1,320</td></tr>
<tr><td><a href="/income/150000-a-year">$150,000</a></td><td>$9,483</td><td>$4,742</td><td>$2,845</td><td>$1,897</td></tr>
</tbody>
</table>

<h2>Does the needs bucket cover rent?</h2>
<p>On $75,000 the needs bucket is $2,567 a month. Here's how much of it a median one-bedroom (rent plus utilities) takes in four cities:</p>
<table>
<thead><tr><th>City</th><th>Median 1BR</th><th>Share of needs</th><th>Left for other needs</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/texas/austin">Austin, TX</a></td><td>$1,545</td><td>60%</td><td>$1,022</td></tr>
<tr><td><a href="/cost-of-living/colorado/denver">Denver, CO</a></td><td>$1,655</td><td>64%</td><td>$912</td></tr>
<tr><td><a href="/cost-of-living/missouri/kansas-city">Kansas City, MO</a></td><td>$1,080</td><td>42%</td><td>$1,487</td></tr>
<tr><td><a href="/cost-of-living/new-york/new-york">New York, NY</a></td><td>$1,740</td><td>68%</td><td>$827</td></tr>
</tbody>
</table>
<p>Where rent alone takes most of the needs bucket, the rule stops working and wants or savings get squeezed. That's why the same salary feels comfortable in one city and tight in another.</p>

<h2>Adjusting the rule</h2>
<ul>
  <li><strong>High-rent city:</strong> a roommate or a cheaper neighborhood keeps needs near 50%.</li>
  <li><strong>Saving for a home or retirement:</strong> move some of the 30% to savings.</li>
  <li><strong>Debt:</strong> minimum payments are needs; extra payments come out of savings.</li>
</ul>
<p>The <a href="/lifestyle">lifestyle calculator</a> applies a version of this split (Foundation, Lifestyle and Cushion) to your income, state, city and household, and shows what each bucket can buy.</p>
    `.trim(),
  },
  {
    slug: "what-is-100k-worth-in-another-city",
    title: "What $100k in NYC or San Francisco Is Worth Elsewhere",
    subtitle: "Salary equivalents after taxes, rent and local prices",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "5 min read",
    description: "What a $100,000 salary in New York, San Francisco, Los Angeles, Boston or Seattle is worth in 14 cheaper cities after taxes, rent and local prices.",
    excerpt: "Moving from a big coastal city? Here is the salary in Austin, Phoenix, Raleigh, Denver and 10 other cities with the same buying power as $100,000 in New York, San Francisco, Los Angeles, Boston or Seattle.",
    tags: ["Relocation","Cost of Living","Data"],
    faq: [["How much is $100,000 in New York worth in Austin?","About $80,500 in Austin has the same buying power after taxes, rent and local prices for a single adult."],["How do you compare salaries between cities?","Compare what is left after income taxes and rent for the same size home, then adjust the rest for local prices of goods and services."]],
    content: `
<p>A lower salary in a cheaper city can leave you better off. To compare fairly, we found the salary that leaves the same real money after federal, FICA and state income tax, rent for the same one-bedroom, and local prices for everything else (BEA regional price parities).</p>

<h2>$100,000 in a big coastal city equals…</h2>
<table>
<thead><tr><th>City</th><th>From NYC</th><th>From SF</th><th>From LA</th><th>From Boston</th><th>From Seattle</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/texas/austin">Austin, TX</a></td><td>$80,500</td><td>$70,000</td><td>$82,000</td><td>$80,500</td><td>$86,000</td></tr>
<tr><td><a href="/cost-of-living/texas/dallas">Dallas, TX</a></td><td>$81,500</td><td>$70,500</td><td>$83,000</td><td>$82,000</td><td>$87,500</td></tr>
<tr><td><a href="/cost-of-living/arizona/phoenix">Phoenix, AZ</a></td><td>$83,000</td><td>$71,500</td><td>$84,500</td><td>$83,000</td><td>$89,000</td></tr>
<tr><td><a href="/cost-of-living/north-carolina/raleigh">Raleigh, NC</a></td><td>$84,000</td><td>$72,500</td><td>$85,500</td><td>$84,000</td><td>$90,000</td></tr>
<tr><td><a href="/cost-of-living/north-carolina/charlotte">Charlotte, NC</a></td><td>$84,500</td><td>$73,000</td><td>$86,000</td><td>$84,500</td><td>$90,500</td></tr>
<tr><td><a href="/cost-of-living/tennessee/nashville-davidson">Nashville, TN</a></td><td>$79,000</td><td>$68,000</td><td>$80,000</td><td>$79,000</td><td>$84,500</td></tr>
<tr><td><a href="/cost-of-living/colorado/denver">Denver, CO</a></td><td>$91,000</td><td>$79,000</td><td>$92,000</td><td>$91,000</td><td>$97,000</td></tr>
<tr><td><a href="/cost-of-living/georgia/atlanta">Atlanta, GA</a></td><td>$91,000</td><td>$79,000</td><td>$92,500</td><td>$91,000</td><td>$97,000</td></tr>
<tr><td><a href="/cost-of-living/florida/tampa">Tampa, FL</a></td><td>$80,000</td><td>$69,500</td><td>$81,500</td><td>$80,000</td><td>$85,500</td></tr>
<tr><td><a href="/cost-of-living/ohio/columbus">Columbus, OH</a></td><td>$76,000</td><td>$65,000</td><td>$77,500</td><td>$76,000</td><td>$82,000</td></tr>
<tr><td><a href="/cost-of-living/indiana/indianapolis">Indianapolis, IN</a></td><td>$76,000</td><td>$65,000</td><td>$77,500</td><td>$76,000</td><td>$82,000</td></tr>
<tr><td><a href="/cost-of-living/missouri/kansas-city">Kansas City, MO</a></td><td>$75,500</td><td>$64,500</td><td>$77,000</td><td>$75,500</td><td>$81,500</td></tr>
<tr><td><a href="/cost-of-living/utah/salt-lake-city">Salt Lake City, UT</a></td><td>$82,500</td><td>$71,000</td><td>$84,000</td><td>$82,500</td><td>$88,500</td></tr>
<tr><td><a href="/cost-of-living/idaho/boise-city">Boise, ID</a></td><td>$81,500</td><td>$69,500</td><td>$83,000</td><td>$81,500</td><td>$87,500</td></tr>
</tbody>
</table>

<h2>How to use this</h2>
<ul>
  <li><strong>Negotiating a remote or relocation offer?</strong> The table shows the salary that keeps you even. Anything above it is a real raise.</li>
  <li><strong>Moving the other way?</strong> Expect to need much more to keep the same lifestyle in a pricier city.</li>
  <li><strong>Your situation:</strong> family size, home ownership and commuting change the answer. The <a href="/lifestyle">lifestyle calculator</a> compares a move with your own numbers, and every <a href="/cost-of-living">city page</a> shows local salaries and rents.</li>
</ul>
    `.trim(),
  },
  {
    slug: "how-much-does-it-cost-to-own-a-car-per-year",
    title: "How Much Does It Cost to Own a Car Per Year?",
    subtitle: "Depreciation, gas, insurance, maintenance and interest, by model",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "6 min read",
    description: "The yearly cost of owning a car: depreciation, gas, insurance, maintenance, registration and loan interest for popular models and price ranges.",
    excerpt: "The sticker price is only the start. Here is the real yearly cost of owning seven popular cars over five years, and the running costs at every price point.",
    tags: ["Car Ownership","Data","Depreciation"],
    faq: [["How much does it cost to own a car per year?","For the popular models above, between about $6,507 and $16,789 a year over five years, including depreciation, running costs and loan interest."],["What is the biggest cost of owning a car?","For new cars, usually depreciation: the value the car loses each year. After that come insurance and fuel."]],
    content: `
<p>Most of what a car costs you never shows up in the monthly payment. Depreciation, the value it loses each year, is usually the biggest cost, followed by insurance and fuel.</p>

<h2>Yearly cost of popular models (5-year average)</h2>
<p>Base trim, 13,500 miles a year, national-average fuel, insurance, maintenance and registration, and a 60-month loan at 6.5% with 20% down. Depreciation is the Cash Pedal model's estimate of value lost over five years.</p>
<table>
<thead><tr><th>Model</th><th>Price</th><th>Depreciation / yr</th><th>Running costs / yr</th><th>Loan interest / yr</th><th>Total / yr</th></tr></thead>
<tbody>
<tr><td>2026 Honda Civic</td><td>$25,210</td><td>$1,365</td><td>$4,440</td><td>$702</td><td>$6,507</td></tr>
<tr><td>2026 Toyota Camry</td><td>$29,415</td><td>$1,946</td><td>$4,776</td><td>$819</td><td>$7,541</td></tr>
<tr><td>2027 Honda CR-V</td><td>$31,520</td><td>$1,861</td><td>$4,932</td><td>$877</td><td>$7,670</td></tr>
<tr><td>2026 Toyota RAV4</td><td>$32,695</td><td>$1,448</td><td>$5,028</td><td>$910</td><td>$7,386</td></tr>
<tr><td>2026 Ford F-150</td><td>$36,995</td><td>$2,349</td><td>$5,364</td><td>$1,030</td><td>$8,743</td></tr>
<tr><td>2026 Tesla Model 3</td><td>$37,915</td><td>$3,624</td><td>$5,436</td><td>$1,055</td><td>$10,115</td></tr>
<tr><td>2026 BMW X5</td><td>$68,160</td><td>$6,012</td><td>$8,880</td><td>$1,897</td><td>$16,789</td></tr>
</tbody>
</table>

<h2>Running costs by price</h2>
<p>Insurance and maintenance rise with the car's value. National averages per year:</p>
<table>
<thead><tr><th>Car price</th><th>Gas</th><th>Insurance</th><th>Maintenance</th><th>Registration</th><th>Total</th></tr></thead>
<tbody>
<tr><td>$25,000</td><td>$1,728</td><td>$1,488</td><td>$912</td><td>$288</td><td>$4,416</td></tr>
<tr><td>$35,000</td><td>$1,932</td><td>$1,788</td><td>$1,140</td><td>$348</td><td>$5,208</td></tr>
<tr><td>$50,000</td><td>$2,256</td><td>$2,292</td><td>$1,524</td><td>$444</td><td>$6,516</td></tr>
<tr><td>$75,000</td><td>$3,000</td><td>$3,360</td><td>$2,160</td><td>$600</td><td>$9,120</td></tr>
</tbody>
</table>

<h2>How to cut the cost</h2>
<ul>
  <li><strong>Buy 2–3 years old</strong> to let the first owner absorb the steepest depreciation.</li>
  <li><strong>Keep the loan short.</strong> See <a href="/blog/true-cost-of-72-month-car-loans">what long loans really cost</a>.</li>
  <li><strong>Shop insurance</strong> before you pick the car; premiums vary widely by state and model.</li>
</ul>
<p>Price any make, model and trim for your ZIP code with the <a href="/tco">true cost of ownership calculator</a>, or see <a href="/guides">how much car your salary supports</a>.</p>
    `.trim(),
  },
  {
    slug: "lease-vs-buy-car-real-cost",
    title: "Lease vs Buy a Car: The Real Cost Over 3 and 6 Years",
    subtitle: "Worked out on a 2027 Honda CR-V",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "5 min read",
    description: "Leasing vs buying a car compared over 3 and 6 years on a 2027 Honda CR-V: payments, down payment and resale value. When leasing makes sense.",
    excerpt: "A lease has the lower payment. Buying usually costs less overall, if you keep the car. Here is the math on a $31,520 Honda CR-V over three and six years.",
    tags: ["Leasing","Financing","Car Ownership"],
    faq: [["Is it cheaper to lease or buy a car?","Buying is usually cheaper if you keep the car past the loan: over 6 years buying a 2027 Honda CR-V saves about $23,225 versus back-to-back leases in our example."],["When should you lease a car?","When you drive few miles, want a new car every three years, or get a subsidized manufacturer lease."]],
    content: `
<p>Leasing means paying for the depreciation during the lease, plus a finance charge, then handing the car back. Buying means paying for the whole car and keeping whatever it's worth at the end. The better deal depends on how long you keep it.</p>

<h2>The comparison</h2>
<p>A 2027 Honda CR-V at $31,520. Lease: 36 months, nothing down, about $516 a month (typical residual and money factor). Buy: 20% down ($6,304), 48 months at 6.5%, $598 a month. Resale values are the Cash Pedal depreciation model's estimates. Fuel, insurance and maintenance are similar either way and left out.</p>
<table>
<thead><tr><th></th><th>Lease</th><th>Buy</th></tr></thead>
<tbody>
<tr><td>Monthly payment</td><td>$516</td><td>$598</td></tr>
<tr><td>Net cost after 3 years</td><td>$18,576</td><td>$9,823 (sell for $24,939, repay $6,930)</td></tr>
<tr><td>Net cost after 6 years</td><td>$37,152 (two leases)</td><td>$13,927 (paid off, worth $21,081)</td></tr>
</tbody>
</table>

<h2>What the numbers say</h2>
<ul>
  <li><strong>Over 3 years</strong> buying and then selling still costs about $8,753 less than leasing, because the car keeps more of its value than the lease charges for. Leasing buys convenience (no selling, warranty coverage) rather than savings.</li>
  <li><strong>Over 6 years</strong> buying saves about $23,225, because after the loan is paid off you drive for free and still own the car.</li>
</ul>

<h2>Leasing makes sense when…</h2>
<ul>
  <li>you drive under the mileage cap (often 10,000–12,000 miles a year),</li>
  <li>you want a new car every few years,</li>
  <li>a manufacturer offers a subsidized lease deal.</li>
</ul>
<p>Compare both with your numbers: the <a href="/salary">salary calculator</a> has a lease mode, and the <a href="/affordability">affordability calculator</a> shows what you can lease or buy on your income.</p>
    `.trim(),
  },
  {
    slug: "how-much-you-save-with-a-roommate",
    title: "How Much Do You Save With a Roommate? City by City",
    subtitle: "On a $65,000 salary in six big cities",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "4 min read",
    description: "How much a roommate saves you on rent and utilities in New York, San Francisco, Boston, Denver, Austin and Chicago on a $65,000 salary.",
    excerpt: "Splitting a two-bedroom instead of renting a one-bedroom can free up thousands a year. Here is how much in six big cities on a $65,000 salary.",
    tags: ["Housing","Rent","Budgeting"],
    faq: [["How much do you save with a roommate?","On a $65,000 salary, between $2,292 and $8,928 a year in the six cities we compared, mostly from splitting rent and utilities."]],
    content: `
<p>For a single person, housing is usually the biggest cost, and sharing is the fastest way to cut it. We ran a $65,000 salary through the Cash Pedal lifestyle model in six cities, living alone versus sharing.</p>

<h2>Your share of rent, and what you keep</h2>
<p>Rent is your share for the neighborhood type the model picks; utilities are split too. The last column is how much more you'd have a year for dining, travel, fun and savings with one roommate.</p>
<table>
<thead><tr><th>City</th><th>Living alone</th><th>1 roommate</th><th>2 roommates</th><th>Extra per year (1 roommate)</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/new-york/new-york">New York, NY</a></td><td>$1,475</td><td>$925</td><td>$715</td><td>$7,752</td></tr>
<tr><td><a href="/cost-of-living/california/san-francisco">San Francisco, CA</a></td><td>$1,695</td><td>$1,080</td><td>$980</td><td>$8,928</td></tr>
<tr><td><a href="/cost-of-living/massachusetts/boston">Boston, MA</a></td><td>$1,385</td><td>$950</td><td>$770</td><td>$6,564</td></tr>
<tr><td><a href="/cost-of-living/colorado/denver">Denver, CO</a></td><td>$1,400</td><td>$1,015</td><td>$815</td><td>$5,412</td></tr>
<tr><td><a href="/cost-of-living/texas/austin">Austin, TX</a></td><td>$1,065</td><td>$935</td><td>$740</td><td>$2,292</td></tr>
<tr><td><a href="/cost-of-living/illinois/chicago">Chicago, IL</a></td><td>$915</td><td>$740</td><td>$550</td><td>$2,844</td></tr>
</tbody>
</table>

<h2>Is it worth it?</h2>
<ul>
  <li><strong>Early career:</strong> a roommate can turn a tight budget into one that saves for an emergency fund or a down payment.</li>
  <li><strong>Expensive cities:</strong> the savings are largest exactly where living alone is hardest.</li>
  <li><strong>Trade-offs:</strong> less privacy, shared costs and a co-signed lease.</li>
</ul>
<p>Try your own numbers in the <a href="/lifestyle">lifestyle calculator</a>: singles can compare living alone with one to three roommates.</p>
    `.trim(),
  },
  {
    slug: "child-care-cost-by-state",
    title: "How Much Does Child Care Cost? Every State Ranked (2027)",
    subtitle: "From $7,258 to $26,923 a year for one child",
    date: "2026-12-29",
    author: "Cash Pedal",
    readTime: "5 min read",
    description: "Center-based child care costs $7,258 to $26,923 a year for one child depending on the state. Every state ranked, for one and two children.",
    excerpt: "For many young families, child care costs as much as rent. Here is what center-based care costs for one and two children in every state.",
    tags: ["Family","Cost of Living","Data"],
    faq: [["How much does child care cost per year?","Between about $7,258 (Mississippi) and $26,923 (Washington D.C.) a year for one child in center-based care."],["Which state has the most expensive child care?","Washington D.C., at about $26,923 a year for one child."]],
    content: `
<p>Child care is often the largest cost for families with young children, and it varies more than almost anything else between states. These are annual costs of center-based care (MIT Living Wage estimates, blending toddler, preschool and school-age rates).</p>

<h2>Every state, most to least expensive</h2>
<table>
<thead><tr><th>State</th><th>1 child / year</th><th>2 children / year</th><th>Share of $100k income (1 child)</th></tr></thead>
<tbody>
<tr><td><a href="/cost-of-living/washington-d-c">Washington D.C.</a></td><td>$26,923</td><td>$50,375</td><td>27%</td></tr>
<tr><td><a href="/cost-of-living/massachusetts">Massachusetts</a></td><td>$23,448</td><td>$41,712</td><td>23%</td></tr>
<tr><td><a href="/cost-of-living/connecticut">Connecticut</a></td><td>$20,218</td><td>$36,644</td><td>20%</td></tr>
<tr><td><a href="/cost-of-living/vermont">Vermont</a></td><td>$19,315</td><td>$36,364</td><td>19%</td></tr>
<tr><td><a href="/cost-of-living/colorado">Colorado</a></td><td>$18,791</td><td>$35,327</td><td>19%</td></tr>
<tr><td><a href="/cost-of-living/new-jersey">New Jersey</a></td><td>$17,946</td><td>$35,892</td><td>18%</td></tr>
<tr><td><a href="/cost-of-living/oregon">Oregon</a></td><td>$17,558</td><td>$31,456</td><td>18%</td></tr>
<tr><td><a href="/cost-of-living/washington">Washington</a></td><td>$17,350</td><td>$34,701</td><td>17%</td></tr>
<tr><td><a href="/cost-of-living/minnesota">Minnesota</a></td><td>$17,341</td><td>$32,932</td><td>17%</td></tr>
<tr><td><a href="/cost-of-living/indiana">Indiana</a></td><td>$17,183</td><td>$30,639</td><td>17%</td></tr>
<tr><td><a href="/cost-of-living/rhode-island">Rhode Island</a></td><td>$16,875</td><td>$31,695</td><td>17%</td></tr>
<tr><td><a href="/cost-of-living/new-hampshire">New Hampshire</a></td><td>$16,711</td><td>$31,360</td><td>17%</td></tr>
<tr><td><a href="/cost-of-living/new-york">New York</a></td><td>$16,444</td><td>$31,830</td><td>16%</td></tr>
<tr><td><a href="/cost-of-living/alaska">Alaska</a></td><td>$16,443</td><td>$31,222</td><td>16%</td></tr>
<tr><td><a href="/cost-of-living/california">California</a></td><td>$15,617</td><td>$30,686</td><td>16%</td></tr>
<tr><td><a href="/cost-of-living/pennsylvania">Pennsylvania</a></td><td>$15,226</td><td>$28,598</td><td>15%</td></tr>
<tr><td><a href="/cost-of-living/maryland">Maryland</a></td><td>$14,878</td><td>$29,756</td><td>15%</td></tr>
<tr><td><a href="/cost-of-living/hawaii">Hawaii</a></td><td>$14,308</td><td>$28,615</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/ohio">Ohio</a></td><td>$14,287</td><td>$26,811</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/montana">Montana</a></td><td>$13,923</td><td>$25,822</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/nevada">Nevada</a></td><td>$13,725</td><td>$26,730</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/wisconsin">Wisconsin</a></td><td>$13,680</td><td>$27,360</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/illinois">Illinois</a></td><td>$13,646</td><td>$26,202</td><td>14%</td></tr>
<tr><td><a href="/cost-of-living/maine">Maine</a></td><td>$13,008</td><td>$25,254</td><td>13%</td></tr>
<tr><td><a href="/cost-of-living/missouri">Missouri</a></td><td>$12,563</td><td>$22,837</td><td>13%</td></tr>
<tr><td><a href="/cost-of-living/virginia">Virginia</a></td><td>$12,508</td><td>$25,096</td><td>13%</td></tr>
<tr><td><a href="/cost-of-living/nebraska">Nebraska</a></td><td>$12,286</td><td>$23,465</td><td>12%</td></tr>
<tr><td><a href="/cost-of-living/north-dakota">North Dakota</a></td><td>$11,743</td><td>$22,640</td><td>12%</td></tr>
<tr><td><a href="/cost-of-living/new-mexico">New Mexico</a></td><td>$11,647</td><td>$22,378</td><td>12%</td></tr>
<tr><td><a href="/cost-of-living/arizona">Arizona</a></td><td>$11,641</td><td>$23,282</td><td>12%</td></tr>
<tr><td><a href="/cost-of-living/utah">Utah</a></td><td>$10,995</td><td>$21,040</td><td>11%</td></tr>
<tr><td><a href="/cost-of-living/oklahoma">Oklahoma</a></td><td>$10,977</td><td>$21,955</td><td>11%</td></tr>
<tr><td><a href="/cost-of-living/north-carolina">North Carolina</a></td><td>$10,879</td><td>$19,507</td><td>11%</td></tr>
<tr><td><a href="/cost-of-living/florida">Florida</a></td><td>$10,747</td><td>$20,656</td><td>11%</td></tr>
<tr><td><a href="/cost-of-living/south-carolina">South Carolina</a></td><td>$10,394</td><td>$20,551</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/delaware">Delaware</a></td><td>$10,318</td><td>$21,151</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/michigan">Michigan</a></td><td>$9,989</td><td>$19,168</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/texas">Texas</a></td><td>$9,724</td><td>$19,178</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/west-virginia">West Virginia</a></td><td>$9,552</td><td>$19,336</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/idaho">Idaho</a></td><td>$9,523</td><td>$18,251</td><td>10%</td></tr>
<tr><td><a href="/cost-of-living/arkansas">Arkansas</a></td><td>$9,450</td><td>$18,384</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/wyoming">Wyoming</a></td><td>$9,319</td><td>$18,648</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/georgia">Georgia</a></td><td>$9,227</td><td>$18,095</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/south-dakota">South Dakota</a></td><td>$8,955</td><td>$17,318</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/kansas">Kansas</a></td><td>$8,931</td><td>$17,075</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/louisiana">Louisiana</a></td><td>$8,658</td><td>$17,065</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/iowa">Iowa</a></td><td>$8,568</td><td>$17,135</td><td>9%</td></tr>
<tr><td><a href="/cost-of-living/kentucky">Kentucky</a></td><td>$8,419</td><td>$16,837</td><td>8%</td></tr>
<tr><td><a href="/cost-of-living/tennessee">Tennessee</a></td><td>$8,128</td><td>$16,255</td><td>8%</td></tr>
<tr><td><a href="/cost-of-living/alabama">Alabama</a></td><td>$7,977</td><td>$15,463</td><td>8%</td></tr>
<tr><td><a href="/cost-of-living/mississippi">Mississippi</a></td><td>$7,258</td><td>$14,162</td><td>7%</td></tr>
</tbody>
</table>

<h2>Planning for it</h2>
<ul>
  <li><strong>Budget it like rent:</strong> it's a fixed monthly cost for several years.</li>
  <li><strong>Use tax-advantaged accounts:</strong> a dependent care FSA, if your employer offers one, lets you pay for care with pre-tax money.</li>
  <li><strong>School age is cheaper:</strong> before- and after-school care usually costs far less than full-time daycare.</li>
</ul>
<p>See how child care fits a full family budget in the <a href="/lifestyle">lifestyle calculator</a>, which prices daycare by your children's ages, or check <a href="/blog/salary-to-live-comfortably-family-of-four">what a family of four needs to live comfortably</a> in each state.</p>
    `.trim(),
  },
  {
    "slug": "car-ownership-cost-by-state-2027",
    "title": "The Cost of Owning a Car in Every State (2027 Ranking)",
    "subtitle": "Same car, same loan — up to $2,964 a year apart",
    "date": "2026-10-15",
    "author": "Cash Pedal",
    "readTime": "6 min read",
    "description": "The same $35,000 car costs $2,964 a year more to run in New York than in Idaho. See the monthly cost of owning a car in all 50 states and D.C.",
    "excerpt": "We priced the monthly running costs of the same $35,000 car in all 50 states and D.C. New York is the most expensive at $623 a month before the loan payment; Idaho is the cheapest at $376. Here is the full ranking.",
    "tags": [
      "Data",
      "Car Ownership",
      "Insurance"
    ],
    "content": `
<p>
  Ask how much a car costs and most people quote the sticker price or the monthly payment. But the payment is the same in every state — what changes is everything that comes after it: insurance, gas and registration. Those running costs decide how much car your income can really support.
</p>
<p>
  We ran the same $35,000 vehicle, driven 13,500 miles a year, through Cash Pedal's cost model for all 50 states and Washington D.C. The result: the identical car costs <strong>$2,964 more per year to run in New York than in Idaho</strong>.
</p>

<h2>Key findings</h2>
<ul>
  <li><strong>Most expensive:</strong> New York ($623/mo), Nevada ($619/mo), California ($613/mo), Florida ($606/mo), Colorado ($581/mo).</li>
  <li><strong>Least expensive:</strong> Idaho ($376/mo), North Dakota ($383/mo), Vermont ($385/mo), Ohio ($390/mo), Tennessee ($398/mo).</li>
  <li><strong>Insurance drives the gap.</strong> Premiums range from $133 to $379 a month for the same car — a bigger swing than gas and registration combined.</li>
  <li><strong>It changes the salary you need.</strong> Add the $664 loan payment (20% down, 48 months at 6.5% APR) and keep the total at 15% of income: you'd need about $102,961 in New York, but $83,201 in Idaho.</li>
</ul>

<h2>Full ranking: monthly running costs of a $35,000 car</h2>
<p>Running costs exclude the loan payment, which is the same everywhere. Maintenance is held constant at $95/month so the ranking isolates what your state controls.</p>
<table>
<thead><tr><th>#</th><th>State</th><th>Insurance</th><th>Gas</th><th>Registration</th><th>Total / month</th><th>Total / year</th></tr></thead>
<tbody>
<tr><td>1</td><td>New York</td><td>$371</td><td>$150</td><td>$7</td><td><strong>$623</strong></td><td>$7,476</td></tr>
<tr><td>2</td><td>Nevada</td><td>$325</td><td>$158</td><td>$41</td><td><strong>$619</strong></td><td>$7,428</td></tr>
<tr><td>3</td><td>California</td><td>$283</td><td>$192</td><td>$43</td><td><strong>$613</strong></td><td>$7,356</td></tr>
<tr><td>4</td><td>Florida</td><td>$379</td><td>$129</td><td>$3</td><td><strong>$606</strong></td><td>$7,272</td></tr>
<tr><td>5</td><td>Colorado</td><td>$288</td><td>$133</td><td>$65</td><td><strong>$581</strong></td><td>$6,972</td></tr>
<tr><td>6</td><td>Louisiana</td><td>$363</td><td>$117</td><td>$3</td><td><strong>$578</strong></td><td>$6,936</td></tr>
<tr><td>7</td><td>Connecticut</td><td>$246</td><td>$142</td><td>$63</td><td><strong>$546</strong></td><td>$6,552</td></tr>
<tr><td>8</td><td>Arizona</td><td>$242</td><td>$150</td><td>$52</td><td><strong>$539</strong></td><td>$6,468</td></tr>
<tr><td>9</td><td>Michigan</td><td>$283</td><td>$138</td><td>$22</td><td><strong>$538</strong></td><td>$6,456</td></tr>
<tr><td>10</td><td>New Jersey</td><td>$296</td><td>$138</td><td>$5</td><td><strong>$534</strong></td><td>$6,408</td></tr>
<tr><td>11</td><td>Rhode Island</td><td>$271</td><td>$142</td><td>$9</td><td><strong>$517</strong></td><td>$6,204</td></tr>
<tr><td>12</td><td>Washington D.C.</td><td>$258</td><td>$150</td><td>$7</td><td><strong>$510</strong></td><td>$6,120</td></tr>
<tr><td>13</td><td>Maryland</td><td>$275</td><td>$133</td><td>$7</td><td><strong>$510</strong></td><td>$6,120</td></tr>
<tr><td>14</td><td>Massachusetts</td><td>$188</td><td>$146</td><td>$81</td><td><strong>$510</strong></td><td>$6,120</td></tr>
<tr><td>15</td><td>Missouri</td><td>$233</td><td>$117</td><td>$61</td><td><strong>$506</strong></td><td>$6,072</td></tr>
<tr><td>16</td><td>Minnesota</td><td>$233</td><td>$133</td><td>$41</td><td><strong>$502</strong></td><td>$6,024</td></tr>
<tr><td>17</td><td>Virginia</td><td>$188</td><td>$129</td><td>$86</td><td><strong>$498</strong></td><td>$5,976</td></tr>
<tr><td>18</td><td>Delaware</td><td>$263</td><td>$129</td><td>$3</td><td><strong>$490</strong></td><td>$5,880</td></tr>
<tr><td>19</td><td>Kentucky</td><td>$238</td><td>$121</td><td>$34</td><td><strong>$488</strong></td><td>$5,856</td></tr>
<tr><td>20</td><td>Georgia</td><td>$263</td><td>$121</td><td>$2</td><td><strong>$481</strong></td><td>$5,772</td></tr>
<tr><td>21</td><td>Kansas</td><td>$221</td><td>$117</td><td>$44</td><td><strong>$477</strong></td><td>$5,724</td></tr>
<tr><td>22</td><td>Alaska</td><td>$217</td><td>$158</td><td>$4</td><td><strong>$474</strong></td><td>$5,688</td></tr>
<tr><td>23</td><td>Oklahoma</td><td>$254</td><td>$117</td><td>$8</td><td><strong>$474</strong></td><td>$5,688</td></tr>
<tr><td>24</td><td>Pennsylvania</td><td>$225</td><td>$142</td><td>$7</td><td><strong>$469</strong></td><td>$5,628</td></tr>
<tr><td>25</td><td>Montana</td><td>$217</td><td>$138</td><td>$18</td><td><strong>$468</strong></td><td>$5,616</td></tr>
<tr><td>26</td><td>Illinois</td><td>$217</td><td>$142</td><td>$13</td><td><strong>$467</strong></td><td>$5,604</td></tr>
<tr><td>27</td><td>Maine</td><td>$154</td><td>$138</td><td>$80</td><td><strong>$467</strong></td><td>$5,604</td></tr>
<tr><td>28</td><td>Texas</td><td>$246</td><td>$121</td><td>$5</td><td><strong>$467</strong></td><td>$5,604</td></tr>
<tr><td>29</td><td>New Hampshire</td><td>$167</td><td>$133</td><td>$63</td><td><strong>$458</strong></td><td>$5,496</td></tr>
<tr><td>30</td><td>Washington</td><td>$175</td><td>$167</td><td>$20</td><td><strong>$457</strong></td><td>$5,484</td></tr>
<tr><td>31</td><td>West Virginia</td><td>$196</td><td>$129</td><td>$35</td><td><strong>$455</strong></td><td>$5,460</td></tr>
<tr><td>32</td><td>Hawaii</td><td>$154</td><td>$196</td><td>$6</td><td><strong>$451</strong></td><td>$5,412</td></tr>
<tr><td>33</td><td>Oregon</td><td>$192</td><td>$158</td><td>$6</td><td><strong>$451</strong></td><td>$5,412</td></tr>
<tr><td>34</td><td>Nebraska</td><td>$217</td><td>$125</td><td>$3</td><td><strong>$440</strong></td><td>$5,280</td></tr>
<tr><td>35</td><td>South Carolina</td><td>$183</td><td>$121</td><td>$41</td><td><strong>$440</strong></td><td>$5,280</td></tr>
<tr><td>36</td><td>Arkansas</td><td>$221</td><td>$117</td><td>$2</td><td><strong>$435</strong></td><td>$5,220</td></tr>
<tr><td>37</td><td>Wyoming</td><td>$163</td><td>$129</td><td>$46</td><td><strong>$433</strong></td><td>$5,196</td></tr>
<tr><td>38</td><td>Mississippi</td><td>$163</td><td>$117</td><td>$54</td><td><strong>$429</strong></td><td>$5,148</td></tr>
<tr><td>39</td><td>Utah</td><td>$188</td><td>$142</td><td>$4</td><td><strong>$429</strong></td><td>$5,148</td></tr>
<tr><td>40</td><td>Iowa</td><td>$175</td><td>$125</td><td>$33</td><td><strong>$428</strong></td><td>$5,136</td></tr>
<tr><td>41</td><td>South Dakota</td><td>$204</td><td>$125</td><td>$3</td><td><strong>$427</strong></td><td>$5,124</td></tr>
<tr><td>42</td><td>New Mexico</td><td>$196</td><td>$125</td><td>$3</td><td><strong>$419</strong></td><td>$5,028</td></tr>
<tr><td>43</td><td>North Carolina</td><td>$167</td><td>$125</td><td>$32</td><td><strong>$419</strong></td><td>$5,028</td></tr>
<tr><td>44</td><td>Indiana</td><td>$154</td><td>$129</td><td>$39</td><td><strong>$417</strong></td><td>$5,004</td></tr>
<tr><td>45</td><td>Alabama</td><td>$196</td><td>$121</td><td>$4</td><td><strong>$416</strong></td><td>$4,992</td></tr>
<tr><td>46</td><td>Wisconsin</td><td>$175</td><td>$133</td><td>$8</td><td><strong>$411</strong></td><td>$4,932</td></tr>
<tr><td>47</td><td>Tennessee</td><td>$179</td><td>$121</td><td>$3</td><td><strong>$398</strong></td><td>$4,776</td></tr>
<tr><td>48</td><td>Ohio</td><td>$167</td><td>$125</td><td>$3</td><td><strong>$390</strong></td><td>$4,680</td></tr>
<tr><td>49</td><td>Vermont</td><td>$138</td><td>$142</td><td>$10</td><td><strong>$385</strong></td><td>$4,620</td></tr>
<tr><td>50</td><td>North Dakota</td><td>$163</td><td>$121</td><td>$4</td><td><strong>$383</strong></td><td>$4,596</td></tr>
<tr><td>51</td><td>Idaho</td><td>$133</td><td>$142</td><td>$6</td><td><strong>$376</strong></td><td>$4,512</td></tr>
</tbody>
</table>

<h2>What this means if you're shopping</h2>
<p>
  If you live near the top of this list, a "$664 a month" car is really closer to $1,287 a month. Budget from the all-in number, not the payment. Getting insurance quotes <em>before</em> you pick a car matters more in high-premium states, and in states with value-based registration fees, a cheaper car saves you every single year.
</p>
<p>
  Want your own numbers? The <a href="/affordability">Cash Pedal affordability calculator</a> detects your state and works out the most car your salary supports, and the <a href="/tco">true cost of ownership calculator</a> prices a specific make and model for your ZIP code. For quick answers, see our <a href="/guides">affordability guides by salary and car price</a>.
</p>

<h2>Methodology</h2>
<p>
  Insurance is modelled from 2025 state average full-coverage premiums (Bankrate/Quadrant) scaled to the vehicle's value; gas uses state average fuel prices at 28 MPG and 13,500 miles a year; registration applies each state's flat and value-based fees for a new $35,000 vehicle. Figures are estimates for comparison, not quotes — your premium depends on your driving record, credit and coverage.
</p>
  `
  },
  {
    "slug": "how-much-car-can-i-afford-by-salary",
    "title": "How Much Car Can I Afford? Real Numbers by Salary (2027)",
    "subtitle": "Why the \"payment you can afford\" is the wrong question",
    "date": "2026-10-15",
    "author": "Cash Pedal",
    "readTime": "7 min read",
    "description": "The car price you can afford on every salary from $40k to $200k, including gas, insurance, maintenance and registration \u2014 not just the payment.",
    "excerpt": "Most affordability rules only look at the loan payment. Once gas, insurance, maintenance and registration are included, a $75,000 salary comfortably supports a car of about $28,500 — here is the table for every income.",
    "tags": [
      "Affordability",
      "Guides",
      "Budgeting"
    ],
    "content": `
<p>
  "How much car can I afford?" is usually answered with a monthly payment: the dealer asks what you'd like to pay and works backwards. That skips the costs that arrive after you drive off — and they add up to hundreds of dollars a month.
</p>

<h2>The rule we use</h2>
<p>
  Keep <strong>total</strong> car costs — loan payment, gas, insurance, maintenance and registration — at a set share of your gross (pre-tax) income:
</p>
<ul>
  <li><strong>10% — conservative.</strong> This is the classic 20/4/10 rule: 20% down, a loan of 4 years or less, and total vehicle costs under 10% of income.</li>
  <li><strong>15% — comfortable.</strong> Our recommended budget for most households.</li>
  <li><strong>20% — stretch.</strong> Doable, but leaves little room for repairs, rate hikes or income changes.</li>
</ul>

<h2>Car price you can afford, by salary</h2>
<p>Assumes 20% down, a 48-month loan at 6.5% APR, 13,500 miles a year and national-average running costs. Click a salary for the full breakdown, including the best and worst states.</p>
<table>
<thead><tr><th>Salary</th><th>15% budget / month</th><th>Conservative (10%)</th><th>Comfortable (15%)</th><th>Stretch (20%)</th></tr></thead>
<tbody>
<tr><td><a href="/guides/how-much-car-can-i-afford-40000-salary">$40,000</a></td><td>$500</td><td>$1,500</td><td><strong>$10,500</strong></td><td>$18,000</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-50000-salary">$50,000</a></td><td>$625</td><td>$6,000</td><td><strong>$16,500</strong></td><td>$24,500</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-60000-salary">$60,000</a></td><td>$750</td><td>$10,500</td><td><strong>$21,000</strong></td><td>$31,000</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-75000-salary">$75,000</a></td><td>$938</td><td>$16,500</td><td><strong>$28,500</strong></td><td>$40,500</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-90000-salary">$90,000</a></td><td>$1,125</td><td>$21,000</td><td><strong>$36,000</strong></td><td>$50,000</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-100000-salary">$100,000</a></td><td>$1,250</td><td>$24,500</td><td><strong>$40,500</strong></td><td>$55,500</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-120000-salary">$120,000</a></td><td>$1,500</td><td>$31,000</td><td><strong>$50,000</strong></td><td>$67,000</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-150000-salary">$150,000</a></td><td>$1,875</td><td>$40,500</td><td><strong>$62,500</strong></td><td>$91,500</td></tr>
<tr><td><a href="/guides/how-much-car-can-i-afford-200000-salary">$200,000</a></td><td>$2,500</td><td>$55,500</td><td><strong>$91,500</strong></td><td>$135,500</td></tr>
</tbody>
</table>

<h2>Three things the table reveals</h2>
<h3>1. Running costs take a big bite at lower incomes</h3>
<p>
  On $50,000 a year, the comfortable budget is $625 a month — but around $311 of that is gone on gas, insurance and upkeep before you make a single payment. That's why the affordable price climbs slowly at first, then much faster as income rises.
</p>
<h3>2. New cars start above many comfortable budgets</h3>
<p>
  The cheapest new 2027 car in our catalog starts around $22,890. Below roughly $65,000 a year, a new car only fits the stretch budget — a 2–4-year-old used car is the smarter buy.
</p>
<h3>3. A longer loan is a costly way to "afford" more</h3>
<p>
  On $75,000, going from a 48- to a 72-month loan raises the comfortable price from $28,500 to $36,500 — and adds $2,988 in interest, while you owe more than the car is worth for longer.
</p>

<h2>Get your exact number</h2>
<p>
  Your state, ZIP code and the specific car change the answer a lot — insurance alone can vary by more than double between states. The free <a href="/affordability">Cash Pedal affordability calculator</a> uses your location and shows matching 2027 models; the <a href="/salary">salary calculator</a> works the other way, from a car's price to the income you need. Browse every income and price level in our <a href="/guides">affordability guides</a>.
</p>
  `
  },
  {
    "slug": "true-cost-of-72-month-car-loans",
    "title": "What a 72- or 84-Month Car Loan Really Costs You",
    "subtitle": "The lower payment is the most expensive option",
    "date": "2026-10-15",
    "author": "Cash Pedal",
    "readTime": "5 min read",
    "description": "A 72- or 84-month loan lowers the payment but adds thousands in interest and years underwater. The real cost of long car loans, with numbers.",
    "excerpt": "Stretching a $35,000 car loan from 48 to 84 months cuts the payment by $248 a month — and adds $3,053 in interest, even before rate markups for long terms. Here is the math.",
    "tags": [
      "Financing",
      "Loans"
    ],
    "content": `
<p>
  Long car loans have become the norm: 72- and even 84-month terms are now common at dealerships, because they make an expensive car look affordable. The monthly payment drops — but you pay for it in three ways.
</p>

<h2>The math on a $35,000 car</h2>
<p>20% down ($7,000), $28,000 financed at 6.5% APR:</p>
<table>
<thead><tr><th>Loan term</th><th>Monthly payment</th><th>Total interest</th><th>Extra interest vs 48 months</th></tr></thead>
<tbody>
<tr><td>36 months</td><td>$858</td><td>$2,894</td><td>−$979</td></tr>
<tr><td>48 months</td><td>$664</td><td>$3,873</td><td>—</td></tr>
<tr><td>60 months</td><td>$548</td><td>$4,871</td><td>+$998</td></tr>
<tr><td>72 months</td><td>$471</td><td>$5,889</td><td>+$2,016</td></tr>
<tr><td>84 months</td><td>$416</td><td>$6,926</td><td>+$3,053</td></tr>
</tbody>
</table>
<p>
  And that assumes the same rate for every term. In practice lenders charge more for longer loans, so the real gap is usually wider.
</p>

<h2>1. You pay more interest</h2>
<p>
  Going from 48 to 84 months saves $248 a month but costs $3,053 more in interest over the loan.
</p>

<h2>2. You're "underwater" for years</h2>
<p>
  New cars typically lose 20–30% of their value in the first two years. With a long loan, the balance falls more slowly than the car's value, so for much of the loan you owe more than you could sell it for. If the car is totalled or you need to sell, you pay the difference.
</p>

<h2>3. Payments outlast the warranty</h2>
<p>
  Most bumper-to-bumper warranties end at 3 years / 36,000 miles. On an 84-month loan you'd be making payments for four more years while also paying for repairs out of pocket.
</p>

<h2>When a longer loan can make sense</h2>
<ul>
  <li>You have a promotional rate (0–2.9%) and will invest the difference.</li>
  <li>You plan to pay extra each month and only use the long term as a safety net.</li>
</ul>

<h2>A better question to ask</h2>
<p>
  Instead of "what payment can I afford?", ask "what car can I afford on a 48-month loan?" — then keep the total cost, including gas, insurance and maintenance, under 15% of income. The <a href="/affordability">Cash Pedal affordability calculator</a> does exactly that, and the <a href="/tco-full">full cost calculator</a> shows the year-by-year interest and depreciation for any specific car. See also: <a href="/guides/salary-needed-for-35000-car">what salary you need for a $35,000 car</a>.
</p>
  `
  },
  {
    slug: 'your-budget-has-a-leak',
    title: 'Your Budget Has a Leak',
    subtitle: 'And it\'s been dripping for years',
    date: '2026-05-13',
    author: 'Noah',
    readTime: '5 min read',
    cover: '/assets/articles/budget-has-a-leak.png',
    description: 'Most budgets miss the irregular costs of owning a car. Why a gas price spike exposes the leak, and how to see your car\'s true cost.',
    excerpt:
      'We\'ve gotten good at tracking subscriptions and fixed bills. But there\'s an entire category of spending most budgets aren\'t built to handle — and a gas price spike is just the moment it becomes impossible to ignore.',
    tags: ['Budgeting', 'Car Ownership'],
    content: `
<p>
  We've gotten pretty good at tracking the obvious stuff.
</p>

<p>
  Netflix. Spotify. The gym membership we keep meaning to cancel. The financial wellness industry has spent the last decade training us to audit our recurring monthly bills — and for the most part, we listened. We know what we spend. Line by line, dollar by dollar.
</p>

<p>
  And yet, millions of households are getting blindsided right now by a spike in gas prices caused by a war thousands of miles away. Not because they're irresponsible. Because there's an entire <em>category</em> of spending that budgets aren't built to handle — and most of us have never been taught to see it.
</p>

<hr>

<h2>Two Kinds of Costs</h2>

<p>
  Most of what we spend money on falls into one of two predictable buckets.
</p>

<p>
  There's the <strong>one-time purchase</strong> — you buy the thing, it's done, you move on. And there's the <strong>fixed recurring cost</strong> — the subscription, the lease, the utility bill. These are easy to budget. They're visible, stable, and plannable.
</p>

<p>
  But then there's a third category. One that most budgeting frameworks quietly ignore.
</p>

<p>
  Call it <strong>variable ownership cost</strong> — the ongoing, unpredictable, often invisible financial obligation that comes with owning certain <em>classes</em> of things. Cars. Homes. Boats. Motorcycles. Recreational vehicles. These aren't products you buy once and forget, and they aren't subscriptions with a stable monthly fee. They're living, aging, depreciating systems that demand money from you on a schedule you don't control.
</p>

<p>
  Fuel prices fluctuate with geopolitical events. Repairs arrive without warning. Insurance premiums drift upward year over year. Tires wear out. Registration renews. Depreciation quietly erodes the asset's value whether you drive it or not. None of these costs appear on a single line in your bank statement. None of them are easy to predict. And almost none of them are factored into a typical household budget with any real accuracy.
</p>

<hr>

<h2>The Gas Pump as a Symptom</h2>

<p>
  Since the outbreak of conflict in the Middle East, oil prices surged more than 55% — one of the largest short-window spikes in recent memory. For American drivers, that translated into pump prices rising roughly 45% in a matter of months.
</p>

<p>
  The commentary has focused on the price shock itself — the geopolitics, the supply disruption, the downstream effect at the pump. All of that is real. But the reason it <em>hurts</em> isn't primarily the price of gasoline. It's that most households have no buffer left in their transportation budgets to absorb a variable cost spike of any kind.
</p>

<p>
  The average cost of owning and operating a new vehicle runs about $11,577 per year — roughly $965 a month. Personal finance experts recommend keeping total vehicle expenses under 10% of gross income. The median American car owner is already running 51% above that target.
</p>

<p>
  That's not a gas price problem. That's a total cost visibility problem. The gas spike is just the moment it becomes impossible to ignore.
</p>

<p>
  And cars are only one example. The same dynamic plays out with homeowners absorbing a sudden HVAC failure, a boat owner hit with an unexpected hull repair, a family that just discovered their home insurance premium jumped 30% at renewal. These aren't rare events. They're the predictable consequence of owning things that age, break, and operate in a world that changes.
</p>

<hr>

<h2>The Budgeting Gap Nobody Talks About</h2>

<p>
  We have good tools for the predictable stuff. But variable ownership costs don't fit neatly into a budgeting app category. They're too irregular to track as recurring expenses, too significant to ignore, and too complex to estimate without actually doing the math across every component.
</p>

<p>
  The result is that most people manage these costs <em>reactively</em> — they feel the pain at the pump, or when the repair bill arrives, or when the insurance renewal comes — but they never develop a clear picture of what a particular asset is actually costing them to own. Without that picture, you can't make good decisions: about whether to keep a vehicle or replace it, about how much buffer to hold, about whether you're getting real value from an asset or just endlessly servicing it.
</p>

<p>
  That visibility gap is what CashPedal was built around. Not as a budgeting gimmick or a way to tell people their car is too expensive — but because this specific category of cost, variable ownership cost, is the one place most financial tools simply don't go. And it's precisely the place that leaves people exposed when the world changes around them.
</p>

<p>
  The gas price spike will eventually ease. The underlying problem won't — not until people can see the full picture of what ownership actually costs them.
</p>
    `.trim(),
  },
  {
    slug: 'welcome-to-cash-pedal-blog',
    title: 'Welcome to the Cash Pedal Blog',
    date: '2026-05-02',
    excerpt:
      'Tips, guides, and straight talk on making smarter vehicle-buying decisions — without the dealership runaround.',
    tags: ['Announcement'],
    content: `
<p>
  Welcome to the Cash Pedal blog — your go-to source for no-nonsense advice on
  buying, financing, and owning a vehicle without leaving money on the table.
</p>

<h2>What we'll cover</h2>
<ul>
  <li>How to use our calculators to their full potential</li>
  <li>Real-world negotiation tactics that work at dealerships</li>
  <li>Financing mistakes that cost buyers thousands</li>
  <li>TCO breakdowns on popular vehicles</li>
  <li>When to buy new vs. used vs. lease</li>
</ul>

<h2>Who this is for</h2>
<p>
  Whether you're buying your first car or your fifth, our goal is the same:
  give you the numbers and the knowledge to walk in confident and drive out
  without regrets.
</p>

<p>Stay tuned — more posts are coming soon.</p>
    `.trim(),
  },
]
