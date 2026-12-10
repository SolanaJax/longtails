import { describe, expect, it } from 'vitest'
import {
  gameKeyOf,
  newGameBook,
  newPetGame,
  parseGameBook,
  todayIn
} from '@/app/lib/game/book'

const AT = Date.UTC(2026, 11, 7, 12)

describe('parseGameBook', () => {
  it('reads back what was saved', () => {
    const book = {
      ...newGameBook(),
      treats: 7,
      today: {
        day: '2026-12-07',
        paidPlays: 2,
        quizBonds: 1,
        gm: true,
        walk: true,
        learn: true,
        care: true,
        guess: false,
        plan: true,
        later: ['checkup|A|']
      },
      gift: { step: 3, packedDay: '2026-12-06' },
      school: {
        lessons: {
          mood: { days: 2, firstDay: '2026-12-06', lastDay: '2026-12-07', perfect: true }
        },
        quizDay: '2026-12-06',
        practiceDay: '2026-12-07',
        practicedDay: '2026-12-07',
        quizProgress: {
          day: '2026-12-07',
          ids: ['size.howBig', 'mood.face'],
          answers: [{ id: 'size.howBig', right: true }]
        },
        missed: { 'mood.face': '2026-12-06' },
        rechecks: { 'size.million': '2026-12-09' },
        asked: { 'size.howBig': '2026-12-06' },
        seenToday: { day: '2026-12-07', keys: ['size.howBig|How big?|A|B'] },
        seenLately: { 'size.howBig|How big?|A|B': '2026-12-07' },
        weekTests: [{ week: 1, day: '2026-12-07', right: 7, of: 8, grade: 'strong' }]
      },
      plan: {
        you: 1,
        plan: 4,
        rounds: 6,
        best: 0.061,
        worst: -0.088,
        ladder: {
          from: 20429,
          months: {
            climb: { plays: 2, cleared: true, best: { edge: 0.02, paid: 1.1, planPaid: 1.12 } },
            crash: { plays: 1, cleared: false, best: null }
          }
        },
        ladderTwo: {
          from: 20436,
          months: { doubleDip: { plays: 1, cleared: true, best: null } }
        }
      },
      flame: { days: 9, lastDay: '2026-12-07' },
      playDays: { count: 9, lastDay: '2026-12-07', firstDay: '2026-11-29' },
      calls: { right: 3, total: 8 },
      record: { right: 2, total: 5, flat: 3 },
      sampleDays: 2,
      things: ['ball', 'flowers'],
      practice: {
        mint: 'A',
        startedDay: '2026-12-05',
        buys: [{ day: '2026-12-05', price: 0.2, coins: 5 }],
        skipped: ['2026-12-06']
      },
      lastVisit: { at: AT, moods: { A: 'happy' } },
      welcome: {
        since: AT,
        moods: [{ mint: 'A', from: 'calm', to: 'happy' }],
        guesses: [
          {
            mint: 'B',
            choice: 'down',
            outcome: 'down',
            move: -9,
            right: true,
            treats: 2,
            at: AT,
            line: 'You said down. B fell 9%. Down.'
          }
        ],
        gift: { treats: 6 }
      },
      pets: {
        A: {
          ...newPetGame(),
          wear: 'gradCap',
          seenLevel: 2,
          bestWalk: { streak: 31, treats: 4 },
          calls: { right: 1, total: 2 },
          record: { right: 1, total: 2, flat: 1 },
          guess: { choice: 'up', at: AT },
          result: {
            choice: 'flat',
            outcome: 'down',
            move: -12,
            right: false,
            treats: 0,
            at: AT,
            line: 'You said flat. A fell 12%. Down.'
          },
          wearAuto: true,
          planPaidDay: '2026-12-07',
          quizDay: '2026-12-07',
          checkupDay: '2026-12-06',
          checkupRow: 'liquidity',
          checkupHealth: 25,
          checkupAsks: { 'problem|liquidity': { day: '2026-12-06', right: true } },
          mealPausedDay: '2026-12-05'
        }
      }
    }

    expect(parseGameBook(JSON.stringify(book))).toEqual(book)
  })

  it('drops broken pieces one by one, never the whole book', () => {
    const text = JSON.stringify({
      treats: -3,
      today: { day: 'monday', walksPaid: 1 },
      gift: { step: 2, packedDay: 5 },
      lastVisit: { at: AT, moods: { A: 'grumpy' } },
      welcome: { since: AT, moods: 'lots', guesses: [] },
      pets: {
        A: { wear: 'cape', seenLevel: 11, treatsToday: 2, guess: { choice: 'meh', at: AT } },
        B: 'nope'
      }
    })

    const book = parseGameBook(text)

    expect(book.treats).toBe(0)
    expect(book.today).toMatchObject({ day: null, paidPlays: 1 })
    expect(book.gift).toEqual({ step: 2, packedDay: null })
    expect(book.lastVisit).toBeNull()
    expect(book.welcome).toBeNull()
    expect(book.pets.A).toEqual({ ...newPetGame(), treatsToday: 2 })
    expect(book.pets.B).toEqual(newPetGame())
  })

  it('drops a guess, result and record saved before guesses were on the move', () => {
    const result = { choice: 'calm', feeling: 'sad', right: false, treats: 0, at: AT }

    const text = JSON.stringify({
      record: { right: 2, total: 5, soSo: 3 },
      pets: {
        A: {
          guessDay: '2026-12-07',
          guess: { choice: 'happy', at: AT, backed: true },
          result,
          calls: { right: 1, total: 2 }
        }
      }
    })

    const book = parseGameBook(text)

    expect(book.record).toEqual({ right: 0, total: 0, flat: 0 })
    expect(book.pets.A).toMatchObject({
      guessDay: '2026-12-07',
      guess: null,
      result: null,
      calls: { right: 1, total: 2 }
    })
  })

  it('reads a book saved before the school', () => {
    const old = {
      treats: 3,
      today: { day: '2026-12-07', walksPaid: 2, gm: true, walk: true, guess: true },
      gift: { step: 1, packedDay: '2026-12-07' }
    }

    const book = parseGameBook(JSON.stringify(old))

    expect(book.today).toEqual({
      day: '2026-12-07',
      paidPlays: 2,
      quizBonds: 0,
      gm: true,
      walk: true,
      learn: false,
      care: false,
      guess: true,
      plan: false,
      later: []
    })

    expect(book.gift).toEqual(old.gift)
    expect(book.school).toEqual({
      lessons: {},
      quizDay: null,
      practiceDay: null,
      practicedDay: null,
      quizProgress: null,
      missed: {},
      rechecks: {},
      asked: {},
      seenToday: null,
      seenLately: {},
      weekTests: []
    })

    expect(book.plan).toEqual({
      you: 0,
      plan: 0,
      rounds: 0,
      best: null,
      worst: null,
      ladder: { from: null, months: {} },
      ladderTwo: { from: null, months: {} }
    })

    expect(book.flame).toEqual({ days: 0, lastDay: null })
    expect(book.practice).toBeNull()
    expect(book.things).toEqual([])
  })

  it('reads walks and right calls saved before walks paid what was grabbed', () => {
    const old = { pets: { A: { bestWalk: { collected: 8, total: 10 }, rightCalls: 3 } } }
    const book = parseGameBook(JSON.stringify(old))

    expect(book.pets.A.bestWalk).toBeNull()
    expect(book.pets.A.calls).toEqual({ right: 3, total: 3 })
    expect(book.calls).toEqual({ right: 0, total: 0 })
  })

  it('drops broken school records alone', () => {
    const text = JSON.stringify({
      school: {
        lessons: {
          mood: { days: 3, lastDay: 'tuesday', perfect: 'yes' },
          size: { days: 0 },
          pools: 'done'
        },
        quizDay: 7,
        missed: { 'mood.face': '2026-12-06', 'bad id': '2026-12-06', 'size.howBig': 'today' },
        rechecks: 'soon'
      },
      plan: {
        you: -1,
        plan: 2,
        rounds: 2.5,
        best: 'lots',
        worst: -0.2,
        ladder: { from: 20429, months: { moon: { plays: 1, cleared: true, best: null } } }
      },

      flame: { days: 'many', lastDay: '2026-12-07' },
      practice: { mint: 'A', startedDay: '2026-12-05', buys: [{ day: 'x', price: 1, coins: 1 }] }
    })

    const book = parseGameBook(text)

    expect(book.school).toEqual({
      lessons: { mood: { days: 3, firstDay: null, lastDay: null, perfect: false } },
      quizDay: null,
      practiceDay: null,
      practicedDay: null,
      quizProgress: null,
      missed: { 'mood.face': '2026-12-06' },
      rechecks: {},
      asked: {},
      seenToday: null,
      seenLately: {},
      weekTests: []
    })

    expect(book.plan).toEqual({
      you: 0,
      plan: 2,
      rounds: 0,
      best: null,
      worst: -0.2,
      ladder: { from: null, months: {} },
      ladderTwo: { from: null, months: {} }
    })

    expect(book.flame).toEqual({ days: 0, lastDay: '2026-12-07' })
    expect(book.practice).toBeNull()
  })

  it('reads the second ladder with its own months, and old books without one', () => {
    const month = { plays: 2, cleared: true, best: null }
    const ladderTwo = { from: 20430, months: { doubleDip: month } }
    const plan = { ladder: { from: 20420, months: { climb: month } }, ladderTwo }
    const mixed = { from: 20430, months: { climb: month } }

    expect(parseGameBook(JSON.stringify({ plan })).plan.ladderTwo).toEqual(ladderTwo)
    expect(parseGameBook(JSON.stringify({ plan })).plan.ladder.months.climb).toEqual(month)
    expect(parseGameBook(JSON.stringify({ plan: { ladderTwo: mixed } })).plan.ladderTwo)
      .toEqual({ from: null, months: {} })

    expect(parseGameBook(JSON.stringify({ plan: { rounds: 3 } })).plan.ladderTwo)
      .toEqual({ from: null, months: {} })
  })

  it('survives broken or missing storage', () => {
    expect(parseGameBook('{not json')).toEqual(newGameBook())
    expect(parseGameBook(null)).toEqual(newGameBook())
    expect(parseGameBook('[1]')).toEqual(newGameBook())
  })

  it('keeps its own key per scope', () => {
    expect(gameKeyOf('demo')).toBe('longtails:game:demo')
  })
})

describe('todayIn', () => {
  it('starts the counters fresh on a new day', () => {
    const today = { ...newGameBook().today, day: '2026-12-06', gm: true }
    const book = { ...newGameBook(), today }
    const fresh = { day: '2026-12-07', gm: false, learn: false, paidPlays: 0 }

    expect(todayIn(book, '2026-12-06').gm).toBe(true)
    expect(todayIn(book, '2026-12-07')).toMatchObject(fresh)
  })
})
