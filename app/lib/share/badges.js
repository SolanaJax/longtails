import { MAX_LEVEL } from '@/app/lib/game/levels'
import { RANKS, UNIT_COUNT } from '@/app/lib/school/path'

// The badges: one row each, with how it is earned and a pure count over the game view the
// screens already have (game/view.js gameViewOf). A badge is earned once its count reaches its
// goal. Some counts can drop again (a flame goes out), so the rules keep the keys earned and
// pass them back as `kept`: once earned, a badge stays.
//
// No badge pays for winning Beat the plan or a daily month: one round is mostly luck. Playing is
// what counts. Each badge opens the `badge` share card.

const petsOf = (game) => Object.values(game.pets ?? {})

const mostOf = (numbers) => Math.max(0, ...numbers)

const lessonsDone = (game) => game.school.doneKeys.length

const checkupsToday = (game) => petsOf(game).filter((pet) => pet.checkup.answeredToday).length

const guesses = (game) => Math.max(game.calls.total, game.goals.guess ? 1 : 0)

const bestWalkTreats = (game) => mostOf(petsOf(game).map((pet) => pet.bestWalk?.treats ?? 0))

const planRounds = (game) => game.school.planRecord.rounds

const flameDays = (game) => game.flame.days

const weekTests = (game) => game.school.weekTest.taken

const monthsCleared = (game) => game.school.ladder.cleared + (game.school.ladderTwo?.cleared ?? 0)

const thingsOwned = (game) => game.things.owned.length

const topLevel = (game) => mostOf(petsOf(game).map((pet) => pet.level.level))

const isFullMarks = (best) => best !== null && best.right === best.of

const fullMarks = (game) => (isFullMarks(game.school.weekTest.best) ? 1 : 0)

const dailiesPlayed = (game) => game.daily?.record?.played ?? 0

// "1 more day", "3 more days".
const moreOf = (left, word) => (left === 1 ? `1 more ${ word }` : `${ left } more ${ word }s`)

const fullMarksNext = ({ game }) => {
  const { best } = game.school.weekTest

  return best
    ? `Get every question right in a week test. Your best is ${ best.right } of ${ best.of }.`
    : 'Take a week test and get every question right.'
}

const levelNext = (goal) => ({ game }) => {
  return `Raise one pet to level ${ goal }. Your best is level ${ Math.max(1, topLevel(game)) }.`
}

const flameNext = (goal) => ({ left, count }) => {
  return count === 0
    ? `Light your flame today, then keep it lit ${ goal } days in a row.`
    : `Keep your flame lit ${ moreOf(left, 'day') }. ${ count } of ${ goal } so far.`
}

const lessonsOfRanks = (game) => game.school.rank.done

const ladderCleared = (game) => game.school.ladder.cleared

const ladderTwoCleared = (game) => game.school.ladderTwo?.cleared ?? 0

const unitsDone = (game) => game.school.looks.length

const mealsInARow = (game, { meals }) => {
  return mostOf(Object.values(meals?.plans ?? {}).map((plan) => plan.streak ?? 0))
}

const ghostsRested = (game, { rested }) => rested

const LADDER_MONTHS = 6

const SAGE_LESSONS = RANKS.at(-1).from

