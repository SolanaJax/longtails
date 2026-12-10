import { describe, expect, it } from 'vitest'
import { DAY, HOUR } from '@/app/lib/format'
import { demoCardsOn } from '@/app/lib/demo'
import { newGameBook, newPetGame, parseGameBook } from '@/app/lib/game/book'
import { demoStartOf } from '@/app/lib/game/demo'
import { guessIn } from '@/app/lib/game/rules'
import { clockOf, nextDayIn, realDayIn, sampleDayOf } from '@/app/lib/game/sample'
import { gameViewOf } from '@/app/lib/game/view'
import { closeWelcomeIn, visitIn } from '@/app/lib/game/visit'
import {
  DAY_LOGS_KEPT,
  WEEK_DAYS,
  WEEK_LESSON_KEYS,
  isWeekDue,
  newDayLog,
  weekLoggedIn,
  weekOf
} from '@/app/lib/game/week'
import { WEEK_WORDS } from '@/app/lib/game/words'
import { luckLineOf } from '@/app/lib/plan/words'
import { utcDayOf } from '@/app/lib/pet/care'
import { LESSON_KEYS } from '@/app/lib/school/lessons'
import { finishLadderIn, finishLessonIn, finishPlanIn } from '@/app/lib/school/rules'

const NOW = Date.UTC(2026, 11, 1, 12)
const GUESSED = demoCardsOn(1).moonToken.state.address

const petsOn = (day) => {
  return new Map(Object.values(demoCardsOn(day)).map((card) => [card.state.address, card.state]))
}

const dayOf = (offset) => utcDayOf(NOW + offset * DAY)

// A book with a played day log on each of the `count` days up to NOW, with `changes` on each
// log, and that many days of play.
const bookWithLogs = (count, changes = {}) => {
  const logOf = (index) => ({ ...newDayLog(dayOf(index - count + 1)), played: true, ...changes })
  const dayLogs = Array.from({ length: count }, (_, index) => logOf(index))
  const playDays = { count, lastDay: dayOf(0) }

  return { ...newGameBook(), playDays, dayLogs }
}

// What the hook does around a rule: the rules see the sample's clock and that day's pets, and
// what the rule added goes in the day's log.
const actIn = (state, rule, realNow, ...args) => {
  const now = clockOf(state.game, realNow)
  const world = { game: state.game, care: state.care, pets: petsOn(sampleDayOf(state.game)), now }
  const result = rule(world, ...args)
  const round = rule === finishLessonIn
  const step = { before: world.game, after: result.game, change: result.change, round }
  const game = weekLoggedIn({ ...step, day: utcDayOf(now) })

  return { game, care: result.care, change: result.change }
}

// One real day in the sample: it opens, moves on one sample day, and visits with that day's
// pets, as the hook does.
const openOn = (state, realNow) => {
  const game = realDayIn(state.game, realNow)
  const now = clockOf(game, realNow)
  const pets = petsOn(sampleDayOf(game))

  return { ...state, game: visitIn({ game, care: state.care, pets, now }) }
}

const PASSED = { mistakes: 0, missed: [], right: 4 }
const NOT_PASSED = { mistakes: 3, missed: ['average.a', 'average.b', 'average.c'], right: 1 }

// Seven real days in the sample: a guess a day, the welcome back card closed each day (which
// counts the settled guesses), the Average price lesson passed on day 1 and not passed on day 2.
const sampleWeek = () => {
  const start = demoStartOf({ care: {}, now: NOW })

  return Array.from({ length: WEEK_DAYS }, (_, index) => index).reduce((state, index) => {
    const realNow = NOW + index * DAY + HOUR
    const opened = openOn(state, realNow)
    const closed = opened.game.welcome ? actIn(opened, closeWelcomeIn, realNow) : opened
    const guessed = actIn(closed, guessIn, realNow, GUESSED, 'flat')
    const lessons = [PASSED, NOT_PASSED]
    const result = lessons[index]

    return result ? actIn(guessed, finishLessonIn, realNow, 'average', result) : guessed
  }, { game: start.game, care: start.care })
}

