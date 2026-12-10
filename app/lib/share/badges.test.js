import { describe, expect, it } from 'vitest'
import { newGameBook } from '@/app/lib/game/book'
import { gameViewOf } from '@/app/lib/game/view'
import { badgeArtOf } from '@/app/lib/share/badge'
import { BADGES, badgesOf, newBadgesOf } from '@/app/lib/share/badges'
import { BADGE_ICONS } from '@/app/lib/share/badgeIcons'
import { codeOf } from '@/app/lib/share/payload'

const NOW = Date.UTC(2026, 11, 9, 12)

const FRESH = gameViewOf({ game: newGameBook(), care: {}, pets: new Map(), now: NOW })

const pet = (more) => ({
  level: { level: 1 },
  bestWalk: null,
  checkup: { open: false, answeredToday: false },
  ...more
})

const withPlan = (view, rounds) => {
  return { ...view, school: { ...view.school, planRecord: { ...view.school.planRecord, rounds } } }
}

const withTest = (view, best) => {
  const weekTest = { ...view.school.weekTest, taken: 1, best }

  return { ...view, school: { ...view.school, weekTest } }
}

const withDailies = (view, played) => {
  return { ...view, daily: { ...view.daily, record: { ...view.daily.record, played } } }
}

const withLadders = (view, one, two) => {
  const ladder = { ...view.school.ladder, cleared: one }
  const ladderTwo = { ...view.school.ladderTwo, cleared: two }

  return { ...view, school: { ...view.school, ladder, ladderTwo } }
}

// The smallest change to a fresh view that earns each badge, and nothing more.
const EARNERS = {
  firstLesson: (view) => ({ ...view, school: { ...view.school, doneKeys: ['coins'] } }),
  firstCheckup: (view) => ({
    ...view,
    pets: { a: pet({ checkup: { open: false, answeredToday: true } }) }
  }),
  firstGuess: (view) => ({ ...view, goals: { ...view.goals, guess: true } }),
  fourTreatWalk: (view) => ({ ...view, pets: { a: pet({ bestWalk: { streak: 9, treats: 4 } }) } }),
  firstRound: (view) => withPlan(view, 1),
  weekFlame: (view) => ({ ...view, flame: { ...view.flame, days: 7 } }),
  firstWeekTest: (view) => withTest(view, { right: 3, of: 8 }),
  firstMonth: (view) => withLadders(view, 1, 0),
  firstThing: (view) => ({ ...view, things: { ...view.things, owned: ['ball'] } }),
  goodPal: (view) => ({ ...view, pets: { a: pet({ level: { level: 4 } }) } }),
  fullMarks: (view) => withTest(view, { right: 8, of: 8 }),
  sage: (view) => ({ ...view, school: { ...view.school, rank: { done: 21 } } }),
  monthFlame: (view) => ({ ...view, flame: { ...view.flame, days: 30 } }),
  calendarHat: (view) => withLadders(view, 6, 0),
  sundial: (view) => withLadders(view, 6, 6),
  soulmate: (view) => ({ ...view, pets: { a: pet({ level: { level: 10 } }) } }),
  schoolDone: (view) => ({ ...view, school: { ...view.school, looks: Array(7).fill('hat') } }),
  steadyMeals: (view) => view,
  nobodyKnows: (view) => ({ ...view, calls: { ...view.calls, total: 20 } }),
  tenRounds: (view) => withPlan(view, 10),
  laidToRest: (view) => view,
  firstDaily: (view) => withDailies(view, 1),
  sevenDailies: (view) => withDailies(view, 7),
  thirtyDailies: (view) => withDailies(view, 30)
}

// What a badge needs beyond the view.
const EXTRAS = {
  steadyMeals: { meals: { due: [], plans: { a: { streak: 14 } } } },
  laidToRest: { rested: 1 }
}

// Before any play every badge says a next step: a sentence or two, each ending in a full stop.
const NEXT_STEP = /^[A-Z][^.]+\.( [A-Z0-9][^.]+\.)?$/

