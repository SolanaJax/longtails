import { describe, expect, it } from 'vitest'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { DAY } from '@/app/lib/format'
import { newGameBook, newPetGame } from '@/app/lib/game/book'
import { finishWalkIn } from '@/app/lib/game/rules'
import {
  LESSON_KEYS,
  QUESTIONS_PER_LESSON,
  isDueAgainFor,
  lessonOf,
  practiceLessonOf,
  quizOf,
  seenKeyOf
} from '@/app/lib/school/lessons'
import {
  PLAN_FED_TO_PAY,
  answerQuizIn,
  askedIdsOf,
  dealQuizIn,
  dayNumberOf,
  finishLadderIn,
  finishLessonIn,
  finishPlanIn,
  finishPracticeIn,
  finishQuizIn,
  SEEN_DAYS,
  SEEN_KEPT_MOST,
  reviewsAfter,
  seeLadderIn,
  seenLatelyKeysOf,
  withLadderTwoStarted,
  withSeenLately
} from '@/app/lib/school/rules'
import { LADDER, LADDER_TWO, ladderOpenOf } from '@/app/lib/plan/ladder'

// 2026-12-07 at 12:00 UTC.
const NOON = Date.UTC(2026, 11, 7, 12)

const pets = new Map(['A', 'B', 'C', 'D', 'E', 'F'].map((mint) => {
  return [mint, { address: mint, mood: 'calm', stage: 'adult', isStablecoin: false }]
}))

const lessonsDone = (keys) => Object.fromEntries(keys.map((key) => {
  return [key, { days: 1, firstDay: '2026-12-06', lastDay: '2026-12-06', perfect: false }]
}))

const UNITS_1_TO_3 = [
  'average',
  'dips',
  'plans',
  'mood',
  'energy',
  'size',
  'pools',
  'holders',
  'keys'
]

const schoolOf = (done) => ({ lessons: lessonsDone(done), quizDay: null, missed: {}, asked: {} })

const worldOf = ({ game = {}, now = NOON, done = [] } = {}) => ({
  game: { ...newGameBook(), school: schoolOf(done), ...game },
  care: {},
  pets,
  now
})

const next = (world, result, now = world.now) => ({ ...world, game: result.game, now })

const PASS = { mistakes: 0, missed: [] }

