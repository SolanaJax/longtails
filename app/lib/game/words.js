import { formatPercent, formatPrice, formatUsd, plural } from '@/app/lib/format'
import { GUESS_WORDS } from '@/app/lib/words'

// The game's own lines: a settled guess, the next thing to do and tomorrow's promises. The
// rules in game/ fill in the numbers. Plain, short, never about what to do with money.

// What the move was measured over: from the price at the guess, or the last 24 hours for a
// guess saved without a price.
const SINCE_WORDS = { guess: 'since your guess', day: 'in the last 24 hours' }

const MOVES = [
  { isMatch: (move) => move === null, text: () => null },
  { isMatch: (move) => Math.abs(move) < 0.05, text: () => 'did not move' },
  { isMatch: (move) => move > 0, text: (move) => `rose ${ formatPercent(move) }` },
  { isMatch: () => true, text: (move) => `fell ${ formatPercent(-move) }` }
]

const movedOf = (move, since) => {
  const moved = MOVES.find((row) => row.isMatch(move)).text(move)

  return `${ moved } ${ SINCE_WORDS[since] ?? SINCE_WORDS.guess }`
}

// What each outcome covers, said after the move so the two can be checked against each other.
const OUTCOME_RULES = {
  up: (line) => `${ line }% or more up`,
  flat: (line) => `under ${ line }% either way`,
  down: (line) => `${ line }% or more down`
}

/**
 * "You said up. POND rose 5% since your guess. Flat: under 7% either way." The guess, the move
 * and what it was measured over, what it counts as and why, with `line` the coin's guess band
 * in percent, saved with the guess (GUESS_LINE_PERCENT for a guess saved before bands).
 * `since` is 'guess' (the default) or 'day' for a guess saved without a price: "POND rose 5% in
 * the last 24 hours."
 * @param {{ choice: string, name: string, move: number, outcome: string, line: number,
 *   since?: 'guess'|'day' }} guess
 */
export const guessLineOf = ({ choice, name, move, outcome, line, since = 'guess' }) => {
  return `You said ${ GUESS_WORDS[choice].toLowerCase() }. ${ name } ${ movedOf(move, since) }. ` +
    `${ GUESS_WORDS[outcome] }: ${ OUTCOME_RULES[outcome](line) }.`
}

/**
 * Under the buttons, the rule and the pay: "Up means it rises 7% or more from your guess to
 * when it settles, 20 hours or more later. Down means it falls 7% or more, flat anything in
 * between. A right guess pays 2 treats."
 * @param {{ line: number, pay: number }} rule
 */
export const guessRuleLineOf = ({ line, pay }) => {
  return `Up means it rises ${ line }% or more from your guess to when it settles, 20 hours or ` +
    `more later. Down means it falls ${ line }% or more, flat anything in between. A right ` +
    `guess pays ${ pay } treats.`
}

/**
 * The pet's own guess band, said with what it comes from: "POND usually moves about 6% a day.
 * Flat: under 4% either way." With no usual move known: "POND's usual day is not known yet.
 * Flat: under 7% either way."
 * @param {{ name: string, usual: number|null, band: number }} numbers
 */
export const guessBandLineOf = ({ name, usual, band }) => {
  const flat = `Flat: under ${ band }% either way.`

  return Number.isFinite(usual)
    ? `${ name } usually moves about ${ usual }% a day. ${ flat }`
    : `${ name }'s usual day is not known yet. ${ flat }`
}

// The calls line shows once this many guesses are settled.
export const CALLS_LINE_FROM = 3

// Whose guesses a calls line counts: every pet's, or one pet's.
export const ALL_PETS_LABEL = 'All pets'

/**
 * "All pets: Right 3 of 9. Always saying flat: 4 of 9. Nobody knows tomorrow." or "POND: Right
 * 0 of 4. ..." From the record of settled guesses, null under CALLS_LINE_FROM. `label` says
 * whose they are, so the wallet's line and a pet's never read as the same numbers changing.
 * @param {{ right: number, total: number, flat: number }} record
 * @param {string} [label] ALL_PETS_LABEL or the pet's name
 */
