import { dailyWeekOf } from '@/app/lib/daily/game'
import { DAY } from '@/app/lib/format'
import { WEEK_WORDS } from '@/app/lib/game/words'
import { utcDayOf } from '@/app/lib/pet/care'
import { MEAL_EVERY } from '@/app/lib/pet/meals'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'

// The week in review: once a wallet has WEEK_DAYS days of play, the last 7 days as plain
// numbers and ready lines, from what the game saves. Pure.
//
// The game book keeps one day log a day of play (`dayLogs`, from the first visit of a UTC day):
// the settled guesses counted, the Beat the plan rounds and the lesson and practice rounds that
// day. The book's totals only say what happened ever, so these logs start the day this was
// added: a wallet's week shows once it has WEEK_DAYS of them. Meals come from the meal book,
// which already keeps each meal's time.

export const WEEK_DAYS = 7

// Enough for one week back and the days of play that open it.
export const DAY_LOGS_KEPT = 14

// The welcome back card shows the week once per this many days.
export const WEEK_SHOWN_EVERY_DAYS = 7

// From this many settled guesses in the week, the lesson line reads them against random picks.
export const WEEK_GUESSES_FROM = 6

// From this many rounds, the lesson line is about Beat the plan; from this many meals, the plan.
export const WEEK_PLAN_ROUNDS_FROM = 3
export const WEEK_MEALS_FROM = 3

// A guess has 3 answers (up, flat, down), so a random pick is right 1 time in 3.
const RANDOM_RIGHT = 1 / 3

const NO_GUESSES = { right: 0, total: 0, flat: 0 }
const NO_PLAN = { you: 0, plan: 0, rounds: 0 }
const NO_ROUNDS = { passed: 0, notPassed: 0, newLessons: 0 }

// Months of the Beat the plan ladder cleared that day (plan/ladder.js).
export const NO_LADDER_LOG = { cleared: 0 }

// `played` is true once a goal was done that day: a day the player only opened the app is no day
// of play (the tester's "played on 7 of the last 7 days").
export const newDayLog = (day) => ({
  day,
  played: false,
  guesses: NO_GUESSES,
  plan: NO_PLAN,
  rounds: NO_ROUNDS,
  ladder: NO_LADDER_LOG
})

const logsOf = (game) => game?.dayLogs ?? []

const isOn = (day) => (log) => log.day === day

/**
 * The game book with a day log for `day`, the newest DAY_LOGS_KEPT kept. The same book when
 * the day has one.
 */
export const withPlayDayIn = (game, day) => {
  const logs = logsOf(game)
  if (logs.some(isOn(day))) return game

  return { ...game, dayLogs: [...logs, newDayLog(day)].slice(-DAY_LOGS_KEPT) }
}

// The days with at least one goal done, ever: `{ count, lastDay, firstDay }`. The week tests
// count their weeks from `firstDay` (weekTestDueOf).
export const NO_PLAY_DAYS = { count: 0, lastDay: null, firstDay: null }

export const playDaysOf = (game) => game?.playDays ?? NO_PLAY_DAYS

/**
 * The game book with `day` as a day of play: its day log marked `played` and the play day count
 * one up the first time. rules.js withGoal calls it for every goal.
 * @param {Object} game
 * @param {string} day
 */
export const withPlayedDayIn = (game, day) => {
  const dated = withPlayDayIn(game, day)
  const markPlayed = (log) => (log.day === day ? { ...log, played: true } : log)
  const days = playDaysOf(game)
  const isNew = days.lastDay !== day
  const firstDay = firstPlayedDayOf(game) ?? day
  const playDays = isNew ? { count: days.count + 1, lastDay: day, firstDay } : { ...days, firstDay }

  return { ...dated, playDays, dayLogs: dated.dayLogs.map(markPlayed) }
}

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

const dayBefore = (day, days) => utcDayOf(Date.parse(day) - days * DAY)

