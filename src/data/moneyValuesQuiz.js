// Money Values Assessment — question bank, spending categories and archetypes.
// Scored by src/utils/moneyValues.js (keep this file free of browser APIs so
// scripts/verify-money-values.mjs can import it from Node).
//
// The assessment is *inspired by* published personality and money-attitude
// research (Schwartz basic human values, Big Five openness/extraversion, and the
// Klontz money-script work on present vs. future orientation). It is a
// self-reflection tool, not a validated psychometric instrument.
//
// Question formats:
//   likert — 1 (strongly disagree) … 5 (strongly agree). Category weights are
//            earned in proportion to (answer − 1) / 4; dimension weights apply
//            in proportion to (answer − 3) / 2, so "neutral" moves nothing.
//   choice — pick one option; its weights and dims are applied in full.

// Bump when questions are added, removed or reordered: saved answers are
// stored by position, so the server rejects (and the page discards) answers
// recorded against a different version.
export const QUIZ_VERSION = 1

// ── Spending categories ────────────────────────────────────────────────────
// `discretionary` categories share the Lifestyle pillar. `car` is funded from
// Foundation (transport) and `security` is the Cushion pillar — both are driven
// through the lifestyle engine's priorities instead.
// `typicalShare` is the default split of discretionary spending before values
// are applied (rough shape of BLS Consumer Expenditure Survey discretionary
// categories, rounded; sums to 1 across discretionary categories).
// `unit` turns a monthly amount into something concrete.
export const CATEGORIES = [
  { key: 'travel',      emoji: '✈️', label: 'Travel & adventure',  discretionary: true, typicalShare: 0.18,
    blurb: 'Trips, getaways, new places.', unit: { cost: 650, per: 'year', label: 'weekend getaways a year' } },
  { key: 'dining',      emoji: '🍽️', label: 'Food & dining',      discretionary: true, typicalShare: 0.20,
    blurb: 'Restaurants, coffee, great ingredients.', unit: { cost: 28, per: 'month', label: 'meals out a month', perPerson: true } },
  { key: 'social',      emoji: '🥂', label: 'Friends & family',    discretionary: true, typicalShare: 0.10,
    blurb: 'Hosting, gifts, events, showing up.', unit: { per: 'year', label: 'a year for gifts and get-togethers' } },
  { key: 'hobbies',     emoji: '🎸', label: 'Hobbies & gear',      discretionary: true, typicalShare: 0.12,
    blurb: 'The things you do for the love of it.', unit: { per: 'year', label: 'a year for gear, games and passions' } },
  { key: 'health',      emoji: '💪', label: 'Health & fitness',    discretionary: true, typicalShare: 0.07,
    blurb: 'Gym, classes, wellness, good sleep.', unit: { cost: 30, per: 'month', label: 'classes or sessions a month' } },
  { key: 'style',       emoji: '👟', label: 'Style & appearance',  discretionary: true, typicalShare: 0.08,
    blurb: 'Clothes, grooming, how you show up.', unit: { per: 'year', label: 'a year on clothes and grooming' } },
  { key: 'home',        emoji: '🛋️', label: 'Home & comfort',     discretionary: true, typicalShare: 0.07,
    blurb: 'Furniture, upgrades, a space you love.', unit: { per: 'year', label: 'a year for home upgrades' } },
  { key: 'convenience', emoji: '⏱️', label: 'Convenience & time',  discretionary: true, typicalShare: 0.07,
    blurb: 'Paying to skip chores and waiting.', unit: { cost: 35, per: 'month', label: 'hours of chores handed off a month' } },
  { key: 'growth',      emoji: '📚', label: 'Learning & growth',   discretionary: true, typicalShare: 0.05,
    blurb: 'Courses, books, coaching, new skills.', unit: { cost: 45, per: 'month', label: 'books, courses or lessons a month' } },
  { key: 'giving',      emoji: '🤝', label: 'Giving & causes',     discretionary: true, typicalShare: 0.06,
    blurb: 'Charities and causes you believe in.', unit: { per: 'year', label: 'a year to causes you care about' } },
  { key: 'car',         emoji: '🚗', label: 'Cars & driving',      discretionary: false,
    blurb: 'A car you enjoy, not just one that runs.' },
  { key: 'security',    emoji: '🛟', label: 'Security & freedom',  discretionary: false,
    blurb: 'Savings, investing, options later.' },
]