describe('finishing a lesson', () => {
  it('pays 3 with no mistakes, 2 with 1 or 2, none with 3, and nothing on a replay', () => {
    const treatsFor = (result) => finishLessonIn(worldOf(), 'dips', result).change.treats

    expect(treatsFor({ mistakes: 0, missed: [] })).toBe(3)
    expect(treatsFor({ mistakes: 1, missed: ['dips.dayKind'] })).toBe(2)
    expect(treatsFor({ mistakes: 2, missed: ['dips.dayKind'] })).toBe(2)

    // A third wrong answer, a retry's included, stops the round: it pays nothing.
    expect(treatsFor({ mistakes: 3, missed: ['dips.dayKind'] })).toBe(0)

    const missed = ['average.twoBuys']
    const first = finishLessonIn(worldOf(), 'average', { mistakes: 1, missed })
    const replay = finishLessonIn(next(worldOf(), first), 'average', { mistakes: 0, missed: [] })

    expect(first.change).toMatchObject({ ok: true, treats: 2, first: true, perfect: false })
    expect(replay.change).toMatchObject({ ok: true, treats: 0, first: false, perfect: true })
    expect(replay.game.treats).toBe(2)
    expect(replay.game.school.lessons.average)
      .toMatchObject({ perfect: true, firstDay: '2026-12-07' })
  })

  it('does not pass with more than 2 first tries wrong: nothing paid, done or counted', () => {
    const missed = ['dips.dayKind', 'dips.moreCoins', 'dips.planOnDip']
    const asked = [...missed, 'dips.dipOrDrain', 'dips.fellMore', 'dips.twoBuys']
    const world = worldOf({ game: { flame: { days: 2, lastDay: '2026-12-06' } } })
    const failed = finishLessonIn(world, 'dips', { mistakes: 6, missed, asked })

    expect(failed.change).toEqual({
      ok: true,
      passed: false,
      right: 3,
      of: 6,
      stopped: false,
      line: 'Not yet. 3 of 6 right. Try again?',
      treats: 0,
      first: true,
      perfect: false,
      starsBefore: 0,
      stars: 0,
      star: null,
      nextStar: null,
      rankBefore: 'Rookie',
      rankAfter: 'Rookie',
      unitDone: null,
      look: null,
      wearPick: null,
      pretendPlanOpened: false,
      giftPacked: false,
      milestone: null
    })

    expect(failed.game.treats).toBe(0)
    expect(failed.game.school.lessons.dips).toBeUndefined()
    expect(failed.game.today.learn).toBe(false)
    expect(failed.game.flame).toEqual(world.game.flame)
    expect(Object.keys(failed.game.school.missed)).toEqual(missed)

    const again = finishLessonIn(next(world, failed), 'dips', { mistakes: 1, missed: [missed[0]] })

    expect(again.change).toMatchObject({ passed: true, treats: 2, first: true, line: null })
    expect(finishLessonIn(world, 'dips', {}).change).toMatchObject({
      passed: false,
      right: null,
      of: null,
      line: 'Not yet. Try again?'
    })
  })

  it('passes with 2 first tries wrong, and says the round\'s size', () => {
    const missed = ['dips.dayKind', 'dips.moreCoins']
    const asked = [...missed, 'dips.dipOrDrain', 'dips.fellMore']
    const { change } = finishLessonIn(worldOf(), 'dips', { mistakes: 2, missed, asked })

    expect(change).toMatchObject({ passed: true, right: 2, of: 4, line: null, treats: 2 })
  })

  it('counts a real round: its 4 questions, the first tries wrong among them', () => {
    const pets = Object.values(DEMO_CARDS).map((card) => card.state)
    const asked = lessonOf('average', pets, '2026-12-07').questions.map((question) => question.id)
    const finish = (missed) => finishLessonIn(worldOf(), 'average', { missed, asked }).change

    expect(new Set(asked).size).toBe(QUESTIONS_PER_LESSON)
    expect(finish(asked.slice(0, 2))).toMatchObject({ passed: true, right: 2, of: 4 })
    expect(finish(asked.slice(0, 3)).line).toBe('Not yet. 1 of 4 right. Try again?')
    expect(finish(asked).line).toBe('Not yet. 0 of 4 right. Try again?')
  })

  it('keeps the questions missed on the way, for the quizzes', () => {
    const missed = ['mood.face', 'mood.isUp', 'not an id']
    const { game } = finishLessonIn(worldOf(), 'average', { mistakes: 2, missed })

    expect(game.school.missed).toEqual({ 'mood.face': '2026-12-07', 'mood.isUp': '2026-12-07' })
  })

  it('marks the round\'s questions asked, in a lesson and in practice', () => {
    const asked = ['average.whyUnder', 'average.sum', 'not an id']
    const lesson = finishLessonIn(worldOf(), 'average', { mistakes: 0, asked })
    const done = worldOf({ done: ['mood'] })
    const practice = finishPracticeIn(done, 'mood', { mistakes: 0, asked: ['mood.face'] })

    expect(lesson.game.school.asked).toEqual({
      'average.whyUnder': '2026-12-07',
      'average.sum': '2026-12-07'
    })

    expect(practice.game.school.asked).toEqual({ 'mood.face': '2026-12-07' })
  })

  it('refuses a locked or unknown lesson', () => {
    expect(finishLessonIn(worldOf(), 'pools', { mistakes: 0 }).change)
      .toEqual({ ok: false, reason: 'locked' })

    expect(finishLessonIn(worldOf(), 'astrology', {}).change)
      .toEqual({ ok: false, reason: 'unknown' })
  })

  it('earns stars on different UTC days only, with a bonus for each new one', () => {
    const once = finishLessonIn(worldOf(), 'average', { mistakes: 0 })
    const sameDay = finishLessonIn(next(worldOf(), once, NOON + 1000), 'average', { mistakes: 0 })
    const days = [1, 2].map((count) => NOON + count * DAY)
    const second = finishLessonIn({ ...next(worldOf(), sameDay), now: days[0] }, 'average', PASS)
    const third = finishLessonIn({ ...next(worldOf(), second), now: days[1] }, 'average', PASS)

    expect(sameDay.game.school.lessons.average.days).toBe(1)
    expect(second.change).toMatchObject({ stars: 1, star: null, treats: 0 })
    expect(third.game.school.lessons.average.days).toBe(3)

    expect(third.change).toMatchObject({
      starsBefore: 1,
      stars: 2,
      treats: 2,
      star: { stars: 2, of: 3, treats: 2, line: 'New star for Average price: 2 of 3.' }
    })

    const fourthDay = { ...next(worldOf(), third), now: NOON + 3 * DAY }
    const fourth = finishLessonIn(fourthDay, 'average', PASS)

    expect(fourth.change).toMatchObject({ starsBefore: 2, stars: 2, star: null, treats: 0 })
  })

  it('opens unit 2 the moment unit 1 is done, and later units the UTC day after', () => {
    const today = { days: 1, firstDay: '2026-12-07', lastDay: '2026-12-07', perfect: true }
    const school = { ...schoolOf([]), lessons: { average: today, dips: today } }
    const unitOne = finishLessonIn(worldOf({ game: { school } }), 'plans', { mistakes: 0 })

    expect(finishLessonIn(next(worldOf(), unitOne), 'mood', { mistakes: 0 }).change.ok).toBe(true)

    const lessons = Object.fromEntries(UNITS_1_TO_3.slice(0, 5).map((key) => [key, today]))
    const school2 = { ...schoolOf([]), lessons }
    const done = finishLessonIn(worldOf({ game: { school: school2 } }), 'size', { mistakes: 0 })
    const sameDay = next(worldOf(), done, NOON + 1000)
    const tomorrow = next(worldOf(), done, NOON + DAY)

    expect(finishLessonIn(sameDay, 'pools', { mistakes: 0 }).change)
      .toEqual({ ok: false, reason: 'locked' })

    expect(finishLessonIn(tomorrow, 'pools', { mistakes: 0 }).change.ok).toBe(true)
  })

  it('unlocks a finished unit\'s look and puts it on no pet: the player picks who wears it', () => {
    const chosen = { ...newPetGame(), wear: 'bow' }
    const ghost = { address: 'G', mood: 'calm', stage: 'ghost', isStablecoin: false }
    const fake = { address: 'X', mood: 'calm', stage: 'adult', cantSell: true }
    const egg = { address: 'E0', mood: 'calm', stage: 'egg', isStablecoin: false }
    const withOthers = new Map([...pets, ['G', ghost], ['X', fake], ['E0', egg]])
    const world = {
      ...worldOf({ done: ['average', 'dips'], game: { pets: { B: chosen } } }),
      pets: withOthers
    }

    const { game, change } = finishLessonIn(world, 'plans', PASS)

    expect(game.pets.A?.wear ?? null).toBeNull()
    expect(game.pets.B.wear).toBe('bow')
    expect(change.wearPick).toEqual({ look: 'chefHat', mints: ['A', 'B', 'C', 'D', 'E', 'F'] })
    expect(finishLessonIn(world, 'dips', PASS).change.wearPick).toBeNull()
  })

  it('says when it changes the rank, finishes a unit and opens the pretend plan ask', () => {
    const unit = finishLessonIn(worldOf({ done: ['average', 'dips'] }), 'plans', { mistakes: 0 })
    const size = finishLessonIn(worldOf({ done: UNITS_1_TO_3.slice(0, 5) }), 'size', PASS)

    expect(unit.change).toMatchObject({
      rankBefore: 'Rookie',
      rankAfter: 'Helper',
      unitDone: 1,
      look: 'chefHat',
      pretendPlanOpened: true
    })

    expect(size.change).toMatchObject({ unitDone: 2, look: 'gradCap', pretendPlanOpened: false })
  })

  it('counts as the learn goal and lights the flame', () => {
    const flame = { days: 2, lastDay: '2026-12-06' }
    const { game, change } = finishLessonIn(worldOf({ game: { flame } }), 'average', PASS)

    expect(game.today.learn).toBe(true)
    expect(game.flame).toEqual({ days: 3, lastDay: '2026-12-07' })
    expect(change.milestone).toBe(3)
  })
})