export const callsLineOf = ({ right, total, flat }, label = ALL_PETS_LABEL) => {
  if (total < CALLS_LINE_FROM) return null

  return `${ label }: Right ${ right } of ${ total }. Always saying flat: ${ flat } of ` +
    `${ total }. Nobody knows tomorrow.`
}

const PLAN_PRICE_ROWS = [
  {
    isMatch: ({ averagePriceUsd, priceUsd }) => averagePriceUsd !== null && priceUsd !== null,
    text: ({ averagePriceUsd, priceUsd }) => {
      const average = formatPrice(averagePriceUsd)

      return `Plan average before fees: ${ average }. Price now: ${ formatPrice(priceUsd) }.`
    }
  },
  {
    isMatch: ({ averagePriceUsd }) => averagePriceUsd !== null,
    text: ({ averagePriceUsd }) => `Plan average before fees: ${ formatPrice(averagePriceUsd) }.`
  },
  {
    isMatch: ({ priceUsd }) => priceUsd !== null,
    text: ({ priceUsd }) => `No planned meal yet. Price now: ${ formatPrice(priceUsd) }.`
  },
  { isMatch: () => true, text: () => null }
]

/**
 * "Plan average before fees: $0.0172. Price now: $0.018." The meal plan's running average price
 * next to the price now. It says both numbers and nothing about what to do.
 * @param {{ averagePriceUsd: number|null, priceUsd: number|null }} plan See mealPlanViewOf
 */
export const planPriceLineOf = (plan) => {
  return PLAN_PRICE_ROWS.find((row) => row.isMatch(plan)).text(plan)
}

// The first visit after a level-up: the bond bar starts again at 0, so the line says what was
// reached. "Level 3 reached! The bond bar starts again for level 4."
export const levelUpLineOf = ({ to }) => {
  return `Level ${ to } reached! The bond bar starts again for level ${ to + 1 }.`
}

// A pet with no meal plan suggests one, after the Plans lesson. Always pretend.
export const PLAN_ASK_LINE = 'Try a pretend meal plan on me?'

// The daily quiz once today's is finished: one a day.
export const QUIZ_DONE_LINE = 'Done today. New quiz tomorrow.'

/**
 * "A right answer gives +2 bond, 5 times a day. 3 left today." The pets' own questions.
 * @param {{ bond: number, perDay: number, paidToday: number }} numbers
 */
export const petQuizLineOf = ({ bond, perDay, paidToday }) => {
  const left = perDay - paidToday
  const today = left > 0 ? `${ left } left today.` : 'No more today. Tomorrow again.'

  return `A right answer gives +${ bond } bond, ${ perDay } times a day. ${ today }`
}

// "Can you get out?" ends a sentence on its own.
const sentenceOf = (text) => (/[.?!]$/.test(text) ? text : `${ text }.`)

// The lines of game.next (see game/next.js).
// The welcome back card after a day or more away when nothing changed (`welcome.quiet`).
export const WELCOME_QUIET_LINE = 'All quiet while you were away.'

// The welcome back card's news, one line a pet. "Worse" never says why: the check-up question
// asks that.
export const NEWS_WORDS = {
  ghost: ({ name }) => `${ name } stopped trading. It is a ghost now.`,
  worse: ({ name }) => `${ name } feels worse than last time.`,
  hatched: ({ name }) => `${ name } hatched from its egg.`,
  awake: ({ name }) => `${ name } woke up.`,
  better: ({ name }) => `${ name } feels better than last time.`
}

