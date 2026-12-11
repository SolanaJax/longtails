// How Longtails talks. Every line a person reads follows this.
//
// - Sounds like someone who holds memecoins wrote it. Short. Says the thing. A bit cheeky
//   where it fits, never try-hard.
// - Crypto words people really use are fine where they are the natural word: gm, bag, dip,
//   pump, rug, dev. Not in every line.
// - The pet talks in first person, but only in its speech bubble ("gm. I'm up 12% today.").
//   Labels, the check-up, errors and money steps are plain and exact.
// - Nobody strokes, pets, cuddles or hugs a coin. No baby talk, no "Oops", "Uh oh", "Let's",
//   "journey" or "Stay tuned". One exclamation mark at most. No em dashes.
// - Money lines stay calm and exact: the amount, what you get, what it costs, what can go
//   wrong. No jokes in a confirm step or an error.
// - Never promise a price move, and never say what to do with money: no "buy now", "sell now"
//   or "wait". A pet says how it feels ("I'm hungry."). Where a reason shows, it says both
//   sides: "Down 22% today, so a meal buys more coins. It can still fall further."
// - Simple English, sentence case, numbers kept exact.

// Only the keyless public Coingecko API is slow on purpose, so only that plan gets the excuse.
export const isSlowPlan = (plan) => plan === 'public'

export const MOOD_WORDS = {
  ecstatic: 'Pumping',
  happy: 'Happy',
  calm: 'Calm',
  worried: 'Worried',
  sad: 'Sad',
  devastated: 'Wrecked'
}

export const STAGE_WORDS = {
  egg: 'Egg',
  baby: 'Baby',
  kid: 'Kid',
  adult: 'Adult',
  elder: 'Elder',
  ghost: 'Ghost'
}

// The guess: how a coin moves by tomorrow.
export const GUESS_QUESTION = 'Up, flat or down by tomorrow?'

// Under the three guess buttons.
export const GUESS_LINE = 'Nobody can know tomorrow. That is the point.'

// The three guess buttons.
export const GUESS_WORDS = {
  up: 'Up',
  flat: 'Flat',
  down: 'Down'
}

// The old name, kept for the screens that still import it.
export const FEELING_WORDS = GUESS_WORDS

// What each button covers, with the line (GUESS_LINE_PERCENT in game/rules.js).
export const guessBucketsWords = (line) => {
  return `Up: +${ line }% or more. Flat: less than ${ line }% either way. Down: -${ line }% or more.`
}

// What a right guess pays, on each button: "Pays 2".
export const guessPayWords = (pay) => `Pays ${ pay }`

// Under the buttons: the rule and the pay in one go (GUESS_PAY_LINE in game/rules.js).
export const guessRuleWords = ({ line, pay }) => {
  return `Up means it rises ${ line }% or more in 24 hours, down that it falls ${ line }% or ` +
    `more, flat anything in between. A right guess pays ${ pay } treats.`
}

export const VERDICT_WORDS = {
  good: 'Good',
  watch: 'Watch',
  bad: 'Bad',
  unknown: 'Not known',
  info: ''
}

// The chip of a tokenized asset, by what it tracks (`rwa.type`). TOKENIZED_WORD is for one whose
// type is not known.
export const TOKENIZED_WORDS = {
  stock: 'Tokenized stock',
  etf: 'Tokenized fund',
  commodity: 'Tokenized commodity'
}

export const TOKENIZED_WORD = 'Tokenized asset'

export const APPETITE_WORDS = {
  hungry: 'Hungry',
  peckish: 'Peckish',
  full: 'Full',
  sick: 'Off its food',
  none: 'Not eating'
}

// The main button under the pet's ask, one per need.
export const NEED_ACTIONS = {
  greet: 'gm',
  comfort: 'I\'m here',
  celebrate: 'Nice',
  checkup: 'Check-up',
  read: 'Read it',
  rest: 'Let it nap',
  farewell: 'Lay to rest',
  feed: 'Feed',
  meal: 'Feed',
  skip: 'Skip this one',
  gift: 'Trim'
}

// What the pet says back once a need is answered.
export const NEED_THANKS = {
  greet: 'gm.',
  comfort: 'Thanks for sticking around.',
  celebrate: 'Up only, for today anyway.',
  checkup: 'Thanks for checking on me.',
  read: 'Now you know.',
  rest: 'Zzz.',
  farewell: 'Bye. It was a ride.',
  feed: 'Fed.',
  meal: 'Meal done.',
  skip: 'Skipped. Streak kept.',
  gift: 'Trimmed.'
}

// Sizes on the feed panel. The amounts come from FEED_AMOUNTS_USD in pet/meals.js.
export const FEED_SIZE_WORDS = {
  1: 'Snack',
  5: 'Meal',
  20: 'Feast'
}