describe('the week in review', () => {
  it('waits for 7 days of play', () => {
    const short = bookWithLogs(WEEK_DAYS - 1)

    expect(weekOf({ game: short, mealBook: {}, now: NOW })).toBeNull()
    expect(isWeekDue(short, dayOf(0))).toBe(false)
    expect(weekOf({ game: newGameBook(), mealBook: null, now: NOW })).toBeNull()
  })

  it('counts a week of the sample from what the game saved', () => {
    const { game } = sampleWeek()
    const realNow = NOW + (WEEK_DAYS - 1) * DAY + HOUR
    const week = weekOf({ game, mealBook: {}, now: clockOf(game, realNow) })

    expect(game.dayLogs).toHaveLength(WEEK_DAYS)
    expect(week.playDays).toBe(WEEK_DAYS)
    expect(week.guesses).toMatchObject({
      right: game.record.right,
      total: game.record.total,
      flat: game.record.flat
    })

    expect(week.guesses.total).toBeGreaterThan(0)
    expect(week.rounds).toEqual({ passed: 1, notPassed: 1, newLessons: 1 })
    expect(week.plan).toBeNull()
    expect(week.meals).toBeNull()
    expect(week.lines[0]).toBe('You played on 7 of the last 7 days.')
    expect(week.lines).toContain(
      'Lessons and practice: 1 round passed, 1 not passed. 1 new lesson done.'
    )
  })

  it('leaves out a part with nothing in it, and still says a lesson', () => {
    const week = weekOf({ game: bookWithLogs(WEEK_DAYS), mealBook: {}, now: NOW })

    expect(week).toMatchObject({ guesses: null, plan: null, rounds: null, meals: null })
    expect(week.lines).toEqual([
      'You played on 7 of the last 7 days.',
      'Your week 1 test is ready: 8 questions on what you learned.'
    ])

    expect(week.lesson).toEqual({
      key: 'shortWeek',
      line: WEEK_WORDS.lessons.shortWeek,
      lessonKey: 'swings'
    })
  })

  it('counts only the last 7 days, and the meals in them from the meal book', () => {
    const guesses = { right: 1, total: 2, flat: 1 }
    const game = bookWithLogs(DAY_LOGS_KEPT, { guesses })
    const fed = { type: 'fed', at: NOW - DAY, amountUsd: 1, tokens: 10, priceUsd: 0.1 }
    const skipped = { type: 'skipped', at: NOW - 2 * DAY, sick: true }
    const old = { ...fed, at: NOW - 9 * DAY }
    const mealBook = { A: { log: [old, fed, skipped] }, B: { log: [fed] } }
    const week = weekOf({ game, mealBook, now: NOW })

    expect(week.from).toBe(dayOf(-6))
    expect(week.to).toBe(dayOf(0))
    expect(week.guesses).toEqual({ right: 7, total: 14, flat: 7, random: 5 })
    expect(week.meals).toEqual({ fed: 2, skipped: 1, missed: 0 })
    expect(week.lines).toContain('Meals: 2 fed, 1 skipped, 0 missed.')
    expect(week.lines).toContain(
      'Guesses: 7 right of 14. Always saying flat got 7, and random picks get about 5.'
    )
  })

  // The tester's week said "Meals: 2 fed, 0 skipped" while OAK's daily plan, set on day 2,
  // went by with no meal on days 3, 4 and 6.
  it('counts the planned meals that went by unfed as missed, in a careless week', () => {
    const startAt = NOW - 5 * DAY
    const fedOn = (index) => ({
      type: 'fed',
      at: startAt + index * DAY + HOUR,
      dueAt: startAt + index * DAY,
      amountUsd: 3,
      tokens: 5,
      priceUsd: 0.6
    })

    const plan = { amountUsd: 3, every: 'day', startAt, pretend: true }
    const mealBook = { OAK: { plan, log: [fedOn(0), fedOn(3)] } }
    const week = weekOf({ game: bookWithLogs(WEEK_DAYS), mealBook, now: NOW })

    expect(week.meals).toEqual({ fed: 2, skipped: 0, missed: 3 })
    expect(week.lines).toContain('Meals: 2 fed, 3 missed.')
  })

  // A tester: MRKT's daily plan from day 1 (fed day 1, skipped day 3), a ghost from day 7,
  // and GLUM's daily plan from day 9 (fed days 9 and 10). Day 14 said "2 fed, 9 missed" and day
  // 8 "5 missed", where the meals due on an active plan were 3 and 4.
  // A tester never missed a day and read "6 of the last 7 days" on the welcome card, which
  // opens a day before anything is played: today counts once it is played.
  it('counts today only once it is played', () => {
    const yesterday = bookWithLogs(WEEK_DAYS)
    const opened = { ...yesterday, dayLogs: [...yesterday.dayLogs, newDayLog(dayOf(1))] }
    const startOfDay = weekOf({ game: opened, mealBook: {}, now: NOW + DAY })
    const playedLog = { ...newDayLog(dayOf(1)), played: true }
    const played = {
      ...opened,
      dayLogs: [...yesterday.dayLogs, playedLog],
      playDays: { count: WEEK_DAYS + 1, lastDay: dayOf(1) }
    }

    const endOfDay = weekOf({ game: played, mealBook: {}, now: NOW + DAY })

    expect(startOfDay.lines[0]).toBe('You played on 7 of the last 7 days.')
    expect(startOfDay.to).toBe(dayOf(0))
    expect(endOfDay.lines[0]).toBe('You played on 7 of the last 7 days.')
    expect(endOfDay.to).toBe(dayOf(1))
  })

  it('adds the week test taken that week, and not one taken before it', () => {
    const book = bookWithLogs(WEEK_DAYS)
    const test = { week: 1, day: dayOf(-2), right: 6, of: 8, grade: 'strong' }
    const old = { ...test, day: dayOf(-9) }
    const withTests = (weekTests) => ({ ...book, school: { ...book.school, weekTests } })
    const week = weekOf({ game: withTests([test]), mealBook: {}, now: NOW })

    expect(week.testTaken).toEqual({ week: 1, right: 6, of: 8 })
    expect(week.lines).toContain('Week 1 test: 6 of 8 right first time.')
    expect(weekOf({ game: withTests([old]), mealBook: {}, now: NOW }).testTaken).toBeNull()
  })

  it('counts a missed meal only on a day it was due on an active plan, never while paused', () => {
    const dayOne = NOW - 13 * DAY
    const at = (day) => dayOne + (day - 1) * DAY
    const answer = (type, day) => ({ type, at: at(day) + HOUR, dueAt: at(day) })
    const fed = (day) => ({ ...answer('fed', day), amountUsd: 5, tokens: 10, priceUsd: 0.5 })
    const plan = (day) => ({ amountUsd: 5, every: 'day', startAt: at(day), pretend: true })

    const mealBook = {
      MRKT: { plan: plan(1), log: [fed(1), answer('skipped', 3)] },
      GLUM: { plan: plan(9), log: [fed(9), fed(10)] }
    }

    const pets = { MRKT: { ...newPetGame(), mealPausedDay: utcDayOf(at(7)) } }
    const game = { ...bookWithLogs(WEEK_DAYS), pets }

    // Played on that day too, so the week ends on it.
    const playedOn = (day) => {
      return { ...game, playDays: { ...game.playDays, lastDay: utcDayOf(at(day)) } }
    }

    const weekOn = (day) => weekOf({ game: playedOn(day), mealBook, now: at(day) + 2 * HOUR })

    expect(weekOn(14).meals).toEqual({ fed: 2, skipped: 0, missed: 3 })
    expect(weekOn(14).lines).toContain('Meals: 2 fed, 3 missed.')
    expect(weekOn(8).meals).toEqual({ fed: 0, skipped: 1, missed: 4 })

    const notPaused = { ...game, pets: {} }

    expect(weekOf({ game: notPaused, mealBook, now: at(14) + 2 * HOUR }).meals.missed).toBe(9)
  })

  it('reads the guesses against random picks, and never calls a good week skill', () => {
    const weekLessonFor = (right) => {
      const game = bookWithLogs(WEEK_DAYS)
      const guesses = { right, total: 12, flat: 0 }
      const dayLogs = [{ ...game.dayLogs[0], guesses }, ...game.dayLogs.slice(1)]

      return weekOf({ game: { ...game, dayLogs }, mealBook: {}, now: NOW }).lesson
    }

    const lessonFor = (right) => weekLessonFor(right).key

    expect(lessonFor(4)).toBe('nearRandom')
    expect(weekLessonFor(4).lessonKey).toBe('plans')
    expect(lessonFor(9)).toBe('aboveRandom')
    expect(lessonFor(0)).toBe('belowRandom')
    expect(WEEK_WORDS.lessons.aboveRandom).toContain('too few to tell luck from skill')
  })

  it('picks the Beat the plan lesson after a few rounds and no guesses', () => {
    const plan = { you: 2, plan: 1, rounds: 3 }
    const game = bookWithLogs(WEEK_DAYS, { plan })
    const week = weekOf({ game, mealBook: {}, now: NOW, luckOf: luckLineOf })

    expect(week.plan).toEqual({ you: 14, plan: 7, rounds: 21 })
    expect(week.lesson.key).toBe('planRounds')
    expect(week.lines).toContain('Beat the plan: 21 rounds. You won 14, the plan won 7. Who ' +
      'wins a month is mostly luck.')
  })

  // A tester lost 8 rounds of 8 and read nothing about luck.
  it('says a lopsided few rounds can be luck', () => {
    const luck = luckLineOf({ you: 0, plan: 8 })

    expect(WEEK_WORDS.plan({ rounds: 8, you: 0, plan: 8, luck })).toBe('Beat the plan: 8 ' +
      'rounds. You won 0, the plan won 8. You won 0 of 8 so far. That can be luck: 8 rounds are ' +
      'few.')
  })
})

