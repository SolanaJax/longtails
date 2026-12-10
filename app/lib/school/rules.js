import { DAY } from '@/app/lib/format'
import { petGameIn, todayIn, withPetGame } from '@/app/lib/game/book'
import { LADDER_LOOK } from '@/app/lib/game/levels'
import { isBackedPet } from '@/app/lib/game/lightPet'
import { hasPaidPlayLeft, withGoal, withPaidPlay } from '@/app/lib/game/rules'
import { SUNDIAL, withWonThing } from '@/app/lib/game/things'
import { utcDayOf } from '@/app/lib/pet/care'
import {
  LADDER,
  LADDER_TWO,
  ladderAfter,
  isLadderDone,
  ladderClearLineOf,
  ladderOpenOf,
  ladderStartedOn
} from '@/app/lib/plan/ladder'
import { PLAN } from '@/app/lib/plan/round'
import { isAskedLately, lessonByKey } from '@/app/lib/school/lessons'
import {
  PLAN_LESSON,
  STAR_DAYS,
  UNIT_LOOKS,
  doneKeysOf,
  isLessonDone,
  isLessonOpen,
  isUnitDone,
  nextStarOf,
  rankOf,
  starsOf
} from '@/app/lib/school/path'
import { PRACTICE_UNPAID_LINES, newStarLine, notPassedLine } from '@/app/lib/school/words'

// The school's pay and records. Pure, like game/rules.js: each action takes a world
// { game, care, pets, now } and returns { game, care, change }. A refused action returns the
// same books and { ok: false, reason }.

// A lesson is finished only once every question was answered right: the screen brings the
// wrong ones back until they are. The first finish pays by the mistakes made on the way. Treats
// follow thinking and stay scarce: nothing pays twice for the same thing.
export const LESSON_TREATS = { perfect: 3, few: 2, many: 1 }
export const FEW_MISTAKES = 2

// A lesson or practice round passes with at most this many wrong answers, a retry's ("One more
// look") included, and stops at the next one. One that does not pass pays nothing and counts
// for nothing (no star day, no unit, no rank, not the learn goal), and can be played again at
// once.
export const PASS_MISSES_MOST = 2

// The first quiz of the day pays 1 treat per right answer, so all 3 right pay 3.
export const QUIZ_TREATS = { perRight: 1, allRight: 3 }

// A quiz counts as the day's learn goal from this many right.
export const QUIZ_GOAL_RIGHT = 2

// A perfect practice round pays 1 treat, once a day. A new star pays a small bonus on top: it
// comes from coming back on another day.
export const PRACTICE_TREATS = { perfect: 1, oneWrong: 0, more: 0 }
export const STAR_TREATS = 2

// A round pays 1 treat when the player fed at least PLAN_FED_TO_PAY dollars by hand. Winning
// pays nothing more: picking days wins when the month goes your way, and nobody knows which way
// the next month goes.
export const PLAN_TREATS = { played: 1 }
export const PLAN_FED_TO_PAY = 3

export { ASKED_REST_DAYS } from '@/app/lib/school/lessons'

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const NO_LESSON = { days: 0, firstDay: null, lastDay: null, perfect: false }

const isCount = (value) => Number.isInteger(value) && value >= 0

export const isMakerId = (id) => typeof id === 'string' && /^\w+\.\w+$/.test(id)

const idsOf = (list) => (Array.isArray(list) ? [...new Set(list.filter(isMakerId))] : [])

// A question's maker and numbers as lessons.js seenKeyOf writes them: 'dips.fellMore|...'.
const isSeenKey = (key) => typeof key === 'string' && isMakerId(key.split('|')[0])

// What a lesson or practice round showed today, so today's quiz never asks it again word for word
// (lessons.js quizOf): `school.seenToday` { day, keys }, the keys of today only.
export const withSeenToday = (seenToday, keys, day) => {
  const before = seenToday?.day === day ? seenToday.keys : []
  const added = Array.isArray(keys) ? keys.filter(isSeenKey) : []

  return { day, keys: [...new Set([...before, ...added])] }
}

// The daily quiz repeated older lesson questions word for word. What a round showed stays in
// `school.seenLately` ({ [key]: day }) for SEEN_DAYS days, at most SEEN_KEPT_MOST keys, newest
// kept: the quiz and the week test leave those out (seenLatelyKeysOf).
export const SEEN_DAYS = 14
export const SEEN_KEPT_MOST = 400