const dayAfterBy = (day, days) => utcDayOf(Date.parse(day) + days * DAY)

const isPlayedLog = (log) => log.played === true

// The first day of play: saved in newer books. An older book only kept its last 14 day logs, so
// it is the earlier of the oldest played log and as many days back from the last day of play as
// it has days of play (the latest it can be).
const firstPlayedDayOf = (game) => {
  const days = playDaysOf(game)
  if (days.firstDay) return days.firstDay

  const logged = logsOf(game).find(isPlayedLog)?.day ?? null
  const counted = days.lastDay && days.count > 0 ? dayBefore(days.lastDay, days.count - 1) : null
  const known = [logged, counted].filter(Boolean).sort()

  return known[0] ?? null
}

// The ladder months cleared so far, of both ladders (plan/ladder.js).
const isClearedMonth = (month) => month?.cleared === true

const clearedIn = (game) => {
  const months = [
    ...Object.values(game?.plan?.ladder?.months ?? {}),
    ...Object.values(game?.plan?.ladderTwo?.months ?? {})
  ]

  return months.filter(isClearedMonth).length
}

// Of 6 months, or of 12 once the second ladder has started.
const ladderMonthsOf = (game) => {
  const started = (game?.plan?.ladderTwo?.from ?? null) !== null

  return started
    ? LADDER.length + LADDER_TWO.length
    : LADDER.length
}

const added = (before, after, key) => Math.max(0, (after?.[key] ?? 0) - (before?.[key] ?? 0))

const addedOf = (before, after, keys) => {
  return Object.fromEntries(keys.map((key) => [key, added(before, after, key)]))
}

const plus = (a, b) => {
  return Object.fromEntries(Object.keys(a).map((key) => [key, a[key] + (b[key] ?? 0)]))
}

const isNothing = (counts) => Object.values(counts).every((count) => count === 0)

// A lesson or practice round that was played: passed, or not passed, and a lesson's first pass
// (`first`). A refused one has no `passed`.
const roundOf = (change) => ({
  passed: change?.passed === true ? 1 : 0,
  notPassed: change?.passed === false ? 1 : 0,
  newLessons: change?.passed === true && change?.first === true ? 1 : 0
})

/**
 * What one action added to the day's log. `before` and `after` are the game books around it:
 * the settled guesses counted (the book's `record`) and the Beat the plan rounds (`plan`) are
 * read from what they added. `round` is true for a lesson or practice finish, whose `change`
 * says if it passed. The same book `after` when nothing was added.
 * @param {{ before: Object, after: Object, change: Object, day: string, round?: boolean }} step
 */
export const weekLoggedIn = ({ before, after, change, day, round = false }) => {
  const add = {
    guesses: addedOf(before.record, after.record, Object.keys(NO_GUESSES)),
    plan: addedOf(before.plan, after.plan, Object.keys(NO_PLAN)),
    rounds: round ? roundOf(change) : NO_ROUNDS,
    ladder: { cleared: Math.max(0, clearedIn(after) - clearedIn(before)) }
  }

  if (Object.values(add).every(isNothing)) return after

  const dated = withPlayDayIn(after, day)

  const withAdded = (log) => {
    if (log.day !== day) return log

    return {
      ...log,
      guesses: plus(log.guesses, add.guesses),
      plan: plus(log.plan, add.plan),
      rounds: plus(log.rounds, add.rounds),
      ladder: plus(log.ladder ?? NO_LADDER_LOG, add.ladder)
    }
  }

  return { ...dated, dayLogs: dated.dayLogs.map(withAdded) }
}


// A week once the wallet has WEEK_DAYS days of play.
const isWeekReady = (game) => playDaysOf(game).count >= WEEK_DAYS

// A week test opens every WEEK_DAYS days from the first day of play, on the last day of each
// week, when the player played on at least WEEK_TEST_PLAYED_DAYS days of it. Counting days of
// play kept a tester's second test away on day 14: careless days did not count. It waits
// until taken and does not stack: a week not taken gives way to the next one.
export const WEEK_TEST_QUESTIONS = 8

