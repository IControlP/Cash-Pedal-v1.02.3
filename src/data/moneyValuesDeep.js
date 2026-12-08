// Money Values "deep dive": an optional second set of subtler questions
// asked after the core results. Scored by src/utils/moneyValues.js (keep this
// file free of browser APIs so it stays importable from Node).
//
// Where the core 30 ask what people value, these come at it sideways, which is
// harder to answer "aspirationally":
//   • behavioral recall — a purchase you were glad of, one you regret
//   • forced trade-offs — what you'd cut first, what you'd protect
//   • money beliefs — four belief patterns inspired by the money-script
//     research of Klontz et al. (avoidance, worship, status, vigilance); the
//     wording here is our own, not the published inventory
//   • pain of paying — inspired by the tightwad–spendthrift research of
//     Rick, Cryder & Loewenstein (2008); again our own wording
//   • fixed-cost preferences — housing, commute, ownership, car and groceries,
//     which tune the budget and the listing searches on the results page
// It is a self-reflection tool, not a validated psychometric instrument.
//
// Item fields (on a likert item or a choice option):
//   weights — spending-category weights, as in the core quiz. Negative weights
//             are allowed here (e.g. a regret lowers that category's score).
//   dims    — personality-dimension weights, as in the core quiz.
//   mind    — money-belief weights (keys of MINDSETS).
//   style   — pain of paying: negative = tightwad, positive = spendthrift.
//   trigger — (choice only) the overspending trigger this option names.
//   pref    — (choice only) fixed-cost preferences this option sets.
//   prefIfAgree — (likert only) preferences set when the answer is Agree or
//             Strongly agree.
// Likert scaling matches the core quiz: weights/mind earn (answer − 1) / 4,
// dims/style move by (answer − 3) / 2.

// Bump when deep questions are added, removed or reordered. Stored deep
// answers from another version are ignored (the core result still stands).
export const DEEP_VERSION = 1

export const MINDSETS = {
  vigilance: { emoji: '🛡️', name: 'The Guardian',
    summary: "You watch your money closely and feel safest with a buffer. That's a real strength.",
    tip: 'Give yourself a guilt-free amount each month that needs no justification, so careful never turns into anxious.' },
  avoidance: { emoji: '🙈', name: 'The Avoider',
    summary: 'Money can feel stressful, so it\'s easier not to look. Plenty of people feel this way.',
    tip: 'Automate the essentials (savings, bills) and book one 10-minute money check-in a week. Small and regular beats big and dreaded.' },
  status: { emoji: '🪞', name: 'The Signaler',
    summary: 'What you buy is partly about how it looks to others, so comparison can quietly set your budget.',
    tip: 'Before a big purchase, ask: would I still want this if nobody ever saw it? Spend big where the answer is yes.' },
  worship: { emoji: '🎯', name: 'The Striver',
    summary: 'You tend to believe more money would fix most problems, which drives you but can keep the finish line moving.',
    tip: 'Write down what "enough" looks like for you. Then let raises go to your love list and your savings, not to everything.' },
}
export const MINDSET_KEYS = Object.keys(MINDSETS)

// Pain of paying, −1 (tightwad) … +1 (spendthrift).
export const SPENDING_STYLES = [
  { max: -0.35, key: 'tightwad', name: 'Careful spender',
    summary: 'Spending stings, even on things you can afford. You rarely overspend, but you may underspend on what you love.',
    tip: 'Your love-list amounts are permission, not a limit. Treat them like a bill you pay to yourself.' },
  { max: 0.35, key: 'balanced', name: 'Balanced spender',
    summary: 'You feel the cost without being ruled by it. Most of your money mistakes are about where, not how much.',
    tip: 'Keep doing what works, and point any slack at your love list.' },
  { max: Infinity, key: 'spendthrift', name: 'Free spender',
    summary: "Spending comes easily, and it's easy for money to leak into things you don't care about.",
    tip: 'Move your savings out on payday so what is left is safe to spend, and add a 48-hour pause before unplanned buys.' },
]

export const TRIGGERS = {
  stress:  { label: 'when you\'re stressed or tired', tip: 'Keep a no-spend list of things that actually help on hard days (a walk, a call, a nap).' },
  bored:   { label: 'when you\'re bored or scrolling', tip: 'Delete saved cards from shopping apps; the extra step is often enough.' },
  social:  { label: 'when you\'re out with friends', tip: 'Decide your number before you go out, and suggest the plan sometimes so you pick the price.' },
  deals:   { label: 'when there\'s a sale or a deal', tip: 'A deal on something you didn\'t plan to buy isn\'t a saving. Keep a wish list and buy only from it.' },
  reward:  { label: 'when you\'re celebrating or treating yourself', tip: 'Give treats their own line in your budget so celebrating never feels like failing.' },
}

// Fixed-cost preferences (set by choice options; these are the defaults).
export const DEFAULT_PREFS = {
  housing: 'balanced',   // location | space | amenities | value | balanced
  commute: 30,           // max one-way minutes accepted for cheaper rent
  own: false,            // home ownership is a strong personal goal
  carAge: 'used',        // new | newer | used | cheapest | none
  groceries: 'mixed',    // basic | mixed | premium | outside
}