const daysAgoOf = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

const isWithinSeenDays = (day) => (seenOn) => {
  const ago = daysAgoOf(seenOn, day)

  return ago >= 0 && ago < SEEN_DAYS
}

export const withSeenLately = (seenLately, keys, day) => {
  const isRecent = isWithinSeenDays(day)
  const kept = Object.entries(seenLately ?? {}).filter(([, seenOn]) => isRecent(seenOn))
  const added = Array.isArray(keys) ? keys.filter(isSeenKey).map((key) => [key, day]) : []
  const byDay = (a, b) => a[1].localeCompare(b[1])
  const entries = [...kept.filter(([key]) => !added.some(([own]) => own === key)), ...added]

  return Object.fromEntries(entries.sort(byDay).slice(-SEEN_KEPT_MOST))
}

/**
 * The keys of the questions the player saw in the last SEEN_DAYS days, today in: what lessons.js
 * quizOf takes as `seenToday.keys`, so the quiz never repeats one word for word.
 * @param {Object} school
 * @param {string} day
 * @returns {string[]}
 */
export const seenLatelyKeysOf = (school, day) => {
  const isRecent = isWithinSeenDays(day)
  const lately = Object.entries(school?.seenLately ?? {}).filter(([, seenOn]) => isRecent(seenOn))
  const today = school?.seenToday?.day === day ? school.seenToday.keys : []

  return [...new Set([...today, ...lately.map(([key]) => key)])]
}

// Mistakes made on the way: the count given, at least one per question missed. With neither
// given, a lesson counts as having many.
const mistakesOf = (result) => {
  const missed = idsOf(result?.missed)
  const counted = isCount(result?.mistakes) ? result.mistakes : null
  if (counted === null && !Array.isArray(result?.missed)) return Infinity

  return Math.max(counted ?? 0, missed.length)
}

// The questions missed on the first try: the `missed` ids, else the mistakes counted. With
// neither given, the round did not pass.
const firstMissesOf = (result) => {
  if (Array.isArray(result?.missed)) return idsOf(result.missed).length

  return isCount(result?.mistakes) ? result.mistakes : Infinity
}

// How many questions the round had: the ids asked (the hook fills them in), else `of`, else the
// right ones plus the misses.
const questionsOf = (result, misses) => {
  const asked = idsOf(result?.asked)
  if (asked.length > 0) return asked.length
  if (isCount(result?.of)) return result.of
  if (isCount(result?.right) && Number.isFinite(misses)) return result.right + misses

  return null
}

/**
 * The question ids a round asked, for `asked`: all of `ids` (the round's questions in order),
 * or for a round that stopped early (`stopped: true`) the first ones, as many as were answered
 * (`right` plus the `missed` ids), since a round asks its questions in order before any comes
 * back.
 * @param {string[]} ids
 * @param {{ stopped?: boolean, right?: number, missed?: string[] }} result
 */
export const askedIdsOf = (ids, result) => {
  if (result?.stopped !== true) return ids

  const answered = (isCount(result.right) ? result.right : 0) + idsOf(result.missed).length

  return ids.slice(0, answered)
}

/**
 * Whether a lesson or practice round passed: `{ passed, right, of, stopped, line }`. It passes
 * with at most PASS_MISSES_MOST wrong answers, a retry's included (mistakesOf). A round that
 * stopped early (`stopped: true`, at the wrong answer past PASS_MISSES_MOST) never passes, and
 * `of` counts only the questions it asked. `right` and `of` count first tries, null when the
 * round's size is not known. `line` says a round that did not pass: "Not yet. 3 of 6 right. Try
 * again?", or "Not yet. You had 3 wrong answers, so the round stopped. Try again?"; null when it
 * passed.
 */
export const passOf = (result) => {
  const misses = mistakesOf(result)
  const firstMisses = firstMissesOf(result)
  const of = questionsOf(result, firstMisses)
  const knowsRight = of !== null && Number.isFinite(firstMisses)
  const right = knowsRight ? Math.max(0, of - firstMisses) : null
  const stopped = result?.stopped === true
  const passed = !stopped && misses <= PASS_MISSES_MOST
  const line = passed ? null : notPassedLine({ right, of, misses, stopped })

  return { passed, right, of, stopped, line }
}

