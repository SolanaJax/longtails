import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { newGameBook } from '@/app/lib/game/book'
import { gameViewOf } from '@/app/lib/game/view'
import {
  WEEK_DAYS,
  newDayLog,
  WEEK_TEST_GRADES,
  WEEK_TEST_MIN_QUESTIONS,
  WEEK_TEST_QUESTIONS,
  weekGradeOf,
  weekOf,
  weekTestDueOf
} from '@/app/lib/game/week'
import { utcDayOf } from '@/app/lib/pet/care'
import { LESSON_KEYS, lessonByKey, seenKeyOf } from '@/app/lib/school/lessons'
import {
  finishWeekTestIn,
  weekTestOf,
  weekTestSizeOf,
  weekTestsViewOf
} from '@/app/lib/school/weekTest'

const NOON = Date.UTC(2026, 11, 7, 12)
const DAY_OF_NOON = utcDayOf(NOON)
const PETS = Object.values(demoCardsOn(7)).map((card) => card.state)
const PET_MAP = new Map(PETS.map((pet) => [pet.address, pet]))

const lessonRecord = { days: 1, firstDay: '2026-12-01', lastDay: '2026-12-01', perfect: true }

// A book with these lessons done and `count` days of play.
const bookWith = ({ keys = LESSON_KEYS, count = WEEK_DAYS, school = {} } = {}) => {
  const base = newGameBook()
  const lessons = Object.fromEntries(keys.map((key) => [key, lessonRecord]))

  return {
    ...base,
    playDays: { count, lastDay: DAY_OF_NOON },
    school: { ...base.school, lessons, ...school }
  }
}

const worldOf = (game) => ({ game, care: {}, pets: PET_MAP, now: NOON })

const ALL_RIGHT = { right: 8, of: 8, missed: [], asked: [] }

const unitOfId = (id) => lessonByKey(id.split('.')[0]).unit

