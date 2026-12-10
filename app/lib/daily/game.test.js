import { describe, expect, it } from 'vitest'
import { dailyDayOf, dailyNumberOf } from '@/app/lib/daily'
import { DAILY_TREATS, NO_DAILY, finishDailyIn } from '@/app/lib/daily/game'
import { DAY } from '@/app/lib/format'
import { newGameBook, parseGameBook } from '@/app/lib/game/book'
import { laterStepIn } from '@/app/lib/game/next'
import { gameViewOf } from '@/app/lib/game/view'
import { weekOf } from '@/app/lib/game/week'
import { utcDayOf } from '@/app/lib/pet/care'
import { luckLineOf } from '@/app/lib/plan/words'
import { LESSONS } from '@/app/lib/school/lessons'

const NOON = Date.UTC(2026, 11, 9, 12)
const TODAY = utcDayOf(NOON)
const NUMBER = dailyNumberOf(TODAY)

const WON = { paid: 1, planPaid: 1.1, fed: 4, spend: [{ day: 2, usd: 4 }, { day: 29, usd: 6 }] }
const LOST = { paid: 1.2, planPaid: 1, fed: 10, spend: [{ day: 5, usd: 10 }] }
const TIED = { paid: 1, planPaid: 1.001, fed: 3, spend: [{ day: 0, usd: 3 }, { day: 29, usd: 7 }] }
const NO_BUY = { paid: 1, planPaid: 1.1, fed: 0, spend: [{ day: 29, usd: 10 }] }

const worldAt = (now, game = newGameBook()) => ({ game, care: {}, pets: new Map(), now })

const roundOf = (now, result, number = dailyNumberOf(utcDayOf(now))) => {
  return { number, day: dailyDayOf(number), result }
}

const play = (world, result, number) => {
  const { game, change } = finishDailyIn(world, roundOf(world.now, result, number))

  return { world: { ...world, game }, change }
}

describe('finishing a daily month', () => {
  it('counts the first round of today\'s month and pays 1 treat whoever won', () => {
    for (const result of [WON, LOST, TIED]) {
      const { world, change } = play(worldAt(NOON), result)

      expect(change).toMatchObject({ ok: true, counted: true, treats: DAILY_TREATS, unpaid: null })
      expect(world.game.treats).toBe(DAILY_TREATS)
      expect(world.game.daily.played).toBe(1)
    }
  })

  it('keeps who won, ties for nobody, and PlanRun\'s spend as it is', () => {
    const { world, change } = play(worldAt(NOON), WON)
    const tie = play(worldAt(NOON), TIED)
    const loss = play(worldAt(NOON), LOST)

    expect(change.winner).toBe('you')
    expect(tie.change.winner).toBeNull()
    expect(loss.change.winner).toBe('plan')
    expect(tie.change.record).toEqual({ you: 0, plan: 0, ties: 1, played: 1 })

    expect(world.game.daily.rounds).toEqual([{
      number: NUMBER,
      day: TODAY,
      paid: 1,
      planPaid: 1.1,
      fed: 4,
      winner: 'you',
      spend: WON.spend
    }])
  })

  it('counts once a day: a replay never counts or pays', () => {
    const first = play(worldAt(NOON), WON)
    const again = play({ ...first.world, now: NOON + 3_600_000 }, LOST)

    expect(again.change).toMatchObject({ ok: true, counted: false, treats: 0, unpaid: 'done' })
    expect(again.world.game).toBe(first.world.game)
    expect(again.world.game.treats).toBe(DAILY_TREATS)
  })

  it('never counts an older month or a round with no buy', () => {
    const past = play(worldAt(NOON), WON, NUMBER - 2)
    const noBuy = play(worldAt(NOON), NO_BUY)

    expect(past.change).toMatchObject({ counted: false, treats: 0, unpaid: 'past' })
    expect(noBuy.change).toMatchObject({ counted: false, treats: 0, unpaid: 'fed' })
    expect(noBuy.world.game.daily).toEqual(NO_DAILY)

    // After a round with no buy, today's month is still there to count.
    expect(play(noBuy.world, WON).change.counted).toBe(true)
  })

  it('refuses a month that is not out yet, a wrong day or no prices', () => {
    const world = worldAt(NOON)
    const refusedOf = (round) => finishDailyIn(world, round).change.reason

    expect(refusedOf(roundOf(NOON, WON, NUMBER + 1))).toBe('notYet')
    expect(refusedOf({ number: NUMBER, day: '2026-01-01', result: WON })).toBe('unknown')
    expect(refusedOf({ number: 0, day: '2026-11-30', result: WON })).toBe('unknown')
    expect(refusedOf(roundOf(NOON, { fed: 4 }))).toBe('result')
    expect(finishDailyIn(worldAt(Date.UTC(2026, 10, 20, 12)), roundOf(NOON, WON)).change.reason)
      .toBe('notYet')
  })

  it('grows the streak each day played and never takes it away after a missed day', () => {
    const days = [0, 1, 2, 5, 6]

    const after = days.reduce((world, offset) => {
      return play({ ...world, now: NOON + offset * DAY }, offset % 2 ? WON : LOST).world
    }, worldAt(NOON))

    const view = gameViewOf({ ...after, now: NOON + 10 * DAY })

    expect(after.game.daily.streak).toBe(5)
    expect(view.daily.streak).toBe(5)
    expect(view.daily.line).toBe('Daily months played: 5. A missed day never takes any away.')
  })
})