export const CATEGORY_KEYS = CATEGORIES.map(c => c.key)

// ── Personality dimensions ─────────────────────────────────────────────────
// Score runs −1 … +1. Negative picks `neg`, positive picks `pos`.
export const DIMENSIONS = [
  { key: 'horizon',  neg: { letter: 'N', label: 'Now' },         pos: { letter: 'L', label: 'Later' },
    question: 'When does money feel best?' },
  { key: 'reward',   neg: { letter: 'E', label: 'Experiences' }, pos: { letter: 'T', label: 'Things' },
    question: 'What kind of spending lasts for you?' },
  { key: 'circle',   neg: { letter: 'S', label: 'Shared' },      pos: { letter: 'I', label: 'Independent' },
    question: 'Who is it for?' },
  { key: 'currency', neg: { letter: 'C', label: 'Convenience' }, pos: { letter: 'D', label: 'Do-it-yourself' },
    question: 'Do you spend money to save time, or time to save money?' },
]

// ── Questions ──────────────────────────────────────────────────────────────
export const LIKERT_LABELS = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']

export const QUESTIONS = [
  { type: 'likert', text: "I'd rather have a great story than a great new thing.",
    weights: { travel: 2 }, dims: { reward: -1.5 } },
  { type: 'choice', text: 'You get an unexpected $1,000. What feels best?', options: [
    { emoji: '✈️', label: 'Book a trip or concert', weights: { travel: 2 }, dims: { reward: -1, horizon: -1 } },
    { emoji: '🛋️', label: 'Upgrade something at home', weights: { home: 2 }, dims: { reward: 1 } },
    { emoji: '📈', label: 'Straight into savings or investing', weights: { security: 2 }, dims: { horizon: 1.5 } },
    { emoji: '🎁', label: 'Treat friends or family', weights: { social: 1.5, giving: 0.5 }, dims: { circle: -1 } },
  ] },
  { type: 'likert', text: 'Trying a new restaurant is one of my favorite ways to spend an evening.',
    weights: { dining: 2, social: 0.5 }, dims: { reward: -0.5 } },
  { type: 'likert', text: 'Coming home to a space I love matters more to me than most things I could buy.',
    weights: { home: 2 }, dims: { reward: 0.5 } },
  { type: 'choice', text: 'A free Saturday. Pick one.', options: [
    { emoji: '🏃', label: 'A long workout, hike or game', weights: { health: 2 } },
    { emoji: '🎨', label: 'A class, a museum or a deep-dive project', weights: { growth: 1.5, hobbies: 0.5 } },
    { emoji: '🥂', label: 'Brunch and wandering with friends', weights: { dining: 1, social: 1 }, dims: { circle: -1 } },
    { emoji: '🔧', label: 'Garage, kitchen or workshop time', weights: { hobbies: 1.5 }, dims: { currency: 1, circle: 0.5 } },
  ] },
  { type: 'likert', text: "I'll happily pay extra to skip a chore or a long wait.",
    weights: { convenience: 2 }, dims: { currency: -1.5 } },
  { type: 'likert', text: "I'd rather fix it, cook it or build it myself and keep the money.",
    weights: { security: 0.5 }, dims: { currency: 1.5 } },
  { type: 'likert', text: 'Feeling strong and healthy is worth real money to me.',
    weights: { health: 2 } },
  { type: 'choice', text: 'Which would bother you more?', options: [
    { emoji: '😞', label: 'Missing a trip with friends because money was tight', weights: { travel: 1, social: 1 }, dims: { horizon: -1, circle: -0.5 } },
    { emoji: '😰', label: 'Not having six months of expenses saved', weights: { security: 2 }, dims: { horizon: 1 } },
  ] },
  { type: 'likert', text: "I'm usually in the middle of learning something: a course, a book, a new skill.",
    weights: { growth: 2 }, dims: { horizon: 0.5 } },
  { type: 'likert', text: 'Picking out the perfect gift for someone makes me genuinely happy.',
    weights: { social: 2 }, dims: { circle: -1 } },
  { type: 'choice', text: 'Which is the better use of $150?', options: [
    { emoji: '🧹', label: 'A house cleaner for the month', weights: { convenience: 2 }, dims: { currency: -1.5 } },
    { emoji: '🍷', label: 'A really good dinner out', weights: { dining: 2 }, dims: { reward: -0.5 } },
    { emoji: '👟', label: 'New running shoes or a month at the gym', weights: { health: 2 } },
    { emoji: '💝', label: 'A donation to a cause you care about', weights: { giving: 2 }, dims: { circle: -0.5 } },
  ] },
  { type: 'likert', text: 'Supporting causes I believe in is part of who I am.',
    weights: { giving: 2 }, dims: { circle: -0.5 } },
  { type: 'likert', text: 'How I look and dress is part of how I express myself.',
    weights: { style: 2 }, dims: { reward: 0.5 } },
  { type: 'choice', text: 'Your dream upgrade:', options: [
    { emoji: '🚗', label: 'A newer, nicer car', weights: { car: 2 }, dims: { reward: 1 } },
    { emoji: '🧥', label: 'A full wardrobe refresh', weights: { style: 2 }, dims: { reward: 1 } },
    { emoji: '🖥️', label: 'A better setup for your hobby or work', weights: { hobbies: 1, growth: 0.5, home: 0.5 }, dims: { reward: 1, circle: 0.5 } },
    { emoji: '🗺️', label: "A trip somewhere you've never been", weights: { travel: 2 }, dims: { reward: -1 } },
  ] },
  { type: 'likert', text: "I have a hobby I'd happily spend more on if I could.",
    weights: { hobbies: 2 }, dims: { reward: 0.5 } },
  { type: 'likert', text: 'A car is more than a way to get around for me.',
    weights: { car: 2 }, dims: { reward: 0.5 } },
  { type: 'choice', text: 'Over the next five years, which matters more?', options: [
    { emoji: '🌅', label: 'Living fully right now', weights: { travel: 0.5, dining: 0.5 }, dims: { horizon: -1.5 } },
    { emoji: '🏗️', label: 'Building something for later', weights: { security: 1 }, dims: { horizon: 1.5 } },
  ] },
  { type: 'likert', text: 'Watching my savings grow satisfies me more than most purchases.',
    weights: { security: 2 }, dims: { horizon: 1.5 } },
  { type: 'likert', text: "Life is short. I'd rather enjoy money now than stockpile it.",
    weights: { travel: 0.5, dining: 0.5 }, dims: { horizon: -1.5 } },
  { type: 'choice', text: "When you're short on time, you usually…", options: [
    { emoji: '📦', label: 'Pay for delivery, rides or help', weights: { convenience: 2 }, dims: { currency: -1.5 } },
    { emoji: '🛠️', label: 'Cut back and do it yourself anyway', weights: { security: 0.5 }, dims: { currency: 1.5 } },
  ] },
  { type: 'likert', text: 'My best memories are with people, around a table or on a trip.',
    weights: { social: 1.5, dining: 0.5, travel: 0.5 }, dims: { circle: -1.5, reward: -0.5 } },
  { type: 'likert', text: 'I recharge best on my own, doing my own thing.',
    weights: { hobbies: 0.5, growth: 0.5 }, dims: { circle: 1.5 } },
  { type: 'choice', text: 'Which compliment would mean the most?', options: [
    { emoji: '✨', label: '"You always look great."', weights: { style: 2 } },
    { emoji: '🤲', label: '"You\'re so generous."', weights: { giving: 1.5, social: 0.5 }, dims: { circle: -0.5 } },
    { emoji: '🥳', label: '"You really know how to live."', weights: { travel: 1, dining: 1 }, dims: { horizon: -1 } },
    { emoji: '🧠', label: '"You\'ve got it all figured out."', weights: { security: 1, growth: 1 }, dims: { horizon: 1 } },
  ] },
  { type: 'likert', text: 'Being debt-free with enough saved to walk away from any job would mean more to me than a raise.',
    weights: { security: 2 }, dims: { horizon: 1 } },
  { type: 'likert', text: 'I buy quality once rather than cheap twice.',
    weights: { home: 0.5, style: 0.5, car: 0.5 }, dims: { reward: 1, currency: -0.5 } },
  { type: 'choice', text: 'Pick a splurge you would never regret.', options: [
    { emoji: '🎟️', label: 'Festival or concert tickets with friends', weights: { social: 1, travel: 1 }, dims: { reward: -1, circle: -1 } },
    { emoji: '🎮', label: 'Top-tier gear for your favorite hobby', weights: { hobbies: 2 }, dims: { reward: 1, circle: 0.5 } },
    { emoji: '🧘', label: 'A personal trainer or wellness retreat', weights: { health: 2 } },
    { emoji: '🎓', label: 'A course or certification', weights: { growth: 2 }, dims: { horizon: 0.5 } },
  ] },
  { type: 'choice', text: 'For you, a car is…', options: [
    { emoji: '🔑', label: 'A tool that should cost as little as possible', weights: { security: 0.5 }, dims: { currency: 0.5 } },
    { emoji: '🛡️', label: 'Something safe and reliable for the people I drive', weights: { car: 1, social: 0.5 } },
    { emoji: '🏁', label: 'Something I want to love driving', weights: { car: 2 }, dims: { reward: 0.5 } },
  ] },
  { type: 'likert', text: 'Hosting people at my place is one of my favorite things to do.',
    weights: { social: 1.5, home: 1 }, dims: { circle: -1 } },
  { type: 'likert', text: 'Paying for things that free up my time feels like money well spent.',
    weights: { convenience: 1.5 }, dims: { currency: -1 } },
]