// A test with fewer questions than this is not fair to grade, so it does not open: a player who
// finished few lessons, or saw most of them lately, waits for more.
export const WEEK_TEST_MIN_QUESTIONS = 4

export const WEEK_TEST_PLAYED_DAYS = 3

// The grade from the share of right first tries, first row it reaches, and the treats it pays.
export const WEEK_TEST_GRADES = [
  { grade: 'top', from: 1, treats: 6 },
  { grade: 'strong', from: 0.75, treats: 4 },
  { grade: 'getting', from: 0.5, treats: 2 },
  { grade: 'again', from: 0, treats: 1 }
]

/**
 * The grade row for `right` first tries of `of` questions. The grade goes by the share right;
 * the treats by the size too: a full test of WEEK_TEST_QUESTIONS pays the row's treats, a
 * shorter one that share of them, rounded, 1 at least (4 questions: 3, 2, 1 or 1).
 * @param {number} right
 * @param {number} of
 */
export const weekGradeOf = (right, of) => {
  const share = of > 0 ? right / of : 0
  const row = WEEK_TEST_GRADES.find((each) => share >= each.from)
  const size = Math.min(of, WEEK_TEST_QUESTIONS) / WEEK_TEST_QUESTIONS

  return { ...row, treats: Math.max(1, Math.round(row.treats * size)) }
}

// The days of play in week `week` (1 is the first WEEK_DAYS days from `firstDay`), from the day
// logs. A book with no day logs played every day from its first to its last.
const playedInWeekOf = (game, firstDay, week) => {
  const from = dayAfterBy(firstDay, (week - 1) * WEEK_DAYS)
  const to = dayAfterBy(firstDay, week * WEEK_DAYS - 1)
  const logs = logsOf(game)
  if (logs.length === 0) return WEEK_DAYS

  const isInWeek = (log) => log.day >= from && log.day <= to

  return logs.filter(isInWeek).filter(isPlayedLog).length
}

// Today as the book knows it: the newest day log, which each visit starts.
const latestDayOf = (game) => logsOf(game).at(-1)?.day ?? playDaysOf(game).lastDay

/**
 * The week test due on `day` (the newest day log when not given): `{ week, open }`. `week` is
 * the whole weeks since the first day of play, the last day of each week counting in (day 7 is
 * week 1, day 14 week 2), 0 before the first. `open` is true while that week's test is not
 * taken (school.weekTests) and the player played on WEEK_TEST_PLAYED_DAYS days of it or more.
 * @param {Object|null} game
 * @param {string} [day]
 */
export const weekTestDueOf = (game, day = latestDayOf(game)) => {
  const firstDay = firstPlayedDayOf(game)
  if (!firstDay || !day || day < firstDay) return { week: 0, open: false }

  const week = Math.floor((daysBetween(firstDay, day) + 1) / WEEK_DAYS)
  const isTaken = (test) => test.week === week
  const taken = (game?.school?.weekTests ?? []).some(isTaken)
  const played = week >= 1 && playedInWeekOf(game, firstDay, week) >= WEEK_TEST_PLAYED_DAYS

  return { week, open: played && !taken }
}

/**
 * The week test as the screens see it: weekTestDueOf, open only when `size` (the questions
 * school/weekTest.js weekTestSizeOf can build now) is WEEK_TEST_MIN_QUESTIONS or more, with
 * `questions` that real count. `size` null means not known (no pets at hand): the calendar
 * alone then, with WEEK_TEST_QUESTIONS.
 * @param {Object|null} game
 * @param {string} [day]
 * @param {number|null} [size]
 */