describe('a round that stopped early', () => {
  const ids = ['dips.dayKind', 'dips.moreCoins', 'dips.planOnDip', 'dips.fellMore']

  // Three first tries missed out of the first four asked: the round stops at the third miss.
  const missed = ['dips.dayKind', 'dips.moreCoins', 'dips.fellMore']
  const stopped = { mistakes: 3, missed, right: 1, stopped: true }

  it('asked only the questions up to the stop, in the round\'s order', () => {
    const early = { mistakes: 3, missed: ids.slice(0, 3), right: 0, stopped: true }

    expect(askedIdsOf(ids, stopped)).toEqual(ids)
    expect(askedIdsOf(ids, early)).toEqual(ids.slice(0, 3))
    expect(askedIdsOf(ids, { mistakes: 0, missed: [] })).toEqual(ids)
  })

  it('does not pass a lesson, says why, and counts only what it asked', () => {
    const early = { mistakes: 3, missed: ids.slice(0, 3), right: 0, stopped: true }
    const failed = finishLessonIn(worldOf(), 'dips', { ...early, asked: askedIdsOf(ids, early) })

    expect(failed.change).toMatchObject({
      ok: true,
      passed: false,
      stopped: true,
      right: 0,
      of: 3,
      treats: 0,
      line: 'Not yet. You had 3 wrong answers, so the round stopped. Try again?'
    })

    expect(failed.game.school.lessons.dips).toBeUndefined()
    expect(Object.keys(failed.game.school.asked)).toEqual(ids.slice(0, 3))
    expect(Object.keys(failed.game.school.missed)).toEqual(ids.slice(0, 3))
  })

  it('never passes, even with few misses, and does not pass a practice', () => {
    const few = { mistakes: 1, missed: ['dips.dayKind'], right: 1, stopped: true }
    const lesson = finishLessonIn(worldOf(), 'dips', few)
    const practice = finishPracticeIn(worldOf({ done: ['dips'] }), 'dips', stopped)

    expect(lesson.change).toMatchObject({ passed: false, stopped: true, treats: 0 })
    expect(practice.change).toMatchObject({
      passed: false,
      stopped: true,
      treats: 0,
      paid: false,
      learned: false,
      nextStar: null
    })

    expect(practice.game.school.practicedDay ?? null).toBeNull()
  })

  // The tester's round went on after a miss on "One more look": a retry's miss counts, so the
  // round stops at the third wrong answer of any kind, here two questions missed and one retry.
  it('counts a miss on the retry as a miss', () => {
    const asked = ids.slice(0, 2)
    const retryMissed = { mistakes: 3, missed: asked, right: 0, stopped: true, asked }
    const lesson = finishLessonIn(worldOf(), 'dips', retryMissed)

    expect(lesson.change).toMatchObject({
      passed: false,
      stopped: true,
      right: 0,
      of: 2,
      line: 'Not yet. You had 3 wrong answers, so the round stopped. Try again?'
    })

    const finished = { mistakes: 3, missed: ['dips.dayKind', 'dips.moreCoins'], asked: ids }

    expect(finishLessonIn(worldOf(), 'dips', finished).change)
      .toMatchObject({ passed: false, right: 2, of: 4, line: 'Not yet. 2 of 4 right. Try again?' })

    const twoWrong = { mistakes: 2, missed: ['dips.dayKind'], asked: ids }

    expect(finishLessonIn(worldOf(), 'dips', twoWrong).change).toMatchObject({ passed: true })
  })
})