const LESSON_PAY = [
  { isMatch: (mistakes) => mistakes === 0, treats: LESSON_TREATS.perfect },
  { isMatch: (mistakes) => mistakes <= FEW_MISTAKES, treats: LESSON_TREATS.few },
  { isMatch: () => true, treats: LESSON_TREATS.many }
]

export const lessonTreatsFor = (mistakes) => {
  return LESSON_PAY.find((row) => row.isMatch(mistakes)).treats
}

const without = (days, ids) => {
  return Object.fromEntries(Object.entries(days).filter(([id]) => !ids.includes(id)))
}

const withDay = (ids, day) => Object.fromEntries(ids.map((id) => [id, day]))

/**
 * The school's review list after some answers: a wrong maker joins `missed` (it comes back
 * from the next day), and a right one leaves it, to rest like any other maker answered right
 * (ASKED_REST_DAYS). `rechecks` is always empty now: a missed maker answered right used to come
 * back once more, and the tester got "Two coins both down 20%" 6 times in 14 days.
 * @param {{ missed?: Object }} school
 * @param {{ wrong?: string[], right?: string[] }} answers Maker ids
 * @param {string} day
 * @returns {{ missed: Object, rechecks: Object }}
 */
export const reviewsAfter = (school, { wrong = [], right = [] }, day) => {
  const missed = school.missed ?? {}

  return { missed: { ...without(missed, right), ...withDay(wrong, day) }, rechecks: {} }
}

// A lesson or practice round's answers: the asked makers not missed were answered right.
const answersOf = (result) => {
  const wrong = idsOf(result?.missed)
  const isRight = (id) => !wrong.includes(id)

  return { wrong, right: idsOf(result?.asked).filter(isRight) }
}

const rankNameOf = (school) => rankOf(doneKeysOf(school).length).name

// A look does not show on an egg or a ghost.
const canWear = (pet) => pet.stage !== 'ghost' && pet.stage !== 'egg' && !pet.cantSell

/**
 * A unit look unlocks for every pet, and goes on none by itself: the player picks one pet to
 * wear it first ("Who wears it?"), and wear(mint, look) puts it on. `{ look, mints }`: the pets
 * on screen that can wear it, eggs, ghosts and coins that likely can't sell left out.
 */
const wearPickOf = (pets, look) => {
  const mints = [...(pets?.values() ?? [])].filter(canWear).map((pet) => pet.address)

  return { look, mints }
}

// A round that did not pass: the review lists still learn from it, nothing else moves.
const notPassedIn = (world, key, result, pass) => {
  const day = utcDayOf(world.now)
  const before = world.game.school
  const saved = before.lessons[key] ?? NO_LESSON

  const school = {
    ...before,
    ...reviewsAfter(before, answersOf(result), day),
    asked: withAsked(before.asked ?? {}, idsOf(result?.asked), day),
    seenToday: withSeenToday(before.seenToday, result?.seen, day),
    seenLately: withSeenLately(before.seenLately, result?.seen, day)
  }

  return {
    game: { ...world.game, school },
    care: world.care,
    change: {
      ok: true,
      ...pass,
      treats: 0,
      starsBefore: starsOf(saved.days),
      stars: starsOf(saved.days),
      star: null,
      nextStar: null,
      giftPacked: false,
      milestone: null
    }
  }
}

/**
 * A finished lesson: every question answered right in the end. `mistakes` counts the wrong
 * answers on the way, `missed` lists the question ids answered wrong at least once. With more
 * than PASS_MISSES_MOST wrong answers, or `stopped: true` (the round ended at the wrong answer
 * past PASS_MISSES_MOST, with `right` the first tries right so far), it did not pass (passOf):
 * `{ ok, passed: false, right, of, stopped, line, treats: 0, first, perfect: false, starsBefore,
 * stars, star: null, nextStar: null, rankBefore, rankAfter, unitDone: null, look: null,
 * wearPick: null, pretendPlanOpened: false, giftPacked: false, milestone: null }`, with the
 * lesson not done, no star day and not the learn goal. A passed
 * first finish pays 3 treats with no mistakes, 2 with 1 or 2 (LESSON_TREATS). A replay pays
 * nothing, and only a replay on a new UTC day counts towards the lesson's stars. Stars 2 and 3
 * pay STAR_TREATS when they land (`star`), and `nextStar` says when the next can come
 * (nextStarOf), null with every star. A unit done unlocks its look for every pet and puts
 * it on none: `wearPick` { look, mints } lists who can wear it first. `pretendPlanOpened`: the
 * Plans lesson's first finish, which opens the pretend meal plan ask. `asked` lists the round's
 * question ids (the hook fills it in): they join `school.asked`, so tomorrow's lesson, quiz and
 * pets ask other makers first.
 */