describe('when the week test opens', () => {
  it('opens every 7 days of play, the first with the week in review', () => {
    expect(weekTestDueOf(bookWith({ count: 6 }))).toEqual({ week: 0, open: false })
    expect(weekTestDueOf(bookWith({ count: 7 }))).toEqual({ week: 1, open: true })
    expect(weekTestDueOf(bookWith({ count: 13 }))).toEqual({ week: 1, open: true })
    expect(weekTestDueOf(bookWith({ count: 14 }))).toEqual({ week: 2, open: true })

    const game = bookWith({ count: 7 })

    expect(weekOf({ game, mealBook: {}, now: NOON })).not.toBeNull()
  })

  it('closes once taken, and waits for the next week', () => {
    const taken = finishWeekTestIn(worldOf(bookWith({ count: 9 })), ALL_RIGHT).game

    expect(weekTestDueOf(taken)).toEqual({ week: 1, open: false })
    expect(finishWeekTestIn(worldOf(taken), ALL_RIGHT).change)
      .toEqual({ ok: false, reason: 'closed' })
  })

  // A tester played from Dec 9, skipped Dec 14 (opened only) and took week 1's test on
  // Dec 16. By day 14 (Dec 22) the second test had not opened: 13 days of play, not 14.
  it('opens every 7 days from the first day of play, with 3 days played in that week', () => {
    const DEC = (day) => `2026-12-${ String(day).padStart(2, '0') }`
    const days = Array.from({ length: 14 }, (_, index) => DEC(9 + index))
    const logOf = (day) => ({ ...newDayLog(day), played: day !== DEC(14) })
    const week1 = { week: 1, day: DEC(16), right: 5, of: 8, grade: 'getting' }
    const base = bookWith({ count: 13, school: { weekTests: [week1] } })
    const game = {
      ...base,
      playDays: { count: 13, lastDay: DEC(22), firstDay: DEC(9) },
      dayLogs: days.map(logOf)
    }

    expect(weekTestDueOf(game, DEC(14))).toEqual({ week: 0, open: false })
    expect(weekTestDueOf(game, DEC(15))).toEqual({ week: 1, open: false })
    expect(weekTestDueOf(game, DEC(21))).toEqual({ week: 1, open: false })
    expect(weekTestDueOf(game, DEC(22))).toEqual({ week: 2, open: true })

    const careless = (log) => ({ ...log, played: log.day < DEC(17) || log.day === DEC(22) })
    const twoDays = { ...game, dayLogs: game.dayLogs.map(careless) }

    expect(weekTestDueOf(twoDays, DEC(22))).toEqual({ week: 2, open: false })
  })

  it('does not open, nor lead Next, when fewer than 4 questions can be built', () => {
    const sizeOf = (game) => weekTestSizeOf({ game, pets: PETS, day: DAY_OF_NOON })
    const viewOf = (game) => {
      const weekTestSize = sizeOf(game)

      return gameViewOf({ game, care: {}, pets: PET_MAP, now: NOON, weekTestSize })
    }

    const noLessons = bookWith({ keys: [] })
    const empty = viewOf(noLessons)

    expect(sizeOf(noLessons)).toBe(0)
    expect(weekTestOf({ game: noLessons, pets: PETS, day: DAY_OF_NOON })).toBeNull()
    expect(empty.school.weekTest).toMatchObject({ open: false, questions: 0 })
    expect(empty.next?.kind).not.toBe('weekTest')
    expect(empty.week.lines.join(' ')).not.toContain('test is ready')

    // Every question of the lessons done seen in the last 14 days.
    const seenAll = (game, round) => {
      const test = weekTestOf({ game, pets: PETS, day: DAY_OF_NOON })
      if (!test || round > 20) return game

      const seen = Object.fromEntries(test.questions.map((question) => {
        return [seenKeyOf(question), DAY_OF_NOON]
      }))

      const school = { ...game.school, seenLately: { ...game.school.seenLately, ...seen } }

      return seenAll({ ...game, school }, round + 1)
    }

    const allSeen = seenAll(bookWith({ keys: ['average', 'dips'] }), 0)

    expect(sizeOf(allSeen)).toBeLessThan(WEEK_TEST_MIN_QUESTIONS)
    expect(viewOf(allSeen).school.weekTest.open).toBe(false)
  })

  it('says the real count when fewer than 8 can be built, and grades and pays by it', () => {
    const game = bookWith({ keys: ['average'] })
    const weekTestSize = weekTestSizeOf({ game, pets: PETS, day: DAY_OF_NOON })
    const view = gameViewOf({ game, care: {}, pets: PET_MAP, now: NOON, weekTestSize })
    const test = weekTestOf({ game, pets: PETS, day: DAY_OF_NOON })

    expect(weekTestSize).toBe(4)
    expect(test.questions).toHaveLength(4)
    expect(view.school.weekTest).toMatchObject({ open: true, questions: 4 })
    expect(view.week.lines.at(-1))
      .toBe('Your week 1 test is ready: 4 questions on what you learned.')

    const pay = (right) => finishWeekTestIn(worldOf(game), { right, of: 4, missed: [], asked: [] })

    expect([4, 3, 2, 0].map((right) => [pay(right).change.grade, pay(right).change.treats]))
      .toEqual([['top', 3], ['strong', 2], ['getting', 1], ['again', 1]])

    const three = { right: 3, of: 3, missed: [], asked: [] }

    expect(finishWeekTestIn(worldOf(game), three).change).toEqual({ ok: false, reason: 'result' })
  })

  it('never stacks: a week not taken gives way to the next, one test at a time', () => {
    const skipped = bookWith({ count: 14 })
    const taken = finishWeekTestIn(worldOf(skipped), ALL_RIGHT).game

    expect(taken.school.weekTests.map((test) => test.week)).toEqual([2])
    expect(weekTestDueOf(taken).open).toBe(false)
  })
})

