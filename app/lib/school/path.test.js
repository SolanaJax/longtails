import { describe, expect, it } from 'vitest'
import { LESSON_KEYS } from '@/app/lib/school/lessons'
import {
  doneKeysOf,
  isLessonOpen,
  isUnitOpen,
  pathOf,
  nextStarOf,
  practicePickOf,
  rankOf,
  schoolLooksOf,
  starsOf,
  unitOpeningTomorrowOf
} from '@/app/lib/school/path'

const schoolWith = (keys, days = 1) => ({
  lessons: Object.fromEntries(keys.map((key) => {
    return [key, { days, lastDay: '2026-12-07', perfect: false }]
  })),
  quizDay: null
})

const UNIT_ONE = ['average', 'dips', 'plans']

describe('the path', () => {
  it('opens units in order and lessons inside a unit in any order', () => {
    const fresh = schoolWith([])
    const partway = schoolWith(['plans', 'average'])
    const unitDone = schoolWith(UNIT_ONE)

    expect(UNIT_ONE.every((key) => isLessonOpen(fresh, key))).toBe(true)
    expect(isLessonOpen(fresh, 'mood')).toBe(false)
    expect(isUnitOpen(partway, 2)).toBe(false)
    expect(isUnitOpen(unitDone, 2)).toBe(true)
    expect(isLessonOpen(unitDone, 'size')).toBe(true)
    expect(isLessonOpen(unitDone, 'keys')).toBe(false)
    expect(isLessonOpen(unitDone, 'astrology')).toBe(false)
  })

  it('lists the units with their lessons, looks and stars', () => {
    const path = pathOf(schoolWith(['average'], 3))

    expect(path.map((unit) => unit.look)).toEqual([
      'chefHat',
      'gradCap',
      'detective',
      'captain',
      'nightcap',
      'hardHat',
      'wizardHat'
    ])

    expect(path.map((unit) => unit.lessons.length)).toEqual([3, 3, 3, 3, 3, 3, 3])
    expect(path[4].lessons.map((lesson) => lesson.key)).toEqual(['comebacks', 'swings', 'chasing'])
    expect(path[5].lessons.map((lesson) => lesson.key)).toEqual(['slippage', 'fees', 'newCoins'])
    expect(path[6].lessons.map((lesson) => lesson.key)).toEqual(['together', 'stablecoins', 'time'])
    expect(path[0].lessons[0]).toEqual({
      key: 'average',
      title: expect.any(String),
      open: true,
      done: true,
      perfect: false,
      stars: 2
    })

    expect(path[3]).toMatchObject({ open: false, done: false })
  })

  it('opens unit 6 only once unit 5 is done', () => {
    const allTwelve = [
      'mood',
      'energy',
      'size',
      'pools',
      'holders',
      'keys',
      'average',
      'dips',
      'plans',
      'trims',
      'tooBig',
      'ghosts'
    ]

    expect(isUnitOpen(schoolWith(allTwelve), 5)).toBe(true)
    expect(isUnitOpen(schoolWith(allTwelve), 6)).toBe(false)
    expect(isUnitOpen(schoolWith([...allTwelve, 'comebacks', 'swings', 'chasing']), 6)).toBe(true)
  })

  it('opens unit 7, the long game, only once unit 6 is done', () => {
    const allFifteen = LESSON_KEYS.slice(0, 15)
    const allEighteen = LESSON_KEYS.slice(0, 18)

    expect(isUnitOpen(schoolWith(allFifteen), 7)).toBe(false)
    expect(isUnitOpen(schoolWith(allEighteen), 7)).toBe(true)
    expect(isLessonOpen(schoolWith(allEighteen), 'time')).toBe(true)
    expect(isLessonOpen(schoolWith(allFifteen), 'together')).toBe(false)
  })

  it('opens unit 7 the day after unit 6 is done', () => {
    const doneOn = (day) => ({ days: 1, firstDay: day, lastDay: day, perfect: false })
    const lessons = Object.fromEntries(LESSON_KEYS.slice(0, 18).map((key, index) => {
      return [key, doneOn(index < 15 ? '2026-12-01' : '2026-12-07')]
    }))

    const school = { lessons, quizDay: null }

    expect(isUnitOpen(school, 7, '2026-12-07')).toBe(false)
    expect(unitOpeningTomorrowOf(school, '2026-12-07')).toBe(7)
    expect(isUnitOpen(school, 7, '2026-12-08')).toBe(true)
  })

  it('keeps done lessons in path order', () => {
    expect(doneKeysOf(schoolWith(['size', 'mood']))).toEqual(['mood', 'size'])
  })
})