// `how` says how to earn it, `did` says it was done (the card). `nextOf` says the next step on
// the shelf from { count, left, game }: "Keep your flame lit 3 more days. 4 of 7 so far." A
// badge without one says its `how`.
export const BADGES = [
  {
    key: 'firstLesson',
    name: 'First lesson',
    group: 'first',
    how: 'Finish your first lesson.',
    did: 'Finished my first lesson.',
    countOf: lessonsDone,
    goal: 1
  },
  {
    key: 'firstCheckup',
    name: 'First check-up',
    group: 'first',
    how: 'Answer a pet\'s check-up question.',
    did: 'Answered my first pet check-up.',
    countOf: checkupsToday,
    goal: 1
  },
  {
    key: 'firstGuess',
    name: 'First guess',
    group: 'first',
    how: 'Guess how a coin moves by tomorrow.',
    did: 'Made my first guess about tomorrow.',
    countOf: guesses,
    goal: 1
  },
  {
    key: 'fourTreatWalk',
    name: 'Good walk',
    group: 'first',
    how: 'Get 4 treats on one walk.',
    did: 'Got 4 treats on one walk.',
    countOf: bestWalkTreats,
    goal: 4,
    nextOf: ({ count }) => {
      return count === 0
        ? 'Take a pet for a walk and get 4 treats.'
        : `Get 4 treats on one walk. Your best is ${ count }.`
    }
  },
  {
    key: 'firstRound',
    name: 'First round',
    group: 'first',
    how: 'Play one round of Beat the plan.',
    did: 'Played my first round of Beat the plan.',
    countOf: planRounds,
    goal: 1
  },
  {
    key: 'weekFlame',
    name: 'Week of flame',
    group: 'week',
    how: 'Keep your flame lit 7 days in a row.',
    did: 'Kept my flame lit 7 days in a row.',
    countOf: flameDays,
    goal: 7,
    nextOf: flameNext(7)
  },
  {
    key: 'firstWeekTest',
    name: 'First week test',
    group: 'week',
    how: 'Take your first week test.',
    did: 'Took my first week test.',
    countOf: weekTests,
    goal: 1
  },
  {
    key: 'firstMonth',
    name: 'First month',
    group: 'week',
    how: 'Clear a month of the month ladder.',
    did: 'Cleared my first made-up month.',
    countOf: monthsCleared,
    goal: 1
  },
  {
    key: 'firstThing',
    name: 'First thing',
    group: 'week',
    how: 'Get a thing for your habitat.',
    did: 'Got my first thing for the habitat.',
    countOf: thingsOwned,
    goal: 1
  },
  {
    key: 'goodPal',
    name: 'Good pal',
    group: 'week',
    how: 'Get a pet to level 4.',
    did: 'A pet of mine reached level 4.',
    countOf: topLevel,
    goal: 4,
    nextOf: levelNext(4)
  },
  {
    key: 'fullMarks',
    name: 'Full marks',
    group: 'week',
    how: 'Get every question right in a week test.',
    did: 'Got every question right in a week test.',
    countOf: fullMarks,
    goal: 1,
    nextOf: fullMarksNext
  },
  {
    key: 'sage',
    name: 'Sage rank',
    group: 'long',
    how: `Finish all ${ SAGE_LESSONS } lessons.`,
    did: `Finished all ${ SAGE_LESSONS } lessons.`,
    countOf: lessonsOfRanks,
    goal: SAGE_LESSONS,
    nextOf: ({ left, count }) => {
      return `Finish ${ moreOf(left, 'lesson') }. ${ count } of ${ SAGE_LESSONS } done.`
    }
  },
  {
    key: 'monthFlame',
    name: 'Month of flame',
    group: 'long',
    how: 'Keep your flame lit 30 days in a row.',
    did: 'Kept my flame lit 30 days in a row.',
    countOf: flameDays,
    goal: 30,
    nextOf: flameNext(30)
  },
  {
    key: 'calendarHat',
    name: 'Calendar hat',
    group: 'long',
    how: 'Clear all six months of the month ladder.',
    did: 'Cleared all six months of the month ladder.',
    countOf: ladderCleared,
    goal: LADDER_MONTHS,
    nextOf: ({ left, count }) => {
      return `Clear ${ moreOf(left, 'month') } of the ladder. ${ count } of 6 cleared.`
    }
  },
  {
    key: 'sundial',
    name: 'Both ladders',
    group: 'long',
    how: 'Clear all six months of ladder 2 as well.',
    did: 'Cleared both month ladders, all 12 months.',
    countOf: ladderTwoCleared,
    goal: LADDER_MONTHS,
    nextOf: ({ left, count }) => {
      return `Clear ${ moreOf(left, 'month') } of ladder 2. ${ count } of 6 cleared.`
    }
  },
  {
    key: 'soulmate',
    name: 'Pet soulmate',
    group: 'long',
    how: `Get a pet to level ${ MAX_LEVEL }, the top.`,
    did: `A pet of mine reached level ${ MAX_LEVEL }, the top.`,
    countOf: topLevel,
    goal: MAX_LEVEL,
    nextOf: levelNext(MAX_LEVEL)
  },
  {
    key: 'schoolDone',
    name: 'School done',
    group: 'long',
    how: `Finish all ${ UNIT_COUNT } units of the school.`,
    did: `Finished all ${ UNIT_COUNT } units of the school.`,
    countOf: unitsDone,
    goal: UNIT_COUNT,
    nextOf: ({ left, count }) => {
      return `Finish ${ moreOf(left, 'school unit') }. ${ count } of ${ UNIT_COUNT } done.`
    }
  },
  {
    key: 'steadyMeals',
    name: 'Steady meals',
    group: 'honest',
    how: 'Feed 14 planned meals in a row.',
    did: 'Kept a meal plan: 14 planned meals in a row, whatever the price did.',
    countOf: mealsInARow,
    goal: 14,
    nextOf: ({ count }) => {
      return count === 0
        ? 'Set a meal plan and feed 14 planned meals in a row.'
        : `Feed 14 planned meals in a row. Your best run is ${ count }.`
    }
  },
  {
    key: 'nobodyKnows',
    name: 'Nobody knows',
    group: 'honest',
    how: 'Guess 20 times. Nobody knows tomorrow.',
    did: 'Guessed 20 times. Nobody knows the next day\'s move.',
    countOf: guesses,
    goal: 20,
    nextOf: ({ left, count }) => `Guess ${ moreOf(left, 'time') }. ${ count } of 20 so far.`
  },
  {
    key: 'tenRounds',
    name: 'Ten rounds',
    group: 'honest',
    how: 'Play 10 rounds of Beat the plan.',
    did: 'Played 10 rounds of Beat the plan. One round can go either way by luck.',
    countOf: planRounds,
    goal: 10,
    nextOf: ({ left, count }) => {
      return `Play ${ moreOf(left, 'round') } of Beat the plan. ${ count } of 10 played.`
    }
  },
  {
    key: 'laidToRest',
    name: 'Rest in peace',
    group: 'honest',
    how: 'Lay a ghost coin to rest.',
    did: 'Laid a ghost coin to rest.',
    countOf: ghostsRested,
    goal: 1
  },
  {
    key: 'firstDaily',
    name: 'First daily',
    group: 'first',
    how: 'Play a daily month.',
    did: 'Played my first daily month: the same real month for everyone that day.',
    countOf: dailiesPlayed,
    goal: 1
  },
  {
    key: 'sevenDailies',
    name: '7 dailies',
    group: 'week',
    how: 'Play 7 daily months.',
    did: 'Played 7 daily months. Playing is what counts, not winning.',
    countOf: dailiesPlayed,
    goal: 7,
    nextOf: ({ left, count }) => `Play ${ moreOf(left, 'daily month') }. ${ count } of 7 played.`
  },
  {
    key: 'thirtyDailies',
    name: '30 dailies',
    group: 'long',
    how: 'Play 30 daily months.',
    did: 'Played 30 daily months. A missed day never took any away.',
    countOf: dailiesPlayed,
    goal: 30,
    nextOf: ({ left, count }) => `Play ${ moreOf(left, 'daily month') }. ${ count } of 30 played.`
  }
]