export const weekTestOpenOf = (game, day, size = null) => {
  const due = weekTestDueOf(game, day)
  if (size === null) return { ...due, questions: WEEK_TEST_QUESTIONS }

  const enough = size >= WEEK_TEST_MIN_QUESTIONS

  return { ...due, open: due.open && enough, questions: enough ? size : 0 }
}

/**
 * Whether the welcome back card shows the week today: the week is ready and it was not shown in
 * the last WEEK_SHOWN_EVERY_DAYS days.
 */
export const isWeekDue = (game, day) => {
  if (!isWeekReady(game)) return false

  const seen = game.weekSeenDay ?? null

  return seen === null || daysBetween(seen, day) >= WEEK_SHOWN_EVERY_DAYS
}

// The welcome back card showed the week today.
export const weekSeenIn = (game, day) => {
  return isWeekDue(game, day) ? { ...game, weekSeenDay: day } : game
}

const sumOf = (logs, key) => logs.reduce((sum, log) => plus(sum, log[key]), newDayLog(null)[key])

const isMealIn = (from, to) => (entry) => entry.at >= from && entry.at <= to

const isFedMeal = (entry) => entry.type === 'fed'

const isSkippedMeal = (entry) => entry.type === 'skipped'

// The planned meals of one record that went by in the week with no answer, fed or skipped, once
// per plan per due time. The meal due now is not missed yet: it can still be fed. Nor is one due
// on or after the day its plan was seen paused (`pausedDay`, a ghost or a pet that can't eat):
// no meal is asked for then. The tester's day 14 said "2 fed, 9 missed" in 7 days, with
// MRKT's daily plan paused since day 7.
const missedMealsOf = (record, from, to, pausedDay) => {
  const plan = record?.plan
  const period = plan ? MEAL_EVERY[plan.every] : null
  if (!period || !Number.isFinite(plan.startAt) || to < plan.startAt) return 0

  const dueNow = plan.startAt + Math.floor((to - plan.startAt) / period) * period
  const answered = new Set((record.log ?? []).map((entry) => entry.dueAt))
  const firstIndex = Math.max(0, Math.ceil((from - plan.startAt) / period))
  const firstAt = plan.startAt + firstIndex * period
  const slots = Array.from({ length: Math.max(0, (dueNow - firstAt) / period) }, (_, index) => {
    return firstAt + index * period
  })

  const isAsked = (at) => pausedDay === null || utcDayOf(at) < pausedDay
  const isMissed = (at) => isAsked(at) && !answered.has(at)

  return slots.filter(isMissed).length
}

const mealsOf = (mealBook, from, to, game) => {
  const records = Object.entries(mealBook ?? {})
  const entries = records.flatMap(([, record]) => record?.log ?? [])
  const inWeek = entries.filter(isMealIn(from, to))

  const missedOf = ([mint, record]) => {
    return missedMealsOf(record, from, to, game.pets?.[mint]?.mealPausedDay ?? null)
  }

  const missed = records.reduce((sum, entry) => sum + missedOf(entry), 0)

  return {
    fed: inWeek.filter(isFedMeal).length,
    skipped: inWeek.filter(isSkippedMeal).length,
    missed
  }
}

const randomRightOf = (total) => Math.round(total * RANDOM_RIGHT)

// One spread of random picks either way counts as about what random picks get.
const randomSpreadOf = (total) => Math.sqrt(total * RANDOM_RIGHT * (1 - RANDOM_RIGHT))

const guessGapOf = ({ right, total }) => {
  const gap = right - total * RANDOM_RIGHT

  return Math.abs(gap) <= randomSpreadOf(total) ? 0 : Math.sign(gap)
}

const hasGuessWeek = (week) => (week.guesses?.total ?? 0) >= WEEK_GUESSES_FROM