export const finishLessonIn = (world, key, result) => {
  const lesson = lessonByKey(key)
  const day = utcDayOf(world.now)
  if (!lesson) return refused(world, 'unknown')
  if (!isLessonOpen(world.game.school, key, day)) return refused(world, 'locked')

  const before = world.game.school
  const saved = before.lessons[key] ?? NO_LESSON
  const first = saved.days === 0
  const pass = passOf(result)

  if (!pass.passed) {
    const failed = notPassedIn(world, key, result, pass)
    const rank = rankNameOf(before)

    return {
      ...failed,
      change: {
        ...failed.change,
        first,
        perfect: false,
        rankBefore: rank,
        rankAfter: rank,
        unitDone: null,
        look: null,
        wearPick: null,
        pretendPlanOpened: false
      }
    }
  }

  const mistakes = mistakesOf(result)
  const perfect = mistakes === 0
  const newDay = saved.lastDay !== day

  const record = {
    days: saved.days + (newDay ? 1 : 0),
    firstDay: first ? day : saved.firstDay ?? null,
    lastDay: day,
    perfect: saved.perfect || perfect
  }

  const star = newStarOf(lesson, saved, record)
  const treats = (first ? lessonTreatsFor(mistakes) : 0) + (star ? STAR_TREATS : 0)

  const school = {
    ...before,
    lessons: { ...before.lessons, [key]: record },
    ...reviewsAfter(before, answersOf(result), day),
    asked: withAsked(before.asked ?? {}, idsOf(result?.asked), day),
    seenToday: withSeenToday(before.seenToday, result?.seen, day),
    seenLately: withSeenLately(before.seenLately, result?.seen, day)
  }

  const unitDone = first && isUnitDone(school, lesson.unit) ? lesson.unit : null
  const look = unitDone ? UNIT_LOOKS[unitDone - 1] : null
  const paid = { ...world.game, treats: world.game.treats + treats, school }
  const goal = withGoal(paid, 'learn', day)

  return {
    game: goal.game,
    care: world.care,
    change: {
      ok: true,
      ...pass,
      treats,
      first,
      perfect,
      starsBefore: starsOf(saved.days),
      stars: starsOf(record.days),
      star,
      nextStar: nextStarOf(record, day),
      rankBefore: rankNameOf(before),
      rankAfter: rankNameOf(school),
      unitDone,
      look,
      wearPick: look ? wearPickOf(world.pets, look) : null,
      pretendPlanOpened: first && key === PLAN_LESSON,
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}

export const isQuizOpen = (school) => doneKeysOf(school).length > 0

/**
 * A star earned by coming back on another day (stars 2 and 3; the first comes with the first
 * finish): { stars, of, treats, line } with "New star for Mood: 2 of 3." Null otherwise.
 */
const newStarOf = (lesson, saved, record) => {
  const stars = starsOf(record.days)
  const isNew = saved.days > 0 && stars > starsOf(saved.days)
  if (!isNew) return null

  const numbers = { title: lesson.words.title, stars, of: STAR_DAYS.length }

  return { stars, of: STAR_DAYS.length, treats: STAR_TREATS, line: newStarLine(numbers) }
}

const PRACTICE_PAY = [
  { isMatch: (mistakes) => mistakes === 0, treats: PRACTICE_TREATS.perfect },
  { isMatch: (mistakes) => mistakes === 1, treats: PRACTICE_TREATS.oneWrong },
  { isMatch: () => true, treats: PRACTICE_TREATS.more }
]

export const practiceTreatsFor = (mistakes) => {
  return PRACTICE_PAY.find((row) => row.isMatch(mistakes)).treats
}

// A perfect practice round pays once a day: practiceDay is the day one paid.
export const practicePaysOn = (game, day) => game.school.practiceDay !== day

// Why a passed practice round paid no treat of its own, the first that fits: `today`, the
// day's paid round was played already; `mistakes`, the round had a wrong answer.
const PRACTICE_UNPAID = [
  { unpaid: 'today', isMatch: ({ pays }) => !pays },
  { unpaid: 'mistakes', isMatch: ({ mistakes }) => practiceTreatsFor(mistakes) === 0 }
]

const practiceUnpaidOf = (round) => {
  return PRACTICE_UNPAID.find((row) => row.isMatch(round))?.unpaid ?? null
}

/**
 * A finished practice round of a done lesson, like a lesson: every question answered right in
 * the end, `mistakes` the wrong answers on the way, `missed` the question ids answered wrong.
 * It counts as the day's learn goal and towards the lesson's stars (one a new UTC day), and
 * sets `practicedDay` (paid or not), so the Next step goes after one round. A perfect round
 * pays 1 treat, once a UTC day (PRACTICE_TREATS, practicePaysOn), and a new star STAR_TREATS
 * on top. The missed makers join the review lists, and `asked` (the round's question ids, as in
 * finishLessonIn) joins `school.asked`. A round with more than PASS_MISSES_MOST wrong did not
 * pass (passOf), and so did a round that stopped early (`stopped: true`, as in finishLessonIn):
 * `{ ok, passed: false, right, of, stopped, line, treats: 0, paid: false, unpaid: null,
 * unpaidLine: null, learned: false, starsBefore, stars, star: null, nextStar: null,
 * giftPacked: false, milestone: null }`, with no star day, not
 * the learn goal and `practicedDay` left alone, so Next still offers the practice. `unpaid`
 * says why a passed round paid no treat of its own ('today' or 'mistakes', null when it paid),
 * and `unpaidLine` the rule in words (PRACTICE_UNPAID_LINES): "Practice pays 1 treat once a day,
 * and today's is already paid." `nextStar` says when the lesson's next star can come
 * (nextStarOf), null with every star: "Star 3 comes on the 10th day you play this lesson, so in
 * 6 days at the soonest." reasons: unknown, notDone (the lesson is not finished yet)
 */
export const finishPracticeIn = (world, key, result) => {
  const lesson = lessonByKey(key)
  if (!lesson) return refused(world, 'unknown')
  if (!isLessonDone(world.game.school, key)) return refused(world, 'notDone')

  const pass = passOf(result)

  if (!pass.passed) {
    const failed = notPassedIn(world, key, result, pass)

    const unpaid = { paid: false, unpaid: null, unpaidLine: null, learned: false }

    return { ...failed, change: { ...failed.change, ...unpaid } }
  }

  const day = utcDayOf(world.now)
  const before = world.game.school
  const saved = before.lessons[key]
  const mistakes = mistakesOf(result)
  const pays = practicePaysOn(world.game, day)
  const roundTreats = pays ? practiceTreatsFor(mistakes) : 0
  const unpaid = practiceUnpaidOf({ pays, mistakes })

  const record = {
    ...saved,
    days: saved.days + (saved.lastDay !== day ? 1 : 0),
    lastDay: day,
    perfect: saved.perfect || mistakes === 0
  }

  const star = newStarOf(lesson, saved, record)
  const treats = roundTreats + (star ? STAR_TREATS : 0)

  const school = {
    ...before,
    lessons: { ...before.lessons, [key]: record },
    practiceDay: roundTreats > 0 ? day : before.practiceDay ?? null,
    practicedDay: day,
    ...reviewsAfter(before, answersOf(result), day),
    asked: withAsked(before.asked ?? {}, idsOf(result?.asked), day),
    seenToday: withSeenToday(before.seenToday, result?.seen, day),
    seenLately: withSeenLately(before.seenLately, result?.seen, day)
  }

  const paid = { ...world.game, treats: world.game.treats + treats, school }
  const goal = withGoal(paid, 'learn', day)

  return {
    game: goal.game,
    care: world.care,
    change: {
      ok: true,
      ...pass,
      treats,
      paid: roundTreats > 0,
      unpaid,
      unpaidLine: unpaid ? PRACTICE_UNPAID_LINES[unpaid] : null,
      learned: true,
      starsBefore: starsOf(saved.days),
      stars: starsOf(record.days),
      star,
      nextStar: nextStarOf(record, day),
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}

export const quizPaysOn = (school, day) => school.quizDay !== day

// One quiz a UTC day: once it is finished, the quiz is closed until tomorrow.
export const isQuizDoneOn = (school, day) => school.quizDay === day

export const quizTreatsFor = (right) => {
  return Math.min(right * QUIZ_TREATS.perRight, QUIZ_TREATS.allRight)
}

// What the quiz and the pets asked lately: makers asked within the rest days, with today's added.
export const withAsked = (asked, ids, day) => {
  const isRecent = ([, askedOn]) => isAskedLately(askedOn, day)
  const kept = Object.entries(asked).filter(isRecent)

  return { ...Object.fromEntries(kept), ...Object.fromEntries(ids.map((id) => [id, day])) }
}

/**
 * The day's quiz as dealt, kept before the first answer so a reload deals the same questions
 * (`school.quizProgress` with no answers yet; quizOf builds it again from its ids). `ids` are
 * the dealt question ids. A quiz already dealt or started today stays as it is.
 * reasons: noLessons, doneToday (today's quiz is finished), badIds
 */
export const dealQuizIn = (world, ids) => {
  const before = world.game.school
  const day = utcDayOf(world.now)
  if (!isQuizOpen(before)) return refused(world, 'noLessons')
  if (isQuizDoneOn(before, day)) return refused(world, 'doneToday')

  const dealt = idsOf(ids)
  if (dealt.length === 0) return refused(world, 'badIds')

  if (before.quizProgress?.day === day) return { ...world, change: { ok: true, dealt: false } }

  const school = { ...before, quizProgress: { day, ids: dealt, answers: [] } }

  return { game: { ...world.game, school }, care: world.care, change: { ok: true, dealt: true } }
}

/**
 * One answer of the day's quiz, kept so a reload goes on with the same quiz instead of starting
 * it again (`school.quizProgress`, { day, ids, answers: [{ id, right }] }). `ids` are the quiz's
 * question ids (the hook fills them in), so quizOf builds the same quiz again that day. Only the
 * first answer to each question counts. Pays nothing: finishQuiz does.
 * reasons: noLessons, doneToday, badAnswer
 */
export const answerQuizIn = (world, answer) => {
  const before = world.game.school
  const day = utcDayOf(world.now)
  if (!isQuizOpen(before)) return refused(world, 'noLessons')
  if (isQuizDoneOn(before, day)) return refused(world, 'doneToday')

  const { id, right, ids = [] } = answer ?? {}
  if (typeof id !== 'string' || typeof right !== 'boolean') return refused(world, 'badAnswer')

  const isStarted = before.quizProgress?.day === day
  const saved = isStarted ? before.quizProgress : { ids: idsOf(ids), answers: [] }
  const isNew = !saved.answers.some((kept) => kept.id === id)
  const answers = isNew ? [...saved.answers, { id, right }] : saved.answers
  const school = { ...before, quizProgress: { day, ids: saved.ids, answers } }

  return {
    game: { ...world.game, school },
    care: world.care,
    change: { ok: true, answered: answers.length }
  }
}

/**
 * A finished daily quiz: `right` of its 3, `missed` the question ids answered wrong, and
 * `asked` all its question ids (the hook fills it in). One quiz a UTC day: it pays 1 treat per
 * right answer, 3 at most (QUIZ_TREATS), and then the quiz is closed until tomorrow. From 2
 * right it is the day's learn goal. The answers move makers through the review lists
 * (reviewsAfter). reasons: noLessons, doneToday
 */
export const finishQuizIn = (world, result) => {
  const before = world.game.school
  const day = utcDayOf(world.now)
  if (!isQuizOpen(before)) return refused(world, 'noLessons')
  if (isQuizDoneOn(before, day)) return refused(world, 'doneToday')

  const pays = quizPaysOn(before, day)
  const right = isCount(result?.right) ? result.right : 0
  const treats = pays ? quizTreatsFor(right) : 0
  const wrong = idsOf(result?.missed)
  const asked = idsOf(result?.asked)
  const isRight = (id) => !wrong.includes(id)

  const school = {
    ...before,
    quizDay: day,
    quizProgress: null,
    ...reviewsAfter(before, { wrong, right: asked.filter(isRight) }, day),
    asked: withAsked(before.asked, asked, day),
    seenLately: withSeenLately(before.seenLately, result?.seen, day)
  }

  const counted = { ...world.game, treats: world.game.treats + treats, school }
  const learned = right >= QUIZ_GOAL_RIGHT
  const goal = learned ? withGoal(counted, 'learn', day) : null

  return {
    game: goal ? goal.game : counted,
    care: world.care,
    change: {
      ok: true,
      treats,
      learned,
      giftPacked: goal?.giftPacked ?? false,
      milestone: goal?.milestone ?? null
    }
  }
}

// "Beat the plan" is open from the first second: buying on a plan is the heart of the game.
export const isPlanOpen = () => true

// The pretend meal plan ask comes after the Plans lesson, which explains it.
export const isPlanAskOpen = (school) => isLessonDone(school, PLAN_LESSON)

// Only a pet's first round of the day pays, within the wallet's 5 paid plays a day.
export const planPaysFor = (game, mint, day) => {
  return petGameIn(game, mint).planPaidDay !== day && hasPaidPlayLeft(game, day)
}

// Why a round paid no treat, the first that fits (unpaidLineOf says it in words). `fed`: under
// PLAN_FED_TO_PAY dollars fed by hand. `pet`: this pet's round already paid today. `day`: the
// day's paid plays are used up.
const UNPAID_REASONS = [
  { reason: 'fed', isMatch: ({ fed }) => fed < PLAN_FED_TO_PAY },
  { reason: 'pet', isMatch: ({ game, mint, day }) => petGameIn(game, mint).planPaidDay === day },
  { reason: 'day', isMatch: ({ game, day }) => !hasPaidPlayLeft(game, day) }
]

const unpaidOf = (round) => UNPAID_REASONS.find((row) => row.isMatch(round))?.reason ?? null

const isPrice = (value) => Number.isFinite(value) && value > 0

// Who paid less on average. A tie (the plan game's own line: under 0.5% apart), or a round with
// a broken price, is a point for nobody.
const winnerOf = ({ paid, planPaid }) => {
  if (!isPrice(paid) || !isPrice(planPaid)) return null

  const isTie = Math.abs(paid - planPaid) / planPaid < PLAN.TIE_BELOW
  if (isTie) return null

  return paid < planPaid ? 'you' : 'plan'
}

// How the player did against the plan, above 0 when they paid less: 0.061 is 6.1% better.
export const planResultOf = ({ paid, planPaid }) => {
  if (!isPrice(paid) || !isPrice(planPaid)) return null

  return (planPaid - paid) / planPaid
}

const furthest = (pick, value, kept) => (kept === null ? value : pick(value, kept))

export const PLAN_MEALS = 10

const fedOf = (result) => {
  const fed = result?.fed

  return Number.isFinite(fed) ? Math.max(0, Math.min(PLAN_MEALS, Math.floor(fed))) : 0
}

/**
 * A finished "Beat the plan" round: `paid` is the player's average price, `planPaid` the
 * plan's, `fed` the dollars the player fed by hand (0 to 10, a meal is $1). The two prices
 * decide who won (the screen's `won` is not trusted on its own). Pays 1 treat on the pet's
 * first round of the day when at least 3 dollars were fed by hand, win or lose: with fewer, the
 * leftover dollars bought on the last day did the playing. Keeps the lifetime score when at
 * least one dollar was fed by hand. With none (`counted: false`, unpaid 'fed') the round counts
 * for nothing: no treat, no score, and today's round is still to play. The first round that
 * counts opens the month ladder (`plan.ladder`, plan/ladder.js) on the game's day.
 */
// A stablecoin or a staking token has no month to play (lightPet.js isBackedPet).
const isBackedIn = (world, mint) => {
  const pet = world.pets?.get?.(mint)

  return pet ? isBackedPet(pet) : false
}

export const finishPlanIn = (world, mint, result) => {
  const { game } = world
  if (!isPlanOpen(game.school)) return refused(world, 'locked')
  if (isBackedIn(world, mint)) return refused(world, 'backed')

  const day = utcDayOf(world.now)
  const fed = fedOf(result)

  if (fed === 0) {
    const change = {
      ok: true,
      treats: 0,
      paid: false,
      unpaid: 'fed',
      won: false,
      fed,
      counted: false,
      record: game.plan
    }

    return { game, care: world.care, change }
  }
  const unpaid = unpaidOf({ fed, game, mint, day })
  const pays = unpaid === null
  const winner = winnerOf(result ?? {})
  const won = winner === 'you'
  const treats = pays ? PLAN_TREATS.played : 0

  const outcome = planResultOf(result ?? {})
  const ranges = outcome === null
    ? { best: game.plan.best, worst: game.plan.worst }
    : {
        best: furthest(Math.max, outcome, game.plan.best),
        worst: furthest(Math.min, outcome, game.plan.worst)
      }

  const plan = {
    ...game.plan,
    you: game.plan.you + (winner === 'you' ? 1 : 0),
    plan: game.plan.plan + (winner === 'plan' ? 1 : 0),
    rounds: game.plan.rounds + 1,
    ...ranges,
    ladder: ladderStartedOn(game.plan.ladder, dayNumberOf(day))
  }

  const paidFor = pays ? withPaidPlay(game, day) : game
  const today = { ...todayIn(paidFor, day), plan: true }
  const counted = { ...paidFor, today, treats: game.treats + treats, plan }

  return {
    game: pays ? withPetGame(counted, mint, { planPaidDay: day }) : counted,
    care: world.care,
    change: { ok: true, treats, paid: pays, unpaid, won, fed, counted: true, record: plan }
  }
}

// The UTC day number of a 'YYYY-MM-DD' day: what plan/ladder.js counts its days in. The game's
// day, so the sample's "Next day" opens the next month the same as a real day does.
export const dayNumberOf = (day) => Math.floor(Date.parse(`${ day }T00:00:00Z`) / DAY)

// The two month ladders: where each is kept in the book's plan, its months, and what clearing
// all six of it gives.
const LADDER_PARTS = [
  { field: 'ladder', months: LADDER, look: LADDER_LOOK, thing: null },
  { field: 'ladderTwo', months: LADDER_TWO, look: null, thing: SUNDIAL }
]

const isMonthOf = (key) => (month) => month.key === key

const ladderPartOf = (key) => {
  return LADDER_PARTS.find((part) => part.months.some(isMonthOf(key))) ?? null
}

/**
 * The second ladder starts the day the first is all cleared, so Month 7 opens that day. A
 * player whose first ladder was cleared before there was a second one gets it started on their
 * next visit (game/visit.js). The same plan when it started already or the first is not done.
 * @param {Object} plan The book's plan
 * @param {number} dayNumber UTC day number
 */
export const withLadderTwoStarted = (plan, dayNumber) => {
  if (!isLadderDone(plan.ladder) || (plan.ladderTwo?.from ?? null) !== null) return plan

  return { ...plan, ladderTwo: ladderStartedOn(plan.ladderTwo, dayNumber) }
}

const isRoundResult = (result) => isPrice(result?.paid) && isPrice(result?.planPaid)

/**
 * A finished month of a ladder (plan/ladder.js): `key` a LADDER or LADDER_TWO month open today,
 * `result` from resultOf ({ paid, planPaid, fed }). It clears with at least one dollar fed by
 * hand. Pays no treat, leaves the Beat the plan score and the day's paid plays alone. Each
 * month's first clear gives its stamp (the month's `cleared` flag). All six of the first ladder
 * give LADDER_LOOK and start the second the same day; all six of the second give the sundial, a
 * habitat thing owned at once (`thing`). Refused: 'unknown' (no such month), 'locked' (not open
 * yet), 'result' (no prices).
 * @returns {{ game, care, change: { ok, cleared, firstClear, allCleared, look, thing, line } }}
 */
export const finishLadderIn = (world, mint, key, result) => {
  const { game } = world
  const part = ladderPartOf(key)
  if (!part) return refused(world, 'unknown')
  if (isBackedIn(world, mint)) return refused(world, 'backed')

  const day = utcDayOf(world.now)
  const dayNumber = dayNumberOf(day)
  const ladder = game.plan[part.field]
  const isOpen = part.months.findIndex(isMonthOf(key)) < ladderOpenOf(ladder, dayNumber)
  if (!isOpen) return refused(world, 'locked')
  if (!isRoundResult(result)) return refused(world, 'result')

  const after = ladderAfter(ladder, key, { ...result, fed: fedOf(result) })
  const { cleared, firstClear, allCleared } = after
  const plan = withLadderTwoStarted({ ...game.plan, [part.field]: after.ladder }, dayNumber)
  const thing = allCleared ? part.thing : null
  const played = { ...game, plan, ladderSeenDay: day }

  const change = {
    ok: true,
    treats: 0,
    cleared,
    firstClear,
    allCleared,
    look: allCleared ? part.look : null,
    thing,
    line: ladderClearLineOf(key, after)
  }

  return {
    game: thing ? withWonThing(played, thing) : played,
    care: world.care,
    change
  }
}

// The player opened the ladder from Next today: the step moves on.
export const seeLadderIn = (world) => {
  const day = utcDayOf(world.now)

  return { game: { ...world.game, ladderSeenDay: day }, care: world.care, change: { ok: true } }
}
