import { DAY } from '@/app/lib/format'
import { withGoal } from '@/app/lib/game/rules'
import {
  WEEK_DAYS,
  WEEK_TEST_MIN_QUESTIONS,
  WEEK_TEST_QUESTIONS,
  weekGradeOf,
  weekTestDueOf,
  weekTestOpenOf
} from '@/app/lib/game/week'
import { WEEK_TEST_WORDS } from '@/app/lib/game/words'
import { utcDayOf } from '@/app/lib/pet/care'
import {
  isAskedLately,
  lessonByKey,
  practiceLessonOf,
  seenKeyOf
} from '@/app/lib/school/lessons'
import { doneKeysOf } from '@/app/lib/school/path'
import {
  isMakerId,
  reviewsAfter,
  seenLatelyKeysOf,
  withAsked,
  withSeenLately
} from '@/app/lib/school/rules'
import { rngOf } from '@/app/lib/seeded'

// The week test: every WEEK_DAYS days of play, 8 questions on what the player learned, the ones
// missed that week first, at least one from each unit started, none seen word for word in the
// last 14 days. It never stops at a miss: the grade counts the right first tries. Pure, like
// school/rules.js: the rule takes a world { game, care, pets, now } and returns
// { game, care, change }.

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

const isCount = (value) => Number.isInteger(value) && value >= 0

const lessonKeyOf = (question) => question.id.split('.')[0]

const unitOf = (question) => lessonByKey(lessonKeyOf(question))?.unit ?? null

const dayBefore = (day, days) => utcDayOf(Date.parse(`${ day }T00:00:00Z`) - days * DAY)

// The makers answered wrong in the week up to `day` and not answered right since.
const missedThisWeekOf = (school, day) => {
  const from = dayBefore(day, WEEK_DAYS - 1)
  const isThisWeek = ([, missedOn]) => missedOn >= from && missedOn <= day

  return new Set(Object.entries(school.missed ?? {}).filter(isThisWeek).map(([id]) => id))
}

// Each finished lesson's practice round, drawn for the test: harder kinds first, other numbers
// than the day's lesson where it can.
const candidatesOf = ({ school, pets, day, checkupOpen }) => {
  const history = { asked: school.asked ?? {}, missed: school.missed ?? {}, checkupOpen }
  const seen = new Set(seenLatelyKeysOf(school, day))
  const isUnseen = (question) => !seen.has(seenKeyOf(question))
  const keys = rngOf(['weekTest', day].join('|')).shuffle(doneKeysOf(school))

  return keys.flatMap((key) => {
    const round = practiceLessonOf(key, pets, day, 0, {}, history)

    return (round?.questions ?? []).filter(isUnseen)
  })
}

// Takes the questions one lesson at a time: each lesson's first, then each one's second, and on.
const takeByLesson = (questions, take) => {
  const lessons = [...new Set(questions.map(lessonKeyOf))]
  const inLesson = (key) => questions.filter((question) => lessonKeyOf(question) === key)
  const byLesson = lessons.map(inLesson)
  const rounds = Math.max(0, ...byLesson.map((list) => list.length))

  for (let index = 0; index < rounds; index += 1) {
    byLesson.forEach((list) => take(list[index]))
  }
}

// Picks up to WEEK_TEST_QUESTIONS, one maker once: first one per unit started (a missed one where
// the unit has one), then the other missed ones, then the rest, one lesson at a time. A maker
// asked in the last ASKED_REST_DAYS days (`isRecent`, the same question with another coin) waits
// while another fits: the tester saw "A coin on your meal plan dips 20%" again within days.
const picksOf = (candidates, missed, isRecent) => {
  const picked = []
  const isFree = (question) => !picked.some((own) => own.id === question.id)
  const isMissed = (question) => missed.has(question.id)
  const isRested = (question) => !isRecent(question)
  const take = (question) => {
    if (question && isFree(question) && picked.length < WEEK_TEST_QUESTIONS) picked.push(question)
  }

  const units = [...new Set(candidates.map(unitOf))].sort((a, b) => a - b)

  for (const unit of units) {
    const inUnit = candidates.filter((question) => unitOf(question) === unit)

    take(inUnit.find(isMissed) ?? inUnit.find(isRested) ?? inUnit[0])
  }

  candidates.filter(isMissed).forEach(take)
  takeByLesson(candidates.filter(isRested), take)
  takeByLesson(candidates, take)

  return picked
}

const picksNowOf = ({ game, pets, day, checkupOpen }) => {
  const { school } = game
  const missed = missedThisWeekOf(school, day)
  const candidates = candidatesOf({ school, pets, day, checkupOpen })
  const isRecent = (question) => isAskedLately(school.asked?.[question.id], day)
  const markAgain = (question) => {
    return missed.has(question.id) ? { ...question, again: true } : question
  }

  return picksOf(candidates, missed, isRecent).map(markAgain)
}