describe('the daily month in the game book', () => {
  it('reads an old save as no daily month', () => {
    const old = { ...newGameBook() }
    delete old.daily

    expect(parseGameBook(JSON.stringify(old)).daily).toEqual(NO_DAILY)
    expect(parseGameBook(JSON.stringify({ treats: 3 })).daily).toEqual(NO_DAILY)
    expect(parseGameBook(JSON.stringify({ daily: { you: -1 } })).daily).toEqual(NO_DAILY)
  })

  it('saves and reads back the rounds, dropping a broken one on its own', () => {
    const { world } = play(worldAt(NOON), WON)
    const broken = { ...world.game.daily.rounds[0], number: 'x' }
    const { daily } = world.game
    const saved = { ...world.game, daily: { ...daily, rounds: [broken, ...daily.rounds] } }

    expect(parseGameBook(JSON.stringify(world.game)).daily).toEqual(world.game.daily)
    expect(parseGameBook(JSON.stringify(saved)).daily).toEqual(world.game.daily)
  })

  it('shows today\'s month, and its result once counted', () => {
    const before = gameViewOf(worldAt(NOON)).daily
    const { world } = play(worldAt(NOON), WON)
    const after = gameViewOf(world).daily

    expect(before).toMatchObject({ open: true, number: NUMBER, day: TODAY, done: false })
    expect(before.result).toBeNull()
    expect(before.record).toEqual({ you: 0, plan: 0, ties: 0, played: 0 })
    expect(after).toMatchObject({ done: true, streak: 1, record: { you: 1, played: 1 } })
    expect(after.result.spend).toEqual(WON.spend)
    expect(gameViewOf(worldAt(Date.UTC(2026, 10, 20, 12))).daily.open).toBe(false)
  })
})

// A book with the three goals done on `day` (today), and `lessons` lessons done.
const goalsDoneBook = (lessons, day = TODAY) => {
  const book = newGameBook()
  const done = { days: 1, firstDay: day, lastDay: day, perfect: true }
  const keys = LESSONS.slice(0, lessons).map((lesson) => lesson.key)

  return {
    ...book,
    school: {
      ...book.school,
      lessons: Object.fromEntries(keys.map((key) => [key, done])),
      practicedDay: day
    },
    today: { ...book.today, day, care: true, learn: true, guess: true }
  }
}

const nextIn = (world) => gameViewOf(world).next