describe('the day log', () => {
  it('starts on the first visit of a day, once', () => {
    const pets = petsOn(1)
    const visited = visitIn({ game: newGameBook(), care: {}, pets, now: NOW })
    const again = visitIn({ game: visited, care: {}, pets, now: NOW + HOUR })

    expect(visited.dayLogs).toEqual([newDayLog(dayOf(0))])
    expect(again.dayLogs).toEqual(visited.dayLogs)
  })

  it('counts a round that did not pass, even when the book did not change', () => {
    const game = bookWithLogs(1)
    const change = { ok: true, passed: false }
    const logged = weekLoggedIn({ before: game, after: game, change, day: dayOf(0), round: true })

    expect(logged.dayLogs[0].rounds).toEqual({ passed: 0, notPassed: 1, newLessons: 0 })
    expect(weekLoggedIn({ before: game, after: game, change, day: dayOf(0) })).toBe(game)
  })

  it('keeps the newest logs and drops a broken one on its own', () => {
    const logs = bookWithLogs(DAY_LOGS_KEPT + 3).dayLogs
    const broken = { day: 'monday', guesses: { right: 1, total: 1, flat: 0 } }
    const saved = { ...newGameBook(), dayLogs: [broken, ...logs], weekSeenDay: dayOf(0) }
    const book = parseGameBook(JSON.stringify(saved))

    expect(book.dayLogs).toEqual(logs.slice(-DAY_LOGS_KEPT))
    expect(book.weekSeenDay).toBe(dayOf(0))
    expect(parseGameBook('{}')).toMatchObject({ dayLogs: [], weekSeenDay: null })
  })

  // The tester's week said "played on 7 of the last 7 days" for days the app was only open.
  it('counts a day as played only once a goal is done', () => {
    const pets = petsOn(1)
    const openedOnly = [0, 1, 2].reduce((game, offset) => {
      return visitIn({ game, care: {}, pets, now: NOW + offset * DAY })
    }, newGameBook())

    const guessed = guessIn({ game: openedOnly, care: {}, pets, now: NOW + 2 * DAY }, GUESSED, 'up')
    const played = guessed.game.dayLogs.filter((log) => log.played).map((log) => log.day)

    expect(openedOnly.dayLogs.map((log) => log.played)).toEqual([false, false, false])
    expect(openedOnly.playDays).toEqual({ count: 0, lastDay: null, firstDay: null })
    expect(played).toEqual([dayOf(2)])
    expect(guessed.game.playDays).toEqual({ count: 1, lastDay: dayOf(2), firstDay: dayOf(2) })
  })

  it('says how many days of the week had a goal done', () => {
    const logs = bookWithLogs(WEEK_DAYS).dayLogs
    const isEven = (index) => index % 2 === 0
    const halfPlayed = logs.map((log, index) => ({ ...log, played: isEven(index) }))
    const game = { ...bookWithLogs(WEEK_DAYS), dayLogs: halfPlayed }
    const week = weekOf({ game, mealBook: {}, now: NOW })

    expect(week.playDays).toBe(4)
    expect(week.lines[0]).toBe('You played on 4 of the last 7 days.')
  })

  it('reads an old log as played when something happened that day', () => {
    const quiet = { ...newDayLog(dayOf(-1)) }
    const busy = { ...newDayLog(dayOf(0)), guesses: { right: 1, total: 1, flat: 0 } }
    const isOld = ([key]) => key !== 'played'
    const oldOf = (log) => Object.fromEntries(Object.entries(log).filter(isOld))
    const saved = { ...newGameBook(), dayLogs: [oldOf(quiet), oldOf(busy)], playDays: 'old' }
    const book = parseGameBook(JSON.stringify(saved))

    expect(book.dayLogs.map((log) => log.played)).toEqual([false, true])
    expect(book.playDays).toEqual({ count: 1, lastDay: dayOf(0), firstDay: dayOf(0) })
  })
})