describe('the daily quiz', () => {
  it('needs a finished lesson', () => {
    expect(finishQuizIn(worldOf(), { right: 3 }).change).toEqual({ ok: false, reason: 'noLessons' })
  })

  // The tester's "Try again tomorrow" was followed by a fresh quiz at once.
  it('pays 1 treat per right answer, 3 at most, and is closed for the rest of the UTC day', () => {
    const world = worldOf({ done: ['mood'] })
    const treatsFor = (right) => finishQuizIn(world, { right, missed: [] }).change.treats
    const allRight = finishQuizIn(world, { right: 3 })
    const done = next(world, allRight)
    const answer = { id: 'mood.face', right: true, ids: ['mood.face'] }
    const tomorrow = next(world, allRight, NOON + DAY)

    expect([5, 3, 2, 1, 0].map(treatsFor)).toEqual([3, 3, 2, 1, 0])
    expect(finishQuizIn(done, { right: 3 }).change).toEqual({ ok: false, reason: 'doneToday' })
    expect(dealQuizIn(done, ['mood.face']).change).toEqual({ ok: false, reason: 'doneToday' })
    expect(answerQuizIn(done, answer).change).toEqual({ ok: false, reason: 'doneToday' })
    expect(finishQuizIn(tomorrow, { right: 3 }).change).toMatchObject({ ok: true, treats: 3 })
  })

  // The tester's quiz repeated the day's lesson questions word for word.
  it('never asks what today\'s lessons or practice asked word for word', () => {
    const samplePets = Object.values(DEMO_CARDS).map((card) => card.state)
    const done = ['average', 'dips', 'plans']
    const day = '2026-12-07'
    const lessons = done.map((key) => lessonOf(key, samplePets, day))
    const keys = lessons.flatMap((lesson) => lesson.questions.map(seenKeyOf))
    const free = quizOf(done, samplePets, day)
    const seenToday = { day, keys: [...keys, ...free.questions.map(seenKeyOf)] }
    const quiz = quizOf(done, samplePets, day, 0, { seenToday })
    const repeats = quiz.questions.map(seenKeyOf).filter((key) => seenToday.keys.includes(key))
    const lastDay = { seenToday: { ...seenToday, day: '2026-12-06' } }
    const yesterday = quizOf(done, samplePets, day, 0, lastDay)

    expect(quiz.questions.length).toBeGreaterThan(0)
    expect(repeats).toEqual([])
    expect(yesterday.questions.map(seenKeyOf)).toEqual(free.questions.map(seenKeyOf))
  })

  it('keeps what today\'s lessons and practice showed, for today only', () => {
    const seen = ['dips.dayKind|What kind of day?|dip|crash']
    const lesson = finishLessonIn(worldOf(), 'dips', { ...PASS, seen })
    const practice = finishPracticeIn(
      next(worldOf(), lesson),
      'dips',
      { ...PASS, seen: ['dips.fellMore|Which fell more?|A|B', 'not a key'] }
    )

    const tomorrow = finishLessonIn(next(worldOf(), practice, NOON + DAY), 'average', PASS)

    expect(lesson.game.school.seenToday).toEqual({ day: '2026-12-07', keys: seen })
    expect(practice.game.school.seenToday.keys)
      .toEqual([...seen, 'dips.fellMore|Which fell more?|A|B'])

    expect(tomorrow.game.school.seenToday).toEqual({ day: '2026-12-08', keys: [] })
  })

  it('counts as the learn goal from 2 right', () => {
    const world = worldOf({ done: ['mood'] })

    expect(finishQuizIn(world, { right: 2 }).game.today.learn).toBe(true)
    expect(finishQuizIn(world, { right: 1 }).change).toMatchObject({ learned: false })
    expect(finishQuizIn(world, { right: 1 }).game.today.learn).toBe(false)
  })

  it('keeps what it asked for 7 days, and what was missed until it is answered right', () => {
    const missedBefore = { 'mood.face': '2026-12-01', 'size.howBig': '2026-12-01' }
    const askedBefore = {
      'size.million': '2026-11-30',
      'mood.isUp': '2026-12-04',
      'energy.asleep': '2026-12-06'
    }

    const school = { ...schoolOf(['mood']), missed: missedBefore, asked: askedBefore }
    const world = worldOf({ game: { school } })
    const asked = ['mood.face', 'size.howBig', 'mood.didBetter']

    const { game } = finishQuizIn(world, { right: 2, missed: ['size.howBig'], asked })

    expect(game.school.missed).toEqual({ 'size.howBig': '2026-12-07' })

    expect(game.school.asked).toEqual({
      'mood.isUp': '2026-12-04',
      'energy.asleep': '2026-12-06',
      'mood.face': '2026-12-07',
      'size.howBig': '2026-12-07',
      'mood.didBetter': '2026-12-07'
    })
  })
})

describe('dealing the daily quiz', () => {
  const ids = ['mood.face', 'mood.isUp', 'mood.didBetter']

  it('keeps the dealt questions all day, before any answer and after', () => {
    const world = worldOf({ done: ['mood'] })
    const dealt = dealQuizIn(world, ids)
    const again = dealQuizIn(next(world, dealt), ['mood.other', 'mood.face', 'mood.isUp'])
    const answered = answerQuizIn(next(world, dealt), { id: 'mood.face', right: true, ids: [] })

    expect(dealt.change).toEqual({ ok: true, dealt: true })
    expect(dealt.game.school.quizProgress).toEqual({ day: '2026-12-07', ids, answers: [] })
    expect(again.change).toEqual({ ok: true, dealt: false })
    expect(again.game).toBe(dealt.game)
    expect(answered.game.school.quizProgress.ids).toEqual(ids)
  })

  it('deals again on a new day, and refuses with no lesson done or no ids', () => {
    const world = worldOf({ done: ['mood'] })
    const dealt = dealQuizIn(world, ids)
    const tomorrow = dealQuizIn(next(world, dealt, NOON + DAY), ['mood.other'])

    expect(tomorrow.game.school.quizProgress)
      .toEqual({ day: '2026-12-08', ids: ['mood.other'], answers: [] })

    expect(dealQuizIn(worldOf(), ids).change).toEqual({ ok: false, reason: 'noLessons' })
    expect(dealQuizIn(world, []).change).toEqual({ ok: false, reason: 'badIds' })
  })
})