export const NEXT_WORDS = {
  collect: ({ name, treats }) => {
    return treats > 0
      ? `${ name }'s guess is in: +${ plural(treats, 'treat') }.`
      : `${ name }'s guess is in.`
  },
  jar: ({ treats }) => `Open the treat jar: ${ plural(treats, 'treat') }.`,
  petQuiz: ({ name }) => `${ name } wants a quiz.`,
  lesson: ({ title, treats }) => `Next lesson: ${ title }. Up to ${ plural(treats, 'treat') }.`,
  quiz: ({ allDone, lessons, pays }) => {
    const paid = pays > 0 ? ` Up to ${ plural(pays, 'treat') }.` : ''

    return allDone
      ? `All ${ lessons } lessons done. The daily quiz is your learn goal now.${ paid }`
      : `Daily quiz: 3 questions.${ paid }`
  },
  treat: ({ name, toGo }) => `Give ${ name } ${ plural(toGo, 'more treat') } for its next look.`,
  cue: ({ news, title, practice }) => `${ news } ${ practice ? 'Practice' : 'Today' }: ${ title }.`,
  guess: ({ name }) => `Guess where ${ name } goes by tomorrow.`,

  // Never asks for a buy: the step says what the treats are saving up for, and the shop decides.
  thing: ({ name, have, price, reached }) => {
    const what = `the ${ name.toLowerCase() }`

    return reached
      ? `You have the treats for ${ what }.`
      : `Saving for ${ what }: ${ have } of ${ price } treats.`
  },

  // Only the month's number: its shape shows once it is cleared (plan/ladder.js ladderRowsOf).
  // "New month" only on the day it opened (the tester saw Month 3 as new on days 3 and 4).
  ladder: ({ number, played, fresh = true }) => {
    if (played) return `Month ${ number } of the ladder: feed once by hand to clear it.`

    return fresh
      ? `New month: Month ${ number } of the ladder.`
      : `Month ${ number } of the ladder is still open.`
  },
  weekTest: ({ week, questions }) => {
    return `Week ${ week } test: ${ questions } questions, treats for every grade.`
  },
  checkup: ({ name }) => `${ name } wants a check-up.`,
  walk: ({ name, goalsDone = true }) => {
    return goalsDone
      ? `Goals done. Bonus: walk ${ name }.`
      : `Bonus: walk ${ name }.`
  },
  meal: ({ name }) => `${ name }'s meal is due.`,
  basket: ({ usd, count }) => `Basket meal: ${ formatUsd(usd) } across ${ plural(count, 'pet') }.`,
  frog: 'Mood question: one tap.',

  // Something worth showing a friend (next.js shareStep): "New achievement: Week of flame. Show a
  // friend?"
  share: ({ what }) => `${ what } Show a friend?`,
  bonusLesson: ({ title }) => `Goals done. Bonus: the ${ title } lesson.`,
  daily: () => 'Today\'s month: the same month for everyone.',
  dailyPlan: ({ you, plan, rounds }) => {
    return rounds === 0
      ? 'Beat the plan: 30 seconds.'
      : `Beat the plan. You ${ you }, the plan ${ plan }.`
  },
  practice: ({ title, stars, of, days, needDays }) => {
    return stars < of
      ? `Practice: ${ title }. Stars come from coming back: day ${ days } of ${ needDays }.`
      : `Practice: ${ title }. All ${ of } stars.`
  },
  done: (soon) => (soon ? `All done for today. Tomorrow ${ soon }.` : 'All done for today.')
}

// What the share step says is worth showing (next.js shareStep).
export const SHARE_WORDS = {
  badge: ({ name }) => `New achievement: ${ name }.`,
  month: ({ number }) => `You cleared month ${ number } of the ladder.`,
  weekTest: ({ week, right, of }) => `Week ${ week } test: ${ right } of ${ of } right.`
}

// The postcards friends sent back (game/social.js friendsViewOf).
export const SOCIAL_WORDS = {
  friends: ({ count, next, postcards }) => {
    if (count === 0) return `No postcards yet. 1 more for ${ next.name }.`
    if (!next) return `${ postcards }. Every friend reward is yours.`

    return `${ postcards }. ${ next.toGo } more for ${ next.name }.`
  }
}

// The lines of game.tomorrow, and the short `soon` the done line uses.
export const TOMORROW_WORDS = {
  guess: ({ name }) => ({ line: `${ name }'s guess settles.`, soon: `${ name }'s guess settles` }),
  jar: ({ treats }) => ({
    line: `The treat jar opens: ${ plural(treats, 'treat') }.`,
    soon: 'the treat jar opens'
  }),
  jarToGo: ({ goals }) => ({
    line: `${ plural(goals, 'goal') } to go: the jar opens tomorrow.`,
    soon: null
  }),
  meal: ({ name, usd }) => ({
    line: `${ name }'s planned meal: ${ formatUsd(usd) }.`,
    soon: `${ name }'s planned meal is due`
  }),
  thing: ({ toGo, a }) => ({ line: `${ plural(toGo, 'more treat') }: ${ a }.`, soon: null }),
  lesson: ({ title }) => ({
    line: `Your next lesson: ${ title }.`,
    soon: `your next lesson is ${ title }`
  })
}

