import { describe, expect, it } from 'vitest'
import { LESSON_KEYS } from '@/app/lib/school/lessons'
import {
  NEW_LESSONS_A_DAY,
  doneKeysOf,
  newLessonsOn,
  nextLessonOf,
  pathOf,
  nextStarOf,
  practicePickOf,
  rankOf,
  schoolLooksOf,
  starsOf,
  tourOf
} from '@/app/lib/school/path'

const schoolWith = (keys, days = 1) => ({
  lessons: Object.fromEntries(keys.map((key) => {
    return [key, { days, lastDay: '2026-12-07', perfect: false }]
  })),
  quizDay: null
})

const BUYING = ['average', 'plans', 'dips']

const TOUR = [
  'mood',
  'average',
  'pools',
  'trims',
  'comebacks',
  'slippage',
  'together',
  'energy',
  'plans',
  'holders',
  'tooBig',
  'swings',
  'fees',
  'stablecoins',
  'size',
  'dips',
  'keys',
  'ghosts',
  'chasing',
  'newCoins',
  'time'
]

describe('the path', () => {
  // The owner's complaint: three lessons in a row about average price, and the rest locked
  // behind tomorrow.
  it('leads round the units, so the first seven lessons are seven different ideas', () => {
    const path = pathOf(schoolWith([]))

    expect(tourOf(path).map((lesson) => lesson.key)).toEqual(TOUR)
    expect(new Set(TOUR).size).toBe(LESSON_KEYS.length)
    expect(nextLessonOf(path)).toBe('mood')
    expect(nextLessonOf(pathOf(schoolWith(['mood'])))).toBe('average')
    expect(nextLessonOf(pathOf(schoolWith(['mood', 'average', 'trims'])))).toBe('pools')
    expect(nextLessonOf(pathOf(schoolWith(TOUR.slice(0, 7))))).toBe('energy')
    expect(nextLessonOf(pathOf(schoolWith(LESSON_KEYS)))).toBe(null)
  })

  it('keeps a lesson after the ones before it in its own unit', () => {
    const path = pathOf(schoolWith([]))

    const isOutOfTurn = (unit) => {
      const places = unit.lessons.map((lesson) => TOUR.indexOf(lesson.key))
      const isEarly = (place, index) => index > 0 && place < places[index - 1]

      return places.some(isEarly)
    }

    expect(path.filter(isOutOfTurn)).toEqual([])
  })

  it('lists the units with their lessons, looks and stars, none of them locked', () => {
    const path = pathOf(schoolWith(['average'], 3))

    expect(path.map((unit) => unit.look)).toEqual([
      'gradCap',
      'chefHat',
      'detective',
      'captain',
      'nightcap',
      'hardHat',
      'wizardHat'
    ])

    expect(path.map((unit) => unit.lessons.length)).toEqual([3, 3, 3, 3, 3, 3, 3])
    expect(path[0].lessons.map((lesson) => lesson.key)).toEqual(['mood', 'energy', 'size'])
    expect(path[4].lessons.map((lesson) => lesson.key)).toEqual(['comebacks', 'swings', 'chasing'])
    expect(path[5].lessons.map((lesson) => lesson.key)).toEqual(['slippage', 'fees', 'newCoins'])
    expect(path[6].lessons.map((lesson) => lesson.key)).toEqual(['together', 'stablecoins', 'time'])
    expect(path[1].lessons[0]).toEqual({
      key: 'average',
      title: expect.any(String),
      done: true,
      perfect: false,
      stars: 2
    })

    expect(path[3]).toMatchObject({ done: false })
    expect(path.flatMap((unit) => Object.keys(unit))).not.toContain('locked')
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

  // A reviewer: mood on 4 days, energy on 3, average done today. The pick was average, which
  // can't be practiced today, so Next and the path showed no practice at all.
  it('skips a lesson played today while another finished one can be practiced', () => {
    const day = '2026-12-07'
    const lessons = {
      mood: { days: 4, firstDay: '2026-12-01', lastDay: '2026-12-05', perfect: true },
      energy: { days: 3, firstDay: '2026-12-02', lastDay: '2026-12-04', perfect: true },
      average: { days: 1, firstDay: day, lastDay: day, perfect: true }
    }

    const pick = practicePickOf({ lessons, quizDay: null }, day)

    expect(['mood', 'energy']).toContain(pick.key)
    expect(pick.nextStar.playedToday).toBe(false)

    const allToday = { average: lessons.average }

    expect(practicePickOf({ lessons: allToday, quizDay: null }, day).key).toBe('average')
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

describe('the new lessons of a day', () => {
  it('counts the lessons first finished that day, never a replay', () => {
    const day = '2026-12-07'
    const lessons = {
      mood: { days: 2, firstDay: '2026-12-06', lastDay: day, perfect: true },
      average: { days: 1, firstDay: day, lastDay: day, perfect: true },
      pools: { days: 1, firstDay: day, lastDay: day, perfect: false }
    }

    expect(newLessonsOn({ lessons }, day)).toBe(2)
    expect(newLessonsOn({ lessons }, '2026-12-08')).toBe(0)
    expect(newLessonsOn({ lessons: {} }, day)).toBe(0)
    expect(NEW_LESSONS_A_DAY).toBe(3)
  })
})

describe('school looks', () => {
  it('come one per finished unit', () => {
    expect(schoolLooksOf(schoolWith([]))).toEqual([])
    expect(schoolLooksOf(schoolWith(BUYING))).toEqual(['chefHat'])
    expect(schoolLooksOf(schoolWith([...BUYING, 'pools', 'holders', 'keys'])))
      .toEqual(['chefHat', 'detective'])
  })
})