describe('practice', () => {
  const practiced = (world, mistakes = 0) => {
    return finishPracticeIn(world, 'mood', { mistakes, missed: [] })
  }

  it('is only for a finished lesson', () => {
    expect(practiced(worldOf()).change).toEqual({ ok: false, reason: 'notDone' })
    expect(finishPracticeIn(worldOf(), 'astrology', {}).change)
      .toEqual({ ok: false, reason: 'unknown' })
  })

  it('does not pass with more than 2 first tries wrong, so the practice step stays', () => {
    const world = worldOf({ done: ['mood'] })
    const missed = ['mood.face', 'mood.isUp', 'mood.didBetter']
    const failed = finishPracticeIn(world, 'mood', { mistakes: 3, missed, asked: missed })

    expect(failed.change).toMatchObject({
      ok: true,
      passed: false,
      right: 0,
      of: 3,
      line: 'Not yet. 0 of 3 right. Try again?',
      treats: 0,
      paid: false,
      learned: false,
      star: null
    })

    expect(failed.game.school.practicedDay ?? null).toBeNull()
    expect(failed.game.school.lessons.mood).toEqual(world.game.school.lessons.mood)
    expect(failed.game.today.learn).toBe(false)
  })

  it('says why a passed round paid no treat, with the rule in it', () => {
    const world = worldOf({ done: ['mood'] })
    const perfect = practiced(world)
    const later = practiced(next(world, perfect))
    const wrong = practiced(world, 1)

    expect(perfect.change).toMatchObject({ paid: true, unpaid: null, unpaidLine: null })
    expect(later.change).toMatchObject({
      paid: false,
      unpaid: 'today',
      unpaidLine: 'Practice pays 1 treat once a day, and today\'s is already paid.'
    })

    expect(wrong.change).toMatchObject({
      paid: false,
      unpaid: 'mistakes',
      unpaidLine: 'Practice pays 1 treat only for a round with no wrong answers.'
    })
  })

  // Stars come on the 1st, 3rd and 10th day a lesson is played.
  it('says when the next star can come, true to STAR_DAYS', () => {
    const lineOf = (days, lastDay) => {
      const record = { days, firstDay: '2026-11-01', lastDay, perfect: false }
      const game = { school: { ...schoolOf([]), lessons: { mood: record } } }

      return practiced(worldOf({ game })).change.nextStar
    }

    expect(lineOf(1, '2026-12-06')).toEqual({
      star: 2,
      needDays: 3,
      days: 2,
      inDays: 1,
      playedToday: true,
      line: 'Star 2 comes on the 3rd day you play this lesson, so tomorrow at the soonest.'
    })

    expect(lineOf(2, '2026-12-06').line)
      .toBe('Star 3 comes on the 10th day you play this lesson, so in 7 days at the soonest.')

    expect(lineOf(3, '2026-12-07').inDays).toBe(7)
    expect(lineOf(9, '2026-12-06')).toBeNull()
  })

  it('pays 1 for a perfect round, nothing with a mistake', () => {
    const world = worldOf({ done: ['mood'] })
    const payOf = (mistakes) => practiced(world, mistakes).change.treats

    expect([0, 1, 2].map(payOf)).toEqual([1, 0, 0])
    expect(practiced(world, 1).change).toMatchObject({ treats: 0, paid: false, learned: true })
  })

  // Mood was done on 2026-12-06 only. Practice on 2026-12-07 is its second day.
  it('pays once a day, counts as learn and towards the stars on a new day', () => {
    const world = worldOf({ done: ['mood'] })
    const missed = practiced(world, 1)
    const first = practiced(next(world, missed))
    const again = practiced(next(world, first))

    expect(first.change).toMatchObject({ treats: 1, paid: true, learned: true })
    expect(first.game.today.learn).toBe(true)
    expect(first.game.school.lessons.mood).toMatchObject({ days: 2, lastDay: '2026-12-07' })
    expect(again.change.treats).toBe(0)
    expect(again.game.school.lessons.mood.days).toBe(2)
  })
})

describe('beat the plan', () => {
  const won = { paid: 0.8, planPaid: 1, won: true, fed: 4 }
  const lost = { paid: 1.2, planPaid: 1, won: false, fed: 4 }

  it('is open from the start', () => {
    expect(finishPlanIn(worldOf(), 'A', won).change).toMatchObject({ ok: true, treats: 1 })
  })

  it('marks today\'s round played, paid or not, once it counts', () => {
    expect(finishPlanIn(worldOf(), 'A', { ...won, fed: 1 }).game.today.plan).toBe(true)
    expect(finishPlanIn(worldOf(), 'A', { ...won, fed: 0 }).game.today.plan).toBe(false)
  })

  it('pays 1 win or lose, on a pet\'s first round of the day', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const first = finishPlanIn(world, 'A', won)
    const again = finishPlanIn(next(world, first), 'A', won)
    const other = finishPlanIn(next(world, again), 'B', lost)

    expect(first.change).toMatchObject({ ok: true, treats: 1, paid: true, unpaid: null, won: true })
    expect(again.change).toMatchObject({ treats: 0, paid: false, unpaid: 'pet' })
    expect(other.change).toMatchObject({ treats: 1, paid: true, won: false })
    expect(other.game.treats).toBe(2)
  })

  it(`pays only when at least $${ PLAN_FED_TO_PAY } was fed by hand`, () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const fedOf = (fed) => finishPlanIn(world, 'A', { ...won, fed }).change.treats

    expect(fedOf(PLAN_FED_TO_PAY - 1)).toBe(0)
    expect(fedOf(PLAN_FED_TO_PAY)).toBe(1)
  })

  it('shares 2 paid plays a day with walks', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const walked = next(world, finishWalkIn(world, 'A', { total: 0 }))
    const planned = next(walked, finishPlanIn(walked, 'D', lost))

    expect(planned.game.today.paidPlays).toBe(2)
    expect(finishPlanIn(planned, 'F', won).change)
      .toMatchObject({ treats: 0, paid: false, unpaid: 'day' })

    expect(finishWalkIn(planned, 'F', { total: 0 }).change).toMatchObject({ paid: false })
  })

  // The month ladder: a round with nothing fed by hand was played by the leftover
  // dollars, so it is no round of the player's.
  it('counts nothing when no meal was fed by hand: no treat, no score, no ladder', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const idle = finishPlanIn(world, 'A', { ...won, fed: 0 })
    const unknown = finishPlanIn(world, 'A', { paid: 0.8, planPaid: 1 })
    const counted = { ok: true, treats: 0, paid: false, unpaid: 'fed', fed: 0, counted: false }

    expect(idle.change).toMatchObject(counted)
    expect(idle.game).toBe(world.game)
    expect(idle.game.plan).toMatchObject({ you: 0, plan: 0, rounds: 0, best: null, worst: null })
    expect(idle.game.plan.ladder.from).toBeNull()
    expect(unknown.change).toMatchObject({ treats: 0, paid: false, counted: false })
    expect(finishPlanIn(world, 'A', won).change.counted).toBe(true)
    expect(finishPlanIn(world, 'A', { ...won, fed: 40 }).change.fed).toBe(10)
  })

  it('keeps the lifetime score, with ties and broken prices for nobody', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const rounds = [
      won,
      lost,
      lost,
      { paid: 1, planPaid: 1, won: true, fed: 4 },
      { paid: 0.997, planPaid: 1, won: true, fed: 4 },
      { paid: null, won: true, fed: 4 }
    ]

    const played = rounds.reduce((current, round) => {
      return next(current, finishPlanIn(current, 'A', round))
    }, world)

    expect(played.game.plan).toMatchObject({ you: 1, plan: 2, rounds: 6 })
  })

  it('keeps the best and worst round against the plan, null before one', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const rounds = [
      { paid: 0.939, planPaid: 1, fed: 3 },
      { paid: 1.088, planPaid: 1, fed: 3 },
      { paid: 1, planPaid: 1, fed: 3 }
    ]

    const played = rounds.reduce((current, round) => {
      return next(current, finishPlanIn(current, 'A', round))
    }, world)

    expect(world.game.plan).toMatchObject({ best: null, worst: null })
    expect(played.game.plan.best).toBeCloseTo(0.061, 9)
    expect(played.game.plan.worst).toBeCloseTo(-0.088, 9)
  })

  it('trusts the prices over the screen\'s won', () => {
    const world = worldOf({ done: UNITS_1_TO_3 })
    const { change } = finishPlanIn(world, 'A', { paid: 1.2, planPaid: 1, won: true, fed: 3 })

    expect(change).toMatchObject({ treats: 1, won: false })
  })
})