export const DEEP_QUESTIONS = [
  { type: 'choice', text: 'Think of the last thing over $100 you were really glad you bought. It was closest to…', options: [
    { emoji: '🎟️', label: 'A trip, show or experience', weights: { travel: 1.5, social: 0.5 }, dims: { reward: -1 } },
    { emoji: '🛋️', label: 'Something for my home', weights: { home: 2 }, dims: { reward: 1 } },
    { emoji: '🎸', label: 'Gear for a hobby', weights: { hobbies: 2 }, dims: { reward: 1 } },
    { emoji: '👟', label: 'Clothes, shoes or grooming', weights: { style: 2 } },
    { emoji: '🎁', label: 'Something for someone else', weights: { social: 1.5, giving: 0.5 }, dims: { circle: -1 } },
    { emoji: '🤷', label: "I can't remember spending $100 on myself", weights: { security: 1 }, style: -1, mind: { vigilance: 1 } },
  ] },
  { type: 'choice', text: 'And a purchase from the last year you quietly regret?', options: [
    { emoji: '🥡', label: 'Too much takeout or delivery', weights: { convenience: -1, dining: -0.5 } },
    { emoji: '🛍️', label: 'Clothes or stuff I barely used', weights: { style: -1 } },
    { emoji: '📱', label: 'A gadget or subscription', weights: { hobbies: -1 } },
    { emoji: '🚗', label: 'Something car-related', weights: { car: -1 } },
    { emoji: '😌', label: 'Nothing really comes to mind', style: -0.5 },
  ] },
  { type: 'likert', text: 'Paying for something gives me a small pinch, even when I can easily afford it.',
    style: -1.5, mind: { vigilance: 0.5 } },
  { type: 'likert', text: "I sometimes buy things and realize later that I didn't really want them.",
    style: 1.5 },
  { type: 'likert', text: "When money is tight, I'd rather not look at my bank balance.",
    mind: { avoidance: 2 } },
  { type: 'likert', text: 'I check my accounts more often than most people I know.',
    mind: { vigilance: 2 }, weights: { security: 0.5 } },
  { type: 'likert', text: 'If I earned 30% more, most of my money worries would go away.',
    mind: { worship: 2 }, dims: { horizon: -0.5 } },
  { type: 'likert', text: 'I notice what the people around me drive, wear and where they live.',
    mind: { status: 2 }, weights: { style: 0.5, car: 0.5 } },
  { type: 'choice', text: 'When do you most often spend more than you planned?', options: [
    { emoji: '😮‍💨', label: 'When I\'m stressed or tired', trigger: 'stress', style: 0.5, weights: { convenience: 0.5 } },
    { emoji: '📲', label: 'When I\'m bored or scrolling', trigger: 'bored', style: 0.5 },
    { emoji: '🍻', label: 'When I\'m out with friends', trigger: 'social', weights: { social: 0.5, dining: 0.5 }, dims: { circle: -0.5 } },
    { emoji: '🏷️', label: "When there's a sale or a deal", trigger: 'deals', style: 0.5 },
    { emoji: '🎉', label: 'When I\'m celebrating or treating myself', trigger: 'reward', dims: { horizon: -0.5 } },
    { emoji: '🧊', label: 'It rarely happens', style: -1 },
  ] },
  { type: 'choice', text: 'A friend suggests a $300 weekend away next month. You…', options: [
    { emoji: '🙌', label: 'Say yes right away', weights: { travel: 1, social: 1 }, style: 1, dims: { horizon: -1, circle: -1 } },
    { emoji: '⚖️', label: 'Say yes and cut back somewhere else', weights: { travel: 1, social: 0.5 }, dims: { circle: -0.5 } },
    { emoji: '🏕️', label: 'Suggest a cheaper version', weights: { social: 0.5 }, dims: { currency: 1 } },
    { emoji: '🙅', label: 'Pass. That money has a job', weights: { security: 1 }, dims: { horizon: 1, circle: 0.5 } },
  ] },
  { type: 'choice', text: 'Same rent. Which apartment do you take?', options: [
    { emoji: '🚶', label: 'Smaller, in a walkable area near restaurants', weights: { dining: 0.5, social: 0.5 }, pref: { housing: 'location' } },
    { emoji: '🏡', label: 'Bigger, with more space, further out', weights: { home: 1 }, pref: { housing: 'space' } },
    { emoji: '🏊', label: 'Newer building with a gym and in-unit laundry', weights: { convenience: 1, health: 0.5 }, pref: { housing: 'amenities' } },
    { emoji: '💰', label: 'The cheapest decent one. I\'ll bank the difference', weights: { security: 1 }, pref: { housing: 'value' } },
  ] },
  { type: 'choice', text: 'To save on rent, the longest commute you\'d accept each way is…', options: [
    { emoji: '⚡', label: '15 minutes', weights: { convenience: 1 }, dims: { currency: -0.5 }, pref: { commute: 15 } },
    { emoji: '🚌', label: '30 minutes', pref: { commute: 30 } },
    { emoji: '🛣️', label: '45 minutes', weights: { security: 0.5 }, pref: { commute: 45 } },
    { emoji: '🗺️', label: 'An hour or more', weights: { security: 0.5 }, dims: { currency: 0.5 }, pref: { commute: 60 } },
  ] },
  { type: 'likert', text: 'Owning a home is a big part of what "making it" looks like to me.',
    weights: { home: 1, security: 0.5 }, dims: { horizon: 0.5 }, mind: { status: 0.5 }, prefIfAgree: { own: true } },
  { type: 'choice', text: 'Your next car will most likely be…', options: [
    { emoji: '✨', label: 'Brand new', weights: { car: 1.5 }, dims: { reward: 0.5 }, pref: { carAge: 'new' } },
    { emoji: '🔑', label: 'A newer used or certified pre-owned car', weights: { car: 1 }, pref: { carAge: 'newer' } },
    { emoji: '🔧', label: 'A reliable used car a few years old', pref: { carAge: 'used' } },
    { emoji: '🪙', label: 'The cheapest car that runs well', weights: { security: 0.5 }, dims: { currency: 0.5 }, pref: { carAge: 'cheapest' } },
    { emoji: '🚲', label: "No car. I'll walk, bike or take transit", weights: { car: -1 }, pref: { carAge: 'none' } },
  ] },
  { type: 'choice', text: 'Your usual grocery cart looks most like…', options: [
    { emoji: '🏷️', label: 'Store brands and whatever is on sale', weights: { security: 0.5 }, dims: { currency: 1 }, pref: { groceries: 'basic' } },
    { emoji: '🛒', label: 'A mix of basics and a few nice things', pref: { groceries: 'mixed' } },
    { emoji: '🥑', label: 'Quality, organic or specialty foods', weights: { dining: 1, health: 0.5 }, pref: { groceries: 'premium' } },
    { emoji: '🥡', label: 'Not much. We mostly eat out or order in', weights: { dining: 1, convenience: 1 }, dims: { currency: -1 }, pref: { groceries: 'outside' } },
  ] },
  { type: 'choice', text: 'Your income drops 20% tomorrow. What goes first?', options: [
    { emoji: '🍽️', label: 'Eating out', weights: { dining: -1 } },
    { emoji: '✈️', label: 'Trips', weights: { travel: -1 } },
    { emoji: '🛍️', label: 'Shopping for clothes and things', weights: { style: -1 } },
    { emoji: '📦', label: 'Delivery, subscriptions and conveniences', weights: { convenience: -1 } },
    { emoji: '🎮', label: 'Hobby spending', weights: { hobbies: -1 } },
  ] },
  { type: 'choice', text: '…and what would you protect no matter what?', options: [
    { emoji: '💪', label: 'My health and fitness', weights: { health: 2 } },
    { emoji: '🥂', label: 'Time and meals with friends and family', weights: { social: 1.5, dining: 0.5 }, dims: { circle: -1 } },
    { emoji: '✈️', label: 'At least one trip a year', weights: { travel: 2 } },
    { emoji: '🎸', label: 'My main hobby', weights: { hobbies: 2 } },
    { emoji: '🤝', label: 'What I give to causes and people', weights: { giving: 2 } },
    { emoji: '🛟', label: 'My savings rate', weights: { security: 2 }, dims: { horizon: 1 } },
  ] },
  { type: 'likert', text: "I've bought something mainly because of how it would look to other people.",
    mind: { status: 2 }, weights: { style: 0.5 }, style: 0.5 },
  { type: 'likert', text: 'Talking about money with my partner, family or friends makes me uncomfortable.',
    mind: { avoidance: 1.5 } },
  { type: 'likert', text: "I'd feel uneasy with less than six months of expenses saved, even with a steady job.",
    mind: { vigilance: 1.5 }, weights: { security: 1 }, dims: { horizon: 0.5 } },
  { type: 'choice', text: "There's a $40/month subscription you hardly use. You…", options: [
    { emoji: '✂️', label: 'Cancel it today', mind: { vigilance: 1 }, style: -0.5 },
    { emoji: '🔁', label: 'Keep meaning to cancel it', mind: { avoidance: 1.5 } },
    { emoji: '🤔', label: 'Keep it. I might use it', style: 1, weights: { convenience: 0.5 } },
    { emoji: '🚫', label: 'I never signed up for it in the first place', style: -1, weights: { security: 0.5 } },
  ] },
  { type: 'likert', text: 'When I get a raise, my spending usually rises to match it.',
    style: 1, dims: { horizon: -0.5 }, mind: { worship: 0.5 } },
  { type: 'likert', text: "I'd rather spend money on the people I love than on myself.",
    weights: { social: 1, giving: 1 }, dims: { circle: -1 } },
  { type: 'likert', text: 'Having nicer things than I grew up with matters to me.',
    mind: { status: 1, worship: 1 }, weights: { home: 0.5, car: 0.5, style: 0.5 }, dims: { reward: 0.5 } },
  { type: 'likert', text: "I'll spend an hour to save $25.",
    dims: { currency: 1.5 }, style: -0.5, weights: { convenience: -0.5 } },
]