describe('ranks', () => {
  it.each([
    [0, 'Rookie', { name: 'Helper', at: 3 }],
    [2, 'Rookie', { name: 'Helper', at: 3 }],
    [3, 'Helper', { name: 'Keeper', at: 6 }],
    [6, 'Keeper', { name: 'Ranger', at: 9 }],
    [9, 'Ranger', { name: 'Expert', at: 12 }],
    [12, 'Expert', { name: 'Master', at: 15 }],
    [15, 'Master', { name: 'Legend', at: 18 }],
    [18, 'Legend', { name: 'Sage', at: 21 }],
    [21, 'Sage', null]
  ])('%s lessons done is %s', (done, name, next) => {
    expect(rankOf(done)).toEqual({ name, done, next })
  })
})

describe('mastery stars', () => {
  const rows = [[0, 0], [1, 1], [2, 1], [3, 2], [9, 2], [10, 3], [40, 3]]

  it.each(rows)('%s days give %s', (days, stars) => {
    expect(starsOf(days)).toBe(stars)
  })
})

describe('the lesson to practice', () => {
  it('is the finished lesson done longest ago, path order on a tie', () => {
    const school = schoolWith(['mood', 'energy', 'size'], 3)
    const older = { ...school.lessons.size, days: 1, lastDay: '2026-12-01' }
    const lessons = { ...school.lessons, size: older }

    expect(practicePickOf({ ...school, lessons }, '2026-12-07')).toEqual({
      key: 'size',
      title: 'Size',
      stars: 1,
      of: 3,
      days: 2,
      needDays: 3,
      nextStar: {
        star: 2,
        needDays: 3,
        days: 1,
        inDays: 1,
        playedToday: false,
        line: 'Star 2 comes on the 3rd day you play this lesson. Play today and it can come ' +
          'tomorrow.'
      }
    })

    expect(practicePickOf(school).key).toBe('mood')
    expect(practicePickOf(schoolWith([]))).toBeNull()
  })

  // The tester's Next led to the same practice on most days.
  it('takes the lesson whose next star a round today earns first, and rests yesterday\'s', () => {
    const day = '2026-12-07'
    const lessons = {
      mood: { days: 1, lastDay: '2026-12-01', perfect: true },
      energy: { days: 2, lastDay: '2026-12-05', perfect: true },
      size: { days: 2, lastDay: '2026-12-06', perfect: true }
    }

    expect(practicePickOf({ lessons, quizDay: null }, day).key).toBe('energy')
    expect(practicePickOf({ lessons: { size: lessons.size }, quizDay: null }, day).key).toBe('size')

    const restedOnly = { mood: lessons.mood, size: lessons.size }

    expect(practicePickOf({ lessons: restedOnly, quizDay: null }, day).key).toBe('mood')
  })

  it('says when the next star can come, a round today counted or not', () => {
    const lineOf = (days, lastDay) => nextStarOf({ days, lastDay }, '2026-12-07')?.line ?? null

    expect(lineOf(2, '2026-12-06')).toBe('A round today earns star 2.')
    expect(lineOf(2, '2026-12-07'))
      .toBe('Star 2 comes on the 3rd day you play this lesson, so tomorrow at the soonest.')

    expect(lineOf(3, '2026-12-05')).toBe(
      'Star 3 comes on the 10th day you play this lesson. Play today and it can come in 6 days.'
    )

    expect(lineOf(10, '2026-12-07')).toBeNull()
    expect(lineOf(0, null)).toBeNull()
  })

  it('counts today once: a lesson already played today stays on its days', () => {
    const school = schoolWith(['mood'], 3)
    const today = { ...school.lessons.mood, days: 2, lastDay: '2026-12-07' }
    const pick = practicePickOf({ ...school, lessons: { mood: today } }, '2026-12-07')

    expect(pick).toMatchObject({ stars: 1, days: 2, needDays: 3 })
  })

  it('needs no more days once every star is earned', () => {
    const school = schoolWith(['mood'], 3)
    const all = { ...school.lessons.mood, days: 10, lastDay: '2026-12-01' }
    const pick = practicePickOf({ ...school, lessons: { mood: all } }, '2026-12-07')

    expect(pick).toMatchObject({ stars: 3, days: 11, needDays: null })
  })
})

describe('school looks', () => {
  it('come one per finished unit', () => {
    expect(schoolLooksOf(schoolWith([]))).toEqual([])
    expect(schoolLooksOf(schoolWith(UNIT_ONE))).toEqual(['chefHat'])
    expect(schoolLooksOf(schoolWith([...UNIT_ONE, 'pools', 'holders', 'keys'])))
      .toEqual(['chefHat', 'detective'])
  })
})