describe('reviews', () => {
  const ID = 'mood.face'
  const isDueOn = (school, day) => isDueAgainFor(school, day)(ID)

  // The tester got "Two coins both down 20%" 6 times in 14 days, marked "You missed this one
  // before" after right answers: a missed maker answered right now leaves the list for good.
  it('bring a missed maker back from the next day, until it is answered right', () => {
    const missed = reviewsAfter({}, { wrong: [ID] }, '2026-12-07')

    expect(isDueOn(missed, '2026-12-07')).toBe(false)
    expect(isDueOn(missed, '2026-12-08')).toBe(true)

    const right = reviewsAfter(missed, { right: [ID] }, '2026-12-08')

    expect(right).toEqual({ missed: {}, rechecks: {} })
    expect(isDueOn(right, '2026-12-11')).toBe(false)
    expect(isDueOn({ ...right, rechecks: { [ID]: '2026-12-11' } }, '2026-12-11')).toBe(false)
    expect(reviewsAfter(right, { wrong: [ID] }, '2026-12-11'))
      .toEqual({ missed: { [ID]: '2026-12-11' }, rechecks: {} })
  })

  it('leave a maker right the first time alone', () => {
    expect(reviewsAfter({}, { right: [ID] }, '2026-12-07')).toEqual({ missed: {}, rechecks: {} })
  })

  it('are kept by a finished lesson and quiz', () => {
    const lesson = finishLessonIn(worldOf(), 'average', { mistakes: 1, missed: [ID] })
    const quizWorld = next(worldOf({ done: ['average'] }), lesson, NOON + DAY)
    const quiz = finishQuizIn(quizWorld, { right: 3, missed: [], asked: [ID] })

    expect(lesson.game.school.missed).toEqual({ [ID]: '2026-12-07' })
    expect(quiz.game.school).toMatchObject({ missed: {}, rechecks: {} })
  })

  // Before, only the daily quiz cleared a miss: a lesson or practice answered right left it.
  it('let a lesson or practice answered right clear a miss', () => {
    const school = { ...schoolOf(['average']), missed: { [ID]: '2026-12-06' } }
    const missedWorld = worldOf({ game: { school } })
    const asked = [ID, 'mood.movedMore']
    const practice = finishPracticeIn(missedWorld, 'average', { mistakes: 0, missed: [], asked })
    const wrong = finishPracticeIn(missedWorld, 'average', { mistakes: 1, missed: [ID], asked })

    expect(practice.game.school.missed).toEqual({})
    expect(wrong.game.school.missed).toEqual({ [ID]: '2026-12-07' })
  })
})

// The tester's fortnight: "Two coins both down 20%" came 6 times, marked "You missed this one
// before" after right answers. Played like the tester: a Dips practice every other day, the
// daily quiz, careless days with misses, days 5 and 10 skipped.
describe('a fortnight of quizzes and practice', () => {
  const idOf = (question) => question.id

  const play = () => {
    let world = worldOf({ done: LESSON_KEYS })
    const answers = []

    for (let day = 1; day <= 14; day += 1) {
      if (day === 5 || day === 10) continue

      const now = NOON + (day - 1) * DAY
      const date = new Date(now).toISOString().slice(0, 10)
      const pets = Object.values(demoCardsOn(day)).map((card) => card.state)
      const isCareless = day % 3 === 1

      if (day % 2 === 1) {
        const { asked = {}, missed = {}, seenLately = {} } = world.game.school
        const round = practiceLessonOf('dips', pets, date, 0, {}, { asked, missed, seenLately })
        const ids = round.questions.map(idOf)
        const wrong = isCareless ? ids.slice(0, 1) : []
        const result = { mistakes: wrong.length, missed: wrong, asked: ids }
        const seen = round.questions.map(seenKeyOf)

        world = next(world, finishPracticeIn({ ...world, now }, 'dips', { ...result, seen }), now)
        ids.forEach((id) => answers.push({ day, id, right: !wrong.includes(id), again: false }))
      }

      const school = world.game.school
      const seenToday = { day: date, keys: seenLatelyKeysOf(school, date) }
      const quiz = quizOf(LESSON_KEYS, pets, date, 0, { ...school, seenToday })
      const ids = quiz.questions.map(idOf)
      const wrong = isCareless ? ids.slice(-2) : []
      const result = { right: ids.length - wrong.length, missed: wrong, asked: ids }

      world = next(world, finishQuizIn({ ...world, now }, result), now)

      quiz.questions.forEach((question) => {
        const { id, again = false } = question

        answers.push({ day, id, right: !wrong.includes(id), again, quiz: true })
      })
    }

    return answers
  }

  const answers = play()
  const before = (answer) => answers.filter((other) => {
    return other.id === answer.id && answers.indexOf(other) < answers.indexOf(answer)
  })

  it('marks a question "missed before" only while its last answer was wrong', () => {
    const wronglyMarked = answers.filter((answer) => {
      return answer.again && before(answer).at(-1)?.right !== false
    })

    expect(answers.some((answer) => answer.again)).toBe(true)
    expect(wronglyMarked).toEqual([])
  })

  it('never asks in the quiz a maker answered right in the last 7 days', () => {
    const tooSoon = answers.filter((answer) => {
      const isRightLately = (other) => other.right && answer.day - other.day < 7

      return answer.quiz && !answer.again && before(answer).some(isRightLately)
    })

    expect(answers.filter((answer) => answer.quiz).length).toBeGreaterThan(30)
    expect(tooSoon.map((answer) => `${ answer.id } on day ${ answer.day }`)).toEqual([])
  })
})