// The week in review (game/week.js): one line a part, then one lesson line picked from the
// numbers. True numbers only, never what to do with money, and luck is never called skill.
// The week test (school/weekTest.js): its grades, said kindly, and the record School shows.
export const WEEK_TEST_WORDS = {
  grades: {
    top: 'Full marks',
    strong: 'Strong week',
    getting: 'Getting there',
    again: 'Worth a second look'
  },
  result: ({ right, of, grade }) => {
    const tries = `${ right } of ${ of } right first time.`
    const lines = {
      top: `${ tries } Full marks!`,
      strong: `${ tries } A strong week.`,
      getting: `${ tries } Getting there.`,
      again: `${ tries } These are worth a second look: the ones you missed come back in your ` +
        'quizzes.'
    }

    return lines[grade]
  },
  record: ({ taken, right, of }) => {
    return `Week tests: ${ taken } taken, best ${ right } of ${ of }.`
  }
}

export const WEEK_WORDS = {
  days: ({ playDays, of }) => `You played on ${ playDays } of the last ${ of } days.`,
  guesses: ({ right, total, flat, random }) => {
    return `Guesses: ${ right } right of ${ total }. Always saying flat got ${ flat }, and ` +
      `random picks get about ${ random }.`
  },

  // "Beat the plan: 8 rounds. You won 0, the plan won 8. You won 0 of 8 so far. That can be
  // luck: 8 rounds are few." `luck` is plan/words.js luckLineOf, which the view passes in:
  // importing it here would loop back through school/rules.js.
  plan: ({ rounds, you, plan, luck = null }) => {
    const score = `Beat the plan: ${ plural(rounds, 'round') }. You won ${ you }, the plan won ` +
      `${ plan }.`

    return luck ? `${ score } ${ luck }` : score
  },
  rounds: ({ passed, notPassed, newLessons }) => {
    const rounds = `Lessons and practice: ${ plural(passed, 'round') } passed, ${ notPassed } not ` +
      'passed.'

    return newLessons > 0 ? `${ rounds } ${ plural(newLessons, 'new lesson') } done.` : rounds
  },
  meals: ({ fed, skipped, missed }) => {
    const skips = skipped > 0 ? `, ${ skipped } skipped` : ''

    return `Meals: ${ fed } fed${ skips }, ${ missed } missed.`
  },
  ladder: ({ cleared, total, of }) => {
    return cleared === total
      ? `Month ladder: ${ total } of ${ of } cleared.`
      : `Month ladder: ${ cleared } cleared this week, ${ total } of ${ of } in all.`
  },
  test: ({ week, questions }) => {
    return `Your week ${ week } test is ready: ${ questions } questions on what you learned.`
  },
  postcards: ({ count }) => `Postcards from friends: ${ count }.`,
  testTaken: ({ week, right, of }) => {
    return `Week ${ week } test: ${ right } of ${ of } right first time.`
  },

  // "Daily months: 3 played. You won 1, the plan won 2, 0 ties. Who wins a month is mostly
  // luck." `luck` as for `plan`.
  daily: ({ played, you, plan, ties, luck = null }) => {
    const score = `Daily months: ${ played } played. You won ${ you }, the plan won ${ plan }, ` +
      `${ plural(ties, 'tie') }.`

    return luck ? `${ score } ${ luck }` : score
  },
  lessons: {
    nearRandom: 'That is about what random picks get. Nobody knows the next day\'s move, which ' +
      'is why a meal plan does not guess.',
    aboveRandom: 'That is more than random picks get, but a week of guesses is too few to tell ' +
      'luck from skill. Nobody knows the next day\'s move.',
    belowRandom: 'That is fewer than random picks get, and a week of guesses is too few to tell ' +
      'luck from skill. Nobody knows the next day\'s move.',
    planRounds: 'A few rounds of Beat the plan can go either way by luck, so they do not show ' +
      'which way of buying is better.',
    meals: 'A meal plan spends the same dollars each time, so it gets more coins when the price ' +
      'is low. It does not stop a fall.',
    shortWeek: 'A week is a short time: a price can move a lot either way in a few days.'
  }
}