/**
 * How many questions the week test due now can have, 0 when none is due. Below
 * WEEK_TEST_MIN_QUESTIONS the test does not open (game/week.js weekTestOpenOf): no lesson done,
 * or every question of the lessons done was seen lately.
 * @param {{ game: Object, pets: Object[], day: string, checkupOpen?: string[] }} settings
 */
export const weekTestSizeOf = ({ game, pets, day, checkupOpen = [] }) => {
  if (!weekTestDueOf(game, day).open) return 0

  return picksNowOf({ game, pets, day, checkupOpen }).length
}

/**
 * The week test due now, or null when none is open or it would have fewer than
 * WEEK_TEST_MIN_QUESTIONS questions: { week, day, questions, stopsAtMiss: false }.
 * Up to WEEK_TEST_QUESTIONS questions, at least one from each unit with a finished lesson, the
 * makers missed that week first (marked `again`), none the player saw word for word in the last
 * 14 days (seenLatelyKeysOf), no maker twice. The screen asks them all: a miss never stops it.
 * @param {{ game: Object, pets: Object[], day: string, checkupOpen?: string[] }} settings `pets`
 *   the habitat's full PetStates, `checkupOpen` the mints whose check-up is open (lessonOf)
 */
export const weekTestOf = ({ game, pets, day, checkupOpen = [] }) => {
  const due = weekTestDueOf(game, day)
  if (!due.open) return null

  const questions = picksNowOf({ game, pets, day, checkupOpen })
  if (questions.length < WEEK_TEST_MIN_QUESTIONS) return null

  return { week: due.week, day, questions, stopsAtMiss: false }
}

const idsOf = (list) => (Array.isArray(list) ? [...new Set(list.filter(isMakerId))] : [])

/**
 * The week test finished: `{ right, of, missed, asked, seen }`, `right` the right first tries of
 * `of` questions, `missed` the ids answered wrong, `asked` every id (the hook fills it in) and
 * `seen` the seenKeyOf keys. Kept in `school.weekTests` as { week, day, right, of, grade }; pays
 * the grade's treats (weekGradeOf: 6, 4, 2 or 1 for 8 questions, fewer for a shorter test),
 * and is the day's learn goal. One a week: reasons closed (no test open), result (no right or
 * of, right above of, or of below WEEK_TEST_MIN_QUESTIONS or above WEEK_TEST_QUESTIONS).
 * Returns `{ ok, week, right, of, grade, title, line, treats, giftPacked, milestone }`.
 */
export const finishWeekTestIn = (world, result) => {
  const { game } = world
  const day = utcDayOf(world.now)
  const due = weekTestDueOf(game, day)
  if (!due.open) return refused(world, 'closed')

  const { right, of } = result ?? {}
  const isResult = isCount(right) && isCount(of) && right <= of
  const isSize = of >= WEEK_TEST_MIN_QUESTIONS && of <= WEEK_TEST_QUESTIONS
  if (!isResult || !isSize) return refused(world, 'result')

  const { grade, treats } = weekGradeOf(right, of)
  const wrong = idsOf(result.missed)
  const asked = idsOf(result.asked)
  const isRight = (id) => !wrong.includes(id)
  const before = game.school

  const school = {
    ...before,
    ...reviewsAfter(before, { wrong, right: asked.filter(isRight) }, day),
    asked: withAsked(before.asked ?? {}, asked, day),
    seenLately: withSeenLately(before.seenLately, result.seen, day),
    weekTests: [...(before.weekTests ?? []), { week: due.week, day, right, of, grade }]
  }

  const paid = { ...game, treats: game.treats + treats, school }
  const goal = withGoal(paid, 'learn', day)

  return {
    game: goal.game,
    care: world.care,
    change: {
      ok: true,
      week: due.week,
      right,
      of,
      grade,
      title: WEEK_TEST_WORDS.grades[grade],
      line: WEEK_TEST_WORDS.result({ right, of, grade }),
      treats,
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}

/**
 * What School shows of the week tests: `{ open, week, questions, line, taken, best, record }`.
 * `open`, `week` and `questions` from weekTestOpenOf: open only when `size` questions (from
 * weekTestSizeOf) make a test, and `questions` is that real count; `size` null when not known.
 * `taken` how many, `best` { right, of } (most right, then the latest) or null, `record`
 * "Week tests: 2 taken, best 7 of 8." or null before the first.
 * @param {Object} game
 * @param {string} [day] Today, else the newest day log
 * @param {number|null} [size]
 */
export const weekTestsViewOf = (game, day, size = null) => {
  const due = weekTestOpenOf(game, day, size)
  const tests = game.school.weekTests ?? []
  const byBest = (a, b) => b.right / b.of - a.right / a.of || b.week - a.week
  const best = [...tests].sort(byBest)[0] ?? null

  return {
    open: due.open,
    week: due.week,
    questions: due.questions,
    taken: tests.length,
    best: best && { right: best.right, of: best.of },
    record: best ? WEEK_TEST_WORDS.record({ taken: tests.length, ...best }) : null
  }
}