const isNearRandom = (week) => hasGuessWeek(week) && guessGapOf(week.guesses) === 0
const isAboveRandom = (week) => hasGuessWeek(week) && guessGapOf(week.guesses) > 0
const isBelowRandom = (week) => hasGuessWeek(week) && guessGapOf(week.guesses) < 0
const hasPlanWeek = (week) => (week.plan?.rounds ?? 0) >= WEEK_PLAN_ROUNDS_FROM
const hasMealWeek = (week) => (week.meals?.fed ?? 0) >= WEEK_MEALS_FROM

/**
 * The school lesson each week lesson line belongs to, so the card can open it. Nobody knows the
 * next day's move, so a plan does not guess: Plans. Each meal buys more coins after a fall, and
 * the fall can go on: Dips. A price can move a lot in a few days: Swings.
 */
export const WEEK_LESSON_KEYS = {
  nearRandom: 'plans',
  aboveRandom: 'plans',
  belowRandom: 'plans',
  planRounds: 'plans',
  meals: 'dips',
  shortWeek: 'swings'
}

// The one lesson line, the first row that matches the week's numbers.
const LESSON_ROWS = [
  { key: 'nearRandom', isMatch: isNearRandom },
  { key: 'aboveRandom', isMatch: isAboveRandom },
  { key: 'belowRandom', isMatch: isBelowRandom },
  { key: 'planRounds', isMatch: hasPlanWeek },
  { key: 'meals', isMatch: hasMealWeek },
  { key: 'shortWeek', isMatch: () => true }
]

const lessonOf = (week) => {
  const { key } = LESSON_ROWS.find((row) => row.isMatch(week))

  return { key, line: WEEK_WORDS.lessons[key], lessonKey: WEEK_LESSON_KEYS[key] }
}

// A part with nothing in it this week is null, and has no line.
const partOf = (counts, isEmpty) => (isEmpty(counts) ? null : counts)

const noGuesses = ({ total }) => total === 0
const noRounds = ({ rounds }) => rounds === 0
const noLessonRounds = ({ passed, notPassed }) => passed + notPassed === 0
const noMeals = ({ fed, skipped, missed }) => fed + skipped + missed === 0
const noPostcards = ({ count }) => count === 0

// The friends whose postcard first came back this week (game/social.js takePostcardsIn).
const postcardsPartOf = (game, from, to) => {
  const isInWeek = (friend) => friend.day >= from && friend.day <= to

  return partOf({ count: (game.friends ?? []).filter(isInWeek).length }, noPostcards)
}

// The months cleared this week, and in all.
const ladderPartOf = (logs, game) => {
  const withLadder = (log) => ({ ...log, ladder: log.ladder ?? NO_LADDER_LOG })
  const { cleared } = sumOf(logs.map(withLadder), 'ladder')

  return cleared > 0 ? { cleared, total: clearedIn(game), of: ladderMonthsOf(game) } : null
}

const guessesPartOf = (logs) => {
  const guesses = partOf(sumOf(logs, 'guesses'), noGuesses)

  return guesses && { ...guesses, random: randomRightOf(guesses.total) }
}

const planLineOf = (part, luckOf) => {
  return WEEK_WORDS.plan({ ...part, luck: luckOf ? luckOf(part) : null })
}

const dailyLineOf = (part, luckOf) => {
  return WEEK_WORDS.daily({ ...part, luck: luckOf ? luckOf(part) : null })
}

// The week test taken this week (school.weekTests), the newest: { week, right, of }.
const takenTestPartOf = (game, from, to) => {
  const isInWeek = (test) => test.day >= from && test.day <= to
  const test = (game.school?.weekTests ?? []).filter(isInWeek).at(-1)

  return test ? { week: test.week, right: test.right, of: test.of } : null
}

const PART_LINES = [
  { key: 'guesses', line: WEEK_WORDS.guesses },
  { key: 'plan', line: planLineOf },
  { key: 'daily', line: dailyLineOf },
  { key: 'rounds', line: WEEK_WORDS.rounds },
  { key: 'meals', line: WEEK_WORDS.meals },
  { key: 'ladder', line: WEEK_WORDS.ladder },
  { key: 'postcards', line: WEEK_WORDS.postcards },
  { key: 'testTaken', line: WEEK_WORDS.testTaken }
]