describe('the week test questions', () => {
  const game = bookWith()
  const test = weekTestOf({ game, pets: PETS, day: DAY_OF_NOON })
  const ids = test.questions.map((question) => question.id)

  it('asks 8, one maker once, and never stops at a miss', () => {
    expect(test.questions).toHaveLength(WEEK_TEST_QUESTIONS)
    expect(new Set(ids).size).toBe(ids.length)
    expect(test).toMatchObject({ week: 1, day: DAY_OF_NOON, stopsAtMiss: false })
  })

  it('asks at least one from each unit with a finished lesson', () => {
    const units = new Set(LESSON_KEYS.map((key) => lessonByKey(key).unit))
    const asked = new Set(ids.map(unitOfId))

    expect([...units].filter((unit) => !asked.has(unit))).toEqual([])

    const early = bookWith({ keys: ['mood', 'average', 'pools'] })
    const earlyTest = weekTestOf({ game: early, pets: PETS, day: DAY_OF_NOON })
    const earlyUnits = new Set(earlyTest.questions.map((question) => unitOfId(question.id)))
    const doneUnits = new Set(['mood', 'average', 'pools'].map((key) => lessonByKey(key).unit))

    expect(earlyUnits).toEqual(doneUnits)
  })

  // A maker the first pick left out, missed this week, makes it in; one missed long ago does not
  // jump the queue.
  it('puts what was missed that week first, marked again', () => {
    const testOf = (school) => {
      return weekTestOf({ game: bookWith({ school }), pets: PETS, day: DAY_OF_NOON })
    }

    const seenEntry = (question) => [seenKeyOf(question), DAY_OF_NOON]
    const seenLately = Object.fromEntries(test.questions.map(seenEntry))
    const isOther = (id) => !ids.includes(id)
    const otherIds = testOf({ seenLately }).questions.map((question) => question.id)
    const [missedId, oldId] = otherIds.filter(isOther)
    const missed = { [missedId]: '2026-12-05', [oldId]: '2026-11-20' }
    const again = testOf({ missed })
    const againIds = again.questions.map((question) => question.id)
    const isAgain = (question) => question.again === true

    expect(againIds).toContain(missedId)
    expect(againIds).not.toContain(oldId)
    expect(again.questions.filter(isAgain).map((question) => question.id)).toEqual([missedId])
  })

  it('leaves out every question seen word for word in the last 14 days', () => {
    const keys = test.questions.map(seenKeyOf)
    const seenOn = (day) => Object.fromEntries(keys.map((key) => [key, day]))
    const lately = bookWith({ school: { seenLately: seenOn('2026-11-24') } })
    const longAgo = bookWith({ school: { seenLately: seenOn('2026-11-23') } })
    const keysOf = (book) => {
      return weekTestOf({ game: book, pets: PETS, day: DAY_OF_NOON }).questions.map(seenKeyOf)
    }

    expect(keysOf(lately).filter((key) => keys.includes(key))).toEqual([])
    expect(keysOf(longAgo)).toEqual(keys)
  })

  // The tester saw the same question with another coin again within days. A maker asked in
  // the last 7 days waits while another fits, and comes back once the 7 days are over.
  it('leaves out makers asked in the last 7 days while others fit', () => {
    const askedOn = (day) => Object.fromEntries(ids.map((id) => [id, day]))
    const idsOf = (asked) => {
      const game = bookWith({ school: { asked } })

      return weekTestOf({ game, pets: PETS, day: DAY_OF_NOON }).questions.map((q) => q.id)
    }

    const lately = idsOf(askedOn('2026-12-01'))
    const recent = ids.slice(-4)
    const halfLately = idsOf(Object.fromEntries(recent.map((id) => [id, '2026-12-05'])))

    expect(lately).toHaveLength(WEEK_TEST_QUESTIONS)
    expect(lately.filter((id) => ids.includes(id))).toEqual([])
    expect(halfLately.filter((id) => recent.includes(id))).toEqual([])
    expect(idsOf(askedOn('2026-11-30'))).toEqual(ids)
  })

  it('is null while no test is open', () => {
    expect(weekTestOf({ game: bookWith({ count: 3 }), pets: PETS, day: DAY_OF_NOON })).toBeNull()
  })
})