const earnedKeys = (view, extras) => {
  return badgesOf(view, extras).filter((badge) => badge.earned).map((badge) => badge.key)
}

describe('badges', () => {
  it('are all locked on a fresh game, each with a progress line', () => {
    const badges = badgesOf(FRESH)

    expect(badges).toHaveLength(BADGES.length)
    badges.forEach((badge) => {
      expect(badge.earned).toBe(false)
      expect(badge.progress).toMatch(NEXT_STEP)
      expect(badge.progress).not.toMatch(/Not yet/)
    })
  })

  it('can each be earned by some game', () => {
    BADGES.forEach(({ key }) => {
      const view = EARNERS[key](FRESH)

      expect(earnedKeys(view, EXTRAS[key])).toContain(key)
    })
  })

  it('stay earned once kept, even when the count drops again', () => {
    const [badge] = badgesOf(FRESH, { kept: ['weekFlame'] }).filter((each) => each.earned)

    expect(badge).toMatchObject({ key: 'weekFlame', progress: null })
  })

  it('say the next step in plain words, with how far along a badge is', () => {
    const view = withDailies({
      ...FRESH,
      flame: { ...FRESH.flame, days: 4 },
      pets: { a: pet({ level: { level: 2 } }) },
      calls: { ...FRESH.calls, total: 19 }
    }, 6)

    const byKey = Object.fromEntries(badgesOf(view).map((badge) => [badge.key, badge]))

    expect(byKey.weekFlame.progress).toBe('Keep your flame lit 3 more days. 4 of 7 so far.')
    expect(byKey.monthFlame.progress).toBe('Keep your flame lit 26 more days. 4 of 30 so far.')
    expect(byKey.goodPal.progress).toBe('Raise one pet to level 4. Your best is level 2.')
    expect(byKey.nobodyKnows.progress).toBe('Guess 1 more time. 19 of 20 so far.')
    expect(byKey.sevenDailies.progress).toBe('Play 1 more daily month. 6 of 7 played.')
    expect(byKey.fullMarks.progress).toBe('Take a week test and get every question right.')
    expect(byKey.firstLesson.progress).toBe('Finish your first lesson.')
    expect(byKey.firstDaily.progress).toBe(null)
  })

  it('want every question right for full marks', () => {
    const view = withTest(FRESH, { right: 7, of: 8 })
    const fullMarks = badgesOf(view).find((badge) => badge.key === 'fullMarks')

    expect(fullMarks).toMatchObject({
      earned: false,
      progress: 'Get every question right in a week test. Your best is 7 of 8.'
    })

  })

  it('give the rules only the new ones to keep', () => {
    const view = EARNERS.weekFlame(FRESH)

    expect(newBadgesOf(view)).toEqual(['weekFlame'])
    expect(newBadgesOf(view, { kept: ['weekFlame'] })).toEqual([])
  })

  it('pay nothing for winning Beat the plan or a daily month', () => {
    const planRecord = { ...FRESH.school.planRecord, you: 50, best: 0.5 }
    const record = { ...FRESH.daily.record, you: 50 }
    const school = { ...FRESH.school, planRecord }
    const won = { ...FRESH, school, daily: { ...FRESH.daily, record } }

    expect(earnedKeys(won)).toEqual([])
  })

  it('each open a sound share card and have art in colour and in greys', () => {
    badgesOf(FRESH).forEach((badge) => {
      expect(codeOf(badge.card)).toBeTruthy()

      const colour = badgeArtOf({ badge: badge.key })
      const grey = badgeArtOf({ badge: badge.key, earned: false })

      expect(colour).toMatchObject({ width: 12, height: 12 })
      expect(grey.paths.map((path) => path.fill)).not.toEqual(colour.paths.map((path) => path.fill))
    })

    expect(Object.keys(BADGE_ICONS)).toHaveLength(BADGES.length)
  })

  it('keep names to 3 words and how lines short', () => {
    BADGES.forEach((badge) => {
      expect(badge.name.split(' ').length).toBeLessThanOrEqual(3)
      expect(badge.how.split(' ').length).toBeLessThanOrEqual(10)
    })
  })
})