/**
 * The last WEEK_DAYS days, today in once it is played (else the WEEK_DAYS days before today), or
 * null before the wallet has WEEK_DAYS days of play (days with a goal done): { from, to,
 * playDays, guesses, plan, rounds, meals, lines, lesson, test }.
 * `playDays` counts the days of the week with a goal done. `test` is weekTestOpenOf with
 * `weekTestSize` (the questions the test can have now, null when not known): while it is open
 * the last line leads into it ("Your week 1 test is ready: 6 questions ..."). Each part is null
 * when nothing of it happened this week. `guesses` { right, total, flat, random }: the settled
 * guesses counted, what always saying flat got, and what random picks get (1 in 3). `plan`
 * { you, plan, rounds }: Beat the plan rounds and who won them. `rounds` { passed, notPassed,
 * newLessons }: lesson and practice rounds, and the lessons passed for the first time. `meals`
 * { fed, skipped, missed }: meals in the meal book this week, pretend ones in, and the planned
 * meals that went by with no answer (the one due now not counted yet). `ladder` { cleared,
 * total, of }: the ladder months cleared this week and in all, of both ladders, and of how many
 * (6, or 12 once the second ladder started). `postcards` { count }: the friends whose postcard
 * came back this week ("Postcards from friends: 2."). `daily` { played, you, plan, ties }: the
 * daily months counted this week (daily/game.js), its line ending with `luckOf` like the plan's.
 * `testTaken` { week, right, of }: the week test taken this week ("Week 1 test: 6 of 8 right
 * first time."). `lines` the days line then one line a part, `lesson` { key, line, lessonKey }:
 * one lesson line tied to the numbers, and the school lesson it belongs to (a LESSON_KEYS key the
 * card can open).
 * The Beat the plan line ends with `luckOf(plan)` when given (plan/words.js luckLineOf: "Who
 * wins a month is mostly luck.").
 * @param {{ game: Object|null, mealBook: Object|null, now: number|null, luckOf?: Function }}
 *   world
 */
export const weekOf = ({ game, mealBook, now, luckOf = null, weekTestSize = null }) => {
  if (!game || now === null || !isWeekReady(game)) return null

  const today = utcDayOf(now)

  // Today counts once it is played. Before that the week is the 7 days before it: the welcome
  // card opens a day, so it said "6 of the last 7 days" to a player who never missed one.
  const to = playDaysOf(game).lastDay === today ? today : dayBefore(today, 1)
  const from = dayBefore(to, WEEK_DAYS - 1)
  const isInWeek = (log) => log.day >= from && log.day <= to
  const logs = logsOf(game).filter(isInWeek)
  const playDays = logs.filter(isPlayedLog).length
  const test = weekTestOpenOf(game, today, weekTestSize)

  const parts = {
    guesses: guessesPartOf(logs),
    plan: partOf(sumOf(logs, 'plan'), noRounds),
    rounds: partOf(sumOf(logs, 'rounds'), noLessonRounds),
    meals: partOf(mealsOf(mealBook, Date.parse(from), now, game), noMeals),
    ladder: ladderPartOf(logs, game),
    postcards: postcardsPartOf(game, from, to),
    daily: dailyWeekOf(game, from, to),
    testTaken: takenTestPartOf(game, from, to)
  }

  const hasPart = (row) => parts[row.key] !== null
  const partLines = PART_LINES.filter(hasPart).map((row) => row.line(parts[row.key], luckOf))
  const days = WEEK_WORDS.days({ playDays, of: WEEK_DAYS })
  const testLines = test.open ? [WEEK_WORDS.test(test)] : []

  return {
    from,
    to,
    playDays,
    ...parts,
    lines: [days, ...partLines, ...testLines],
    lesson: lessonOf(parts),
    test
  }
}