describe('finishing the week test', () => {
  it('grades the right first tries in 4 kind steps and pays treats by grade', () => {
    const gradeOf = (right) => {
      const { change } = finishWeekTestIn(worldOf(bookWith()), { ...ALL_RIGHT, right })

      return [right, change.grade, change.treats, change.title]
    }

    expect([8, 7, 6, 5, 4, 3, 0].map(gradeOf)).toEqual([
      [8, 'top', 6, 'Full marks'],
      [7, 'strong', 4, 'Strong week'],
      [6, 'strong', 4, 'Strong week'],
      [5, 'getting', 2, 'Getting there'],
      [4, 'getting', 2, 'Getting there'],
      [3, 'again', 1, 'Worth a second look'],
      [0, 'again', 1, 'Worth a second look']
    ])

    expect(WEEK_TEST_GRADES.map((row) => row.grade)).toEqual(['top', 'strong', 'getting', 'again'])
    expect(weekGradeOf(3, 4).grade).toBe('strong')
  })

  it('remembers the week, pays, and is the learn goal', () => {
    const before = bookWith()
    const missed = ['dips.moreCoins']
    const result = { right: 7, of: 8, missed, asked: ['dips.moreCoins', 'mood.face'], seen: [] }
    const { game, change } = finishWeekTestIn(worldOf(before), result)

    expect(change).toMatchObject({
      ok: true,
      week: 1,
      right: 7,
      of: 8,
      grade: 'strong',
      treats: 4,
      line: '7 of 8 right first time. A strong week.'
    })

    expect(game.school.weekTests).toEqual([
      { week: 1, day: DAY_OF_NOON, right: 7, of: 8, grade: 'strong' }
    ])

    expect(game.treats).toBe(before.treats + 4)
    expect(game.today.learn).toBe(true)
    expect(game.school.missed).toMatchObject({ 'dips.moreCoins': DAY_OF_NOON })
  })

  it('refuses a result that does not add up', () => {
    const refusedOf = (result) => finishWeekTestIn(worldOf(bookWith()), result).change

    expect(refusedOf({ right: 9, of: 8 })).toEqual({ ok: false, reason: 'result' })
    expect(refusedOf({ right: 2, of: 9 })).toEqual({ ok: false, reason: 'result' })
    expect(refusedOf({ of: 8 })).toEqual({ ok: false, reason: 'result' })
    expect(refusedOf(null)).toEqual({ ok: false, reason: 'result' })
  })
})

describe('the week tests in School', () => {
  it('says how many were taken and the best', () => {
    const tests = [
      { week: 1, day: '2026-11-30', right: 5, of: 8, grade: 'getting' },
      { week: 2, day: '2026-12-07', right: 7, of: 8, grade: 'strong' }
    ]

    const game = bookWith({ count: 14, school: { weekTests: tests } })

    expect(weekTestsViewOf(game)).toEqual({
      open: false,
      week: 2,
      questions: 8,
      taken: 2,
      best: { right: 7, of: 8 },
      record: 'Week tests: 2 taken, best 7 of 8.'
    })

    expect(weekTestsViewOf(bookWith({ count: 2 })).record).toBeNull()
  })

  // After the day's quiz, before practice.
  it('leads Next to it, and the week in review ends with it', () => {
    const game = bookWith({ school: { quizDay: DAY_OF_NOON } })
    const view = gameViewOf({ game, care: {}, pets: new Map(), now: NOON, mealBook: {} })

    expect(view.school.weekTest).toMatchObject({ open: true, week: 1 })
    expect(view.week.lines.at(-1))
      .toBe('Your week 1 test is ready: 8 questions on what you learned.')

    expect(view.next).toMatchObject({
      kind: 'weekTest',
      line: 'Week 1 test: 8 questions, treats for every grade.'
    })
  })
})