describe('the week on the welcome back card', () => {
  const welcome = { since: NOW - DAY, news: [], moods: [], guesses: [], gift: null }

  const viewOn = (game, offset) => {
    return gameViewOf({ game, care: {}, pets: new Map(), now: NOW + offset * DAY, mealBook: {} })
  }

  const closedOn = (game, offset) => {
    const world = { game, care: {}, pets: new Map(), now: NOW + offset * DAY }

    return closeWelcomeIn(world).game
  }

  it('shows once per 7 days, and stays in the school all along', () => {
    const game = { ...bookWithLogs(WEEK_DAYS), welcome }
    const first = viewOn(game, 0)
    const seen = closedOn(game, 0)
    const nextDay = viewOn({ ...seen, welcome }, 1)
    const weekLater = viewOn({ ...seen, welcome }, WEEK_DAYS)

    expect(first.welcome.week).toEqual(first.week)
    expect(first.week).not.toBeNull()
    expect(seen.weekSeenDay).toBe(dayOf(0))
    expect(nextDay.welcome.week).toBeNull()
    expect(nextDay.school.week).not.toBeNull()
    expect(weekLater.welcome.week).not.toBeNull()
  })

  it('has no week before 7 days of play, and closing the card then marks nothing', () => {
    const game = { ...bookWithLogs(3), welcome }

    expect(viewOn(game, 0).welcome.week).toBeNull()
    expect(viewOn(game, 0).school.week).toBeNull()
    expect(closedOn(game, 0).weekSeenDay).toBeNull()
  })
})