export const badgeOf = (key) => BADGES.find((badge) => badge.key === key) ?? null

const progressOf = (badge, count, game) => {
  if (!badge.nextOf) return badge.how

  return badge.nextOf({ count, left: badge.goal - count, game })
}

const NO_EXTRAS = { meals: null, rested: 0, kept: [] }

/**
 * Every badge, in shelf order: { key, name, group, how, did, earned, progress, card }.
 * `progress` is the next step in words, null once earned. `card` is the share card it opens.
 * @param {Object} game The game view (game/view.js gameViewOf)
 * @param {{ meals?: Object|null, rested?: number, kept?: string[] }} [extras] `meals` the meal
 *   plans (gameView mealsViewOf), `rested` the ghosts laid to rest, `kept` the badge keys
 *   earned before
 */
export const badgesOf = (game, extras = {}) => {
  const more = { ...NO_EXTRAS, ...extras }

  return BADGES.map((badge) => {
    const count = game.ready === false ? 0 : badge.countOf(game, more)
    const earned = more.kept.includes(badge.key) || count >= badge.goal
    const { key, name, group, how, did } = badge

    return {
      key,
      name,
      group,
      how,
      did,
      earned,
      progress: earned ? null : progressOf(badge, count, game),
      card: { kind: 'badge', badge: key }
    }
  })
}

/**
 * The badge keys earned now that are not kept yet, for the rules to keep.
 * @param {Object} game
 * @param {Object} [extras] As for badgesOf
 * @returns {string[]}
 */
export const newBadgesOf = (game, extras = {}) => {
  const kept = extras.kept ?? []
  const isNew = (badge) => badge.earned && !kept.includes(badge.key)

  return badgesOf(game, extras).filter(isNew).map((badge) => badge.key)
}