// ── Archetypes (one per 4-letter code: horizon · reward · circle · currency) ──
export const ARCHETYPES = {
  NESC: { name: 'The Social Director', emoji: '🎉',
    summary: 'You spend to bring people together, and you pay for the logistics so you can enjoy the moment.',
    strength: 'People remember the nights you make happen.',
    watchOut: 'Convenience costs add up quietly. Set a ceiling on delivery and rides so they don\'t crowd out the gatherings.' },
  NESD: { name: 'The Adventure Organizer', emoji: '🏕️',
    summary: 'Road trips, potlucks, group plans. You get rich experiences out of every dollar by doing the legwork yourself.',
    strength: 'You stretch money further than almost anyone.',
    watchOut: 'Saying yes to every plan adds up. Automate savings first so fun money is the leftover, not the default.' },
  NEIC: { name: 'The Jet-Setter', emoji: '🛫',
    summary: 'You collect places and moments for yourself, and you happily pay to make them smooth.',
    strength: 'You know what you love and you go get it.',
    watchOut: 'Experiences fade from your balance sheet. Pair every big trip with a matching transfer to savings.' },
  NEID: { name: 'The Explorer', emoji: '🧭',
    summary: 'You follow your curiosity on your own terms, scrappy and resourceful, spending on experiences rather than stuff.',
    strength: 'You need less money than most people to feel rich.',
    watchOut: 'Living for now can leave the future unfunded. A small automatic investment keeps your freedom going.' },
  NTSC: { name: 'The Entertainer', emoji: '🥂',
    summary: 'A beautiful home, great food on the table and nice things to share. You invest in the setting for good times.',
    strength: 'You make spaces where people want to be.',
    watchOut: 'Lifestyle creep hides in upgrades. Decide your top two upgrade categories and let the rest wait.' },
  NTSD: { name: 'The Nest Builder', emoji: '🪺',
    summary: 'You pour yourself into a home and the people in it, building and fixing rather than buying finished.',
    strength: 'Your projects add real value over time.',
    watchOut: 'Project costs creep. Budget each project up front and pad it by 20%.' },
  NTIC: { name: 'The Connoisseur', emoji: '🍸',
    summary: 'You know quality when you see it and you buy the version that makes daily life better.',
    strength: 'Your purchases last and you rarely regret them.',
    watchOut: '"Worth it" can become everything. Keep a cut list of categories where good enough really is good enough.' },
  NTID: { name: 'The Tinkerer', emoji: '🛠️',
    summary: 'Gear, tools and hobbies you go deep on. You enjoy owning great things and learning to use them yourself.',
    strength: 'Your hobbies often become skills, and sometimes income.',
    watchOut: 'Gear can beat out time spent using it. Try a "use it before you upgrade it" rule.' },
  LESC: { name: 'The Memory Maker', emoji: '📸',
    summary: 'You plan ahead for the big shared moments (family trips, milestones) and pay so they run smoothly.',
    strength: 'You fund what matters before it\'s urgent.',
    watchOut: 'Big planned events can still blow up. Give each one its own savings bucket.' },
  LESD: { name: 'The Tradition Keeper', emoji: '🕯️',
    summary: 'Steady, thoughtful and people-first. You save patiently for experiences with the people you love.',
    strength: 'Your consistency compounds, in money and in relationships.',
    watchOut: 'You may underspend on yourself. Give yourself a small personal fun budget, no questions asked.' },
  LEIC: { name: 'The Freedom Seeker', emoji: '🦅',
    summary: 'Your end goal is options: time, flexibility and the ability to say no. You buy back time where it counts.',
    strength: 'You think in years, not months.',
    watchOut: 'Don\'t postpone every joy. Pick one experience a year that you fund guilt-free.' },
  LEID: { name: 'The Minimalist', emoji: '🍃',
    summary: 'You want few things, rich experiences and a big margin, and you\'re happy doing it yourself to get there.',
    strength: 'Your savings rate can be exceptional.',
    watchOut: 'Frugality can turn into deprivation. Name the one or two things you spend on extravagantly.' },
  LTSC: { name: 'The Provider', emoji: '🏡',
    summary: 'You build long-term comfort for your household: a solid home, a reliable car, and help where it saves time.',
    strength: 'People around you feel secure.',
    watchOut: 'Providing for everyone can leave nothing for you. Keep a line item that is just yours.' },
  LTSD: { name: 'The Homesteader', emoji: '🌾',
    summary: 'Practical, patient and handy. You build lasting value for your people with your own hands.',
    strength: 'You turn time and skill into real assets.',
    watchOut: 'Not everything is worth your time. Outsource the jobs that cost you the most hours for the least savings.' },
  LTIC: { name: 'The Curator', emoji: '🗝️',
    summary: 'Buy-it-for-life is your motto. You plan for the few excellent things you\'ll own for years.',
    strength: 'Your cost per use is low, even when the price isn\'t.',
    watchOut: 'Waiting for perfect can mean overpaying. Set a price ceiling before you shop.' },
  LTID: { name: 'The Optimizer', emoji: '📊',
    summary: 'You research, compare, do it yourself and invest the difference. Every dollar has a job.',
    strength: 'You rarely waste money.',
    watchOut: 'Optimizing everything is exhausting. Pick categories where you stop counting and just enjoy.' },
}