describe('the month ladder', () => {
  const won = { paid: 0.8, planPaid: 1, won: true, fed: 4 }
  const idle = { paid: 1.1, planPaid: 1, won: false, fed: 0 }
  const TODAY = dayNumberOf('2026-12-07')
  const keys = LADDER.map((month) => month.key)
  const started = (from) => ({ plan: { ...newGameBook().plan, ladder: { from, months: {} } } })

  it('opens month 1 on the game\'s day of the first round that counts, not before', () => {
    const world = worldOf()
    const idleRound = finishPlanIn(world, 'A', idle)
    const counted = finishPlanIn(world, 'A', won)
    const later = finishPlanIn({ ...next(world, counted), now: NOON + 2 * DAY }, 'B', won)

    expect(idleRound.game.plan.ladder.from).toBeNull()
    expect(counted.game.plan.ladder.from).toBe(TODAY)
    expect(later.game.plan.ladder.from).toBe(TODAY)
    expect(dayNumberOf('2026-12-08') - dayNumberOf('2026-12-07')).toBe(1)
  })

  it('refuses a month that is not open yet, and one that does not exist', () => {
    const world = worldOf({ game: started(TODAY) })

    expect(finishLadderIn(world, 'A', keys[0], won).change.ok).toBe(true)
    expect(finishLadderIn(world, 'A', keys[1], won).change).toEqual({ ok: false, reason: 'locked' })
    expect(finishLadderIn(world, 'A', 'moon', won).change).toEqual({ ok: false, reason: 'unknown' })
    expect(finishLadderIn(worldOf(), 'A', keys[0], won).change.reason).toBe('locked')
    expect(finishLadderIn(world, 'A', keys[0], { fed: 3 }).change.reason).toBe('result')
  })

  it('opens one more month a day, by the game\'s clock', () => {
    const world = worldOf({ game: started(TODAY - 2), now: NOON })

    expect(ladderOpenOf(world.game.plan.ladder, TODAY)).toBe(3)
    expect(finishLadderIn(world, 'A', keys[2], won).change.ok).toBe(true)
    expect(finishLadderIn(world, 'A', keys[3], won).change.reason).toBe('locked')
  })

  it('clears with a dollar fed by hand, pays no treat, and leaves the score and paid plays', () => {
    const world = worldOf({ game: started(TODAY) })
    const played = finishLadderIn(world, 'A', keys[0], idle)
    const cleared = finishLadderIn(next(world, played), 'A', keys[0], won)
    const replay = finishLadderIn(next(world, cleared), 'A', keys[0], won)

    expect(played.change).toMatchObject({ ok: true, treats: 0, cleared: false, firstClear: false })
    expect(played.change.line).toBe('Feed at least once by hand to clear this month.')
    expect(cleared.change).toMatchObject({ cleared: true, firstClear: true, allCleared: false })
    expect(cleared.change.line).toBe('Month 1 cleared: a snail stamp.')
    expect(replay.change).toMatchObject({ cleared: true, firstClear: false })
    expect(replay.change.line).toBe('Month 1 is already cleared.')
    expect(replay.game.plan.ladder.months[keys[0]]).toMatchObject({ plays: 3, cleared: true })
    expect(replay.game.treats).toBe(0)
    expect(replay.game.plan).toMatchObject({ you: 0, plan: 0, rounds: 0 })
    expect(replay.game.today.paidPlays).toBe(0)
    expect(replay.game.today.plan).toBe(false)
    expect(replay.game.ladderSeenDay).toBe('2026-12-07')
  })

  it('gives the calendar hat once all six are cleared', () => {
    const world = worldOf({ game: started(TODAY - 5) })

    const last = keys.reduce((current, key) => {
      const result = finishLadderIn(current.world, 'A', key, won)

      return { world: next(current.world, result), change: result.change }
    }, { world, change: null })

    expect(last.change).toMatchObject({ allCleared: true, look: 'calendarHat' })
    expect(last.change.line).toBe('Month 6 cleared: an empty bowl stamp. All six cleared: the ' +
      'calendar hat!')
  })

  it('moves Next on once the ladder is opened from it', () => {
    expect(seeLadderIn(worldOf()).game.ladderSeenDay).toBe('2026-12-07')
  })
})