// The card's "Go to lesson" button opens the school lesson each line belongs to.
describe('the week\'s lesson', () => {
  it('names a school lesson for every line', () => {
    const keys = Object.keys(WEEK_WORDS.lessons)

    expect(keys.length).toBe(6)
    keys.forEach((key) => expect(WEEK_LESSON_KEYS[key]).toBeDefined())
    Object.values(WEEK_LESSON_KEYS).forEach((key) => expect(LESSON_KEYS).toContain(key))
  })
})

describe('the month ladder', () => {
  const won = { paid: 1, planPaid: 1.1, fed: 3 }

  // The ladder counts the game's days, so "Next day" in the sample opens the next month.
  it('opens the next month on the sample\'s "Next day", the same real day', () => {
    const realNow = NOW + HOUR
    const start = demoStartOf({ care: {}, now: NOW })
    const opened = openOn({ game: start.game, care: start.care }, realNow)
    const planned = actIn(opened, finishPlanIn, realNow, GUESSED, won)
    const early = actIn(planned, finishLadderIn, realNow, GUESSED, 'crash', won)
    const moved = nextDayIn({ ...planned, pets: new Map(), now: realNow })
    const nextDay = { ...planned, game: moved.game }
    const later = actIn(nextDay, finishLadderIn, realNow, GUESSED, 'crash', won)

    expect(early.change).toEqual({ ok: false, reason: 'locked' })
    expect(later.change).toMatchObject({ ok: true, cleared: true, firstClear: true })
  })

  it('says the months cleared this week, and in all', () => {
    const cleared = { plays: 1, cleared: true, best: { edge: 0.1, paid: 1, planPaid: 1.1 } }
    const months = { climb: cleared, crash: cleared, roundTrip: cleared }
    const plan = { ...newGameBook().plan, ladder: { from: 1, months } }
    const logs = bookWithLogs(WEEK_DAYS).dayLogs
    const clearsOn = (index) => ({ cleared: index < 2 ? 1 : 0 })
    const withClears = logs.map((log, index) => ({ ...log, ladder: clearsOn(index) }))
    const playDays = { count: WEEK_DAYS, lastDay: null }
    const game = { ...newGameBook(), plan, playDays, dayLogs: withClears }
    const twoMonths = { climb: cleared, crash: cleared }
    const allThisWeek = { ...game, plan: { ...plan, ladder: { from: 1, months: twoMonths } } }
    const week = weekOf({ game, mealBook: {}, now: NOW })

    expect(week.ladder).toEqual({ cleared: 2, total: 3, of: 6 })
    expect(week.lines).toContain('Month ladder: 2 cleared this week, 3 of 6 in all.')
    expect(weekOf({ game: allThisWeek, mealBook: {}, now: NOW }).lines)
      .toContain('Month ladder: 2 of 6 cleared.')

    expect(weekOf({ game: bookWithLogs(WEEK_DAYS), mealBook: {}, now: NOW }).ladder).toBeNull()
  })

  it('counts both ladders, of 12 once the second has started', () => {
    const cleared = { plays: 1, cleared: true, best: null }
    const ladder = { from: 1, months: { climb: cleared } }
    const ladderTwo = { from: 8, months: { doubleDip: cleared, lateDrop: cleared } }
    const logs = bookWithLogs(WEEK_DAYS).dayLogs
    const clearsOn = (index) => ({ cleared: index < 2 ? 1 : 0 })
    const withClears = logs.map((log, index) => ({ ...log, ladder: clearsOn(index) }))
    const playDays = { count: WEEK_DAYS, lastDay: null }
    const plan = { ...newGameBook().plan, ladder, ladderTwo }
    const game = { ...newGameBook(), plan, playDays, dayLogs: withClears }
    const before = { ...newGameBook(), dayLogs: [newDayLog(dayOf(0))] }
    const after = { ...before, plan: { ...before.plan, ladderTwo } }
    const logged = weekLoggedIn({ before, after, change: {}, day: dayOf(0) })

    expect(weekOf({ game, mealBook: {}, now: NOW }).ladder)
      .toEqual({ cleared: 2, total: 3, of: 12 })

    expect(logged.dayLogs[0].ladder).toEqual({ cleared: 2 })
  })

  it('logs the day a month was cleared, and reads old logs with no ladder as none', () => {
    const before = { ...newGameBook(), dayLogs: [newDayLog(dayOf(0))] }
    const cleared = { plays: 1, cleared: true, best: null }
    const ladder = { from: 1, months: { climb: cleared } }
    const after = { ...before, plan: { ...before.plan, ladder } }
    const logged = weekLoggedIn({ before, after, change: {}, day: dayOf(0) })
    const { ladder: none, ...old } = newDayLog(dayOf(0))

    expect(logged.dayLogs[0].ladder).toEqual({ cleared: 1 })
    expect(none).toEqual({ cleared: 0 })
    expect(parseGameBook(JSON.stringify({ dayLogs: [old] })).dayLogs[0].ladder).toEqual(none)
  })
})