describe('the daily month in Next', () => {
  it('waits for the three goals', () => {
    const book = goalsDoneBook(LESSONS.length)
    const notDone = { ...book, today: { ...book.today, guess: false } }

    expect(nextIn(worldAt(NOON, notDone)).kind).not.toBe('daily')
    expect(nextIn(worldAt(NOON, book))).toEqual({
      kind: 'daily',
      mint: null,
      key: String(NUMBER),
      line: 'Today\'s month: the same month for everyone.'
    })
  })

  it('comes after the goals while lessons remain, and can be put off', () => {
    const world = worldAt(NOON, goalsDoneBook(1))
    const step = nextIn(world)

    expect(step.kind).toBe('daily')

    const putOff = { ...world, game: laterStepIn(world, step).game }

    expect(nextIn(putOff).kind).toBe('lesson')
  })

  it('leaves Next once today\'s month counted', () => {
    const { world } = play(worldAt(NOON, goalsDoneBook(LESSONS.length)), WON)

    expect(nextIn(world).kind).not.toBe('daily')
  })
})

// The sample after "Skip to tomorrow" three times: its clock runs 3 days ahead of the real one.
describe('the daily month in the sample, days ahead of the real clock', () => {
  const AHEAD = 3 * DAY
  const SAMPLE_DAY = utcDayOf(NOON + AHEAD)

  const sampleAt = (realNow, game) => ({ ...worldAt(realNow + AHEAD, game), realNow })

  it('shows the real day\'s month, never a later one', () => {
    const view = gameViewOf(sampleAt(NOON, goalsDoneBook(LESSONS.length, SAMPLE_DAY)))

    expect(view.daily).toMatchObject({ number: NUMBER, day: TODAY, done: false })
    expect(view.next).toMatchObject({ kind: 'daily', key: String(NUMBER) })
  })

  it('refuses a month that is not out on the real day, and counts the real day\'s', () => {
    const world = sampleAt(NOON, newGameBook())
    const later = finishDailyIn(world, roundOf(NOON, WON, NUMBER + 3))
    const { world: after, change } = play(world, WON, NUMBER)

    expect(later.change.reason).toBe('notYet')
    expect(change.counted).toBe(true)
    expect(after.game.daily.rounds[0]).toMatchObject({ number: NUMBER, day: SAMPLE_DAY })
  })

  it('gives no new month on a skip, only on the next real day', () => {
    const { world } = play(sampleAt(NOON, goalsDoneBook(LESSONS.length, SAMPLE_DAY)), WON, NUMBER)
    const skippedNow = world.now + DAY
    const goalsDone = goalsDoneBook(LESSONS.length, utcDayOf(skippedNow))
    const skipped = { ...world, now: skippedNow, game: { ...goalsDone, daily: world.game.daily } }
    const view = gameViewOf(skipped)
    const nextRealDay = gameViewOf({ ...skipped, realNow: NOON + DAY })

    expect(view.daily).toMatchObject({ number: NUMBER, day: TODAY, done: true, streak: 1 })
    expect(view.next.kind).not.toBe('daily')
    expect(nextRealDay.daily).toMatchObject({ number: NUMBER + 1, done: false })
    expect(nextRealDay.next).toMatchObject({ kind: 'daily', key: String(NUMBER + 1) })
  })
})

describe('the daily month in the week', () => {
  it('adds a line with the record and the luck line', () => {
    const lastDay = utcDayOf(NOON + 2 * DAY)
    const start = { ...newGameBook(), playDays: { count: 7, lastDay, firstDay: null } }

    const after = [0, 1, 2].reduce((world, offset) => {
      return play({ ...world, now: NOON + offset * DAY }, offset === 1 ? WON : LOST).world
    }, worldAt(NOON, start))

    const now = NOON + 2 * DAY
    const week = weekOf({ game: after.game, mealBook: null, now, luckOf: luckLineOf })

    expect(week.daily).toEqual({ played: 3, you: 1, plan: 2, ties: 0 })
    expect(week.lines).toContain(
      'Daily months: 3 played. You won 1, the plan won 2, 0 ties. Who wins a month is mostly luck.'
    )
  })
})