describe('the second month ladder', () => {
  const won = { paid: 0.8, planPaid: 1, won: true, fed: 4 }
  const TODAY = dayNumberOf('2026-12-07')
  const keysOne = LADDER.map((month) => month.key)
  const keysTwo = LADDER_TWO.map((month) => month.key)
  const NO_LADDER = { from: null, months: {} }
  const clearedMonth = { plays: 1, cleared: true, best: null }

  const bookWith = (ladder, ladderTwo = NO_LADDER) => ({
    plan: { ...newGameBook().plan, ladder, ladderTwo }
  })

  const playAll = (world, keys) => keys.reduce((current, key) => {
    const result = finishLadderIn(current.world, 'A', key, won)

    return { world: next(current.world, result), change: result.change }
  }, { world, change: null })

  it('opens Month 7 the day the first ladder is all cleared', () => {
    const world = worldOf({ game: bookWith({ from: TODAY - 5, months: {} }) })
    const last = playAll(world, keysOne)

    expect(last.change).toMatchObject({ allCleared: true, look: 'calendarHat', thing: null })
    expect(last.world.game.plan.ladderTwo.from).toBe(TODAY)
    expect(ladderOpenOf(last.world.game.plan.ladderTwo, TODAY)).toBe(1)
  })

  it('plays a month of the second ladder into plan.ladderTwo, one more open each day', () => {
    const ladderTwo = { ...NO_LADDER, from: TODAY - 1 }
    const world = worldOf({ game: bookWith({ from: TODAY - 9, months: {} }, ladderTwo) })
    const played = finishLadderIn(world, 'A', keysTwo[1], won)

    expect(played.change).toMatchObject({ ok: true, treats: 0, cleared: true, firstClear: true })
    expect(played.change.line).toBe('Month 8 cleared: ' + LADDER_TWO[1].reward + '.')
    expect(played.game.plan.ladderTwo.months[keysTwo[1]]).toMatchObject({ cleared: true })
    expect(played.game.plan.ladder.months).toEqual({})
    expect(finishLadderIn(world, 'A', keysTwo[2], won).change.reason).toBe('locked')
  })

  it('stays locked until the first ladder is done', () => {
    const world = worldOf({ game: bookWith({ from: TODAY, months: {} }) })

    expect(finishLadderIn(world, 'A', keysTwo[0], won).change.reason).toBe('locked')
  })

  it('gives the sundial once, owned at once, never a look or treats', () => {
    const ladderTwo = { ...NO_LADDER, from: TODAY - 5 }
    const world = worldOf({ game: bookWith({ from: TODAY - 20, months: {} }, ladderTwo) })
    const last = playAll(world, keysTwo)
    const again = finishLadderIn(last.world, 'A', keysTwo[5], won)

    expect(last.change).toMatchObject({ allCleared: true, look: null, thing: 'sundial' })
    expect(last.world.game.things).toEqual(['sundial'])
    expect(last.world.game.treats).toBe(0)
    expect(again.change.thing).toBeNull()
    expect(again.game.things).toEqual(['sundial'])
  })

  it('starts the second ladder for a player who cleared the first before it existed', () => {
    const months = Object.fromEntries(keysOne.map((key) => [key, clearedMonth]))
    const done = bookWith({ from: TODAY - 30, months }).plan
    const notDone = bookWith({ from: TODAY - 30, months: {} }).plan
    const already = { ...done, ladderTwo: { ...NO_LADDER, from: TODAY - 2 } }

    expect(withLadderTwoStarted(done, TODAY).ladderTwo.from).toBe(TODAY)
    expect(withLadderTwoStarted(notDone, TODAY)).toBe(notDone)
    expect(withLadderTwoStarted(already, TODAY)).toBe(already)
  })
})

// The tester's daily quiz repeated older lesson questions word for word.
describe('questions seen lately', () => {
  const dayAgo = (days) => new Date(NOON - days * DAY).toISOString().slice(0, 10)
  const today = dayAgo(0)
  const samplePets = Object.values(DEMO_CARDS).map((card) => card.state)
  const doneKeys = ['mood', 'average', 'plans', 'energy', 'size']

  it('keeps what a round showed for 14 days, today in', () => {
    const kept = withSeenLately({ 'mood.face|old': dayAgo(SEEN_DAYS) }, ['mood.face|new'], today)
    const school = { seenLately: { 'size.howBig|a': dayAgo(13), 'size.howBig|b': dayAgo(14) } }
    const withToday = { ...school, seenToday: { day: today, keys: ['mood.face|now'] } }

    expect(kept).toEqual({ 'mood.face|new': today })
    expect(seenLatelyKeysOf(withToday, today)).toEqual(['mood.face|now', 'size.howBig|a'])
  })

  it('keeps the newest keys when there are too many', () => {
    const keys = Array.from({ length: SEEN_KEPT_MOST + 5 }, (_, index) => `mood.face|${ index }`)
    const kept = withSeenLately({ 'mood.face|old': dayAgo(3) }, keys, today)

    expect(Object.keys(kept)).toHaveLength(SEEN_KEPT_MOST)
    expect(kept).not.toHaveProperty('mood.face|old')
  })

  it('asks no quiz question seen word for word in the last 14 days', () => {
    const quizWith = (seenOn) => {
      const first = quizOf(doneKeys, samplePets, today)
      const seenLately = Object.fromEntries(first.questions.map((q) => [seenKeyOf(q), seenOn]))
      const keys = seenLatelyKeysOf({ seenLately }, today)
      const again = quizOf(doneKeys, samplePets, today, 0, { seenToday: { day: today, keys } })

      return { first: first.questions.map(seenKeyOf), again: again.questions.map(seenKeyOf) }
    }

    const lately = quizWith(dayAgo(13))
    const longAgo = quizWith(dayAgo(14))

    expect(lately.first).toHaveLength(3)
    expect(lately.again).toHaveLength(3)
    expect(lately.again.filter((key) => lately.first.includes(key))).toEqual([])
    expect(longAgo.again).toEqual(longAgo.first)
  })

  it('remembers what a lesson and a quiz showed', () => {
    const shown = ['mood.face|Which face?|A|B']
    const lesson = finishLessonIn(worldOf(), 'dips', { ...PASS, seen: shown })
    const quizWorld = worldOf({ done: ['dips'] })
    const quiz = finishQuizIn(quizWorld, { right: 3, missed: [], asked: [], seen: shown })

    expect(lesson.game.school.seenLately).toEqual({ [shown[0]]: today })
    expect(quiz.game.school.seenLately).toEqual({ [shown[0]]: today })
  })
})

