import { DAY } from '@/app/lib/format'
import { SCHOOL_LOOKS } from '@/app/lib/game/levels'
import { LESSONS } from '@/app/lib/school/lessons'
import { RANK_NAMES, UNIT_TITLES, nextStarLine } from '@/app/lib/school/words'

// The path: seven units of three lessons. Units 1 and 2 are both for the first day: unit 1 is
// open from the start and unit 2 the moment unit 1 is done. From unit 3 a unit opens on the UTC
// day after the one before it was done, so a new unit comes each day. Lessons inside an open
// unit go in any order. Pure: progress comes in as the game book's `school` part,
// { lessons: { [key]: { days, firstDay, lastDay, perfect } }, quizDay, missed, asked }, and the
// day as 'YYYY-MM-DD' (the sample's own day in the sample).

// The look every pet of the wallet can wear once a unit is done.
export const UNIT_LOOKS = SCHOOL_LOOKS

// Keeper ranks, by lessons done.
export const RANKS = [0, 3, 6, 9, 12, 15, 18, 21].map((from, index) => {
  return { from, name: RANK_NAMES[index] }
})

// Mastery stars: a lesson done on this many different UTC days. For show only.
export const STAR_DAYS = [1, 3, 10]

export const PLAN_LESSON = 'plans'

export const UNIT_COUNT = UNIT_TITLES.length

// Units up to this one open the moment the unit before is done, with no day to wait.
const SAME_DAY_UNITS = 2

const keysOfUnit = (unit) => {
  return LESSONS.filter((lesson) => lesson.unit === unit).map((lesson) => lesson.key)
}

export const isLessonDone = (school, key) => (school.lessons[key]?.days ?? 0) > 0

export const doneKeysOf = (school) => {
  return LESSONS.map((lesson) => lesson.key).filter((key) => isLessonDone(school, key))
}

export const isUnitDone = (school, unit) => {
  return keysOfUnit(unit).every((key) => isLessonDone(school, key))
}

// The day a unit was done: the last first finish of its lessons. Null when it is not done, or
// when a lesson was finished before first days were kept (long ago, so it counts as open).
const unitDoneDayOf = (school, unit) => {
  if (!isUnitDone(school, unit)) return null

  const days = keysOfUnit(unit).map((key) => school.lessons[key].firstDay ?? null)
  if (days.includes(null)) return null

  return days.reduce((last, day) => (day > last ? day : last))
}

/**
 * Why a unit is locked on `day`: 'previous' while the unit before is not done, 'tomorrow' on
 * the day the unit before was done (from unit 3), or null when it is open.
 */
export const unitLockOf = (school, unit, day) => {
  if (unit === 1) return null
  if (!isUnitDone(school, unit - 1)) return 'previous'
  if (unit <= SAME_DAY_UNITS) return null

  const doneDay = unitDoneDayOf(school, unit - 1)

  return doneDay !== null && doneDay >= day ? 'tomorrow' : null
}

export const isUnitOpen = (school, unit, day) => unitLockOf(school, unit, day) === null

export const isLessonOpen = (school, key, day) => {
  const lesson = LESSONS.find((row) => row.key === key)

  return Boolean(lesson) && isUnitOpen(school, lesson.unit, day)
}

// The first unit that is not open yet because its day has not come, or null.
export const unitOpeningTomorrowOf = (school, day) => {
  const units = UNIT_TITLES.map((title, index) => index + 1)

  return units.find((unit) => unitLockOf(school, unit, day) === 'tomorrow') ?? null
}

export const isPathDone = (school) => doneKeysOf(school).length === LESSONS.length

export const starsOf = (days) => STAR_DAYS.filter((need) => days >= need).length

/**
 * When a lesson's next star can come, from its saved record `{ days, lastDay }`: a star needs
 * its STAR_DAYS count of different UTC days, at most one a day. `inDays` is the soonest it can
 * come, counted from `day`: after a round today, from tomorrow; before one, with a round today
 * counted (0: a round today earns it). Null with every star, or for a lesson never played.
 * @returns {{ star: number, needDays: number, days: number, inDays: number,
 *   playedToday: boolean, line: string } | null}
 */
export const nextStarOf = (saved, day) => {
  const days = saved?.days ?? 0
  const needDays = STAR_DAYS[starsOf(days)] ?? null
  if (days === 0 || needDays === null) return null

  const playedToday = saved.lastDay === day
  const inDays = needDays - days - (playedToday ? 0 : 1)
  const numbers = { star: starsOf(days) + 1, needDays, days, inDays, playedToday }

  return { ...numbers, line: nextStarLine(numbers) }
}

const pathIndexOf = (key) => LESSONS.findIndex((lesson) => lesson.key === key)

export const dayBefore = (day) => {
  return new Date(Date.parse(`${ day }T00:00:00Z`) - DAY).toISOString().slice(0, 10)
}

/**
 * Whether a lesson was played the day before `day`: it waits a day while another lesson fits,
 * so Next never leads to the same lesson two days running.
 */
export const isPlayedYesterday = (school, key, day) => {
  return Boolean(day) && school.lessons[key]?.lastDay === dayBefore(day)
}

// How many days until a round earns the lesson's next star: 0 when a round today does. A lesson
// with every star waits behind the others.
const starDueIn = (school, key, day) => nextStarOf(school.lessons[key], day)?.inDays ?? Infinity

// The next star due first, then the lesson played longest ago, then path order.
const byPracticeTurn = (school, day) => (a, b) => {
  const dueA = starDueIn(school, a, day)
  const dueB = starDueIn(school, b, day)
  if (dueA !== dueB) return dueA - dueB

  const lastA = school.lessons[a].lastDay ?? ''
  const lastB = school.lessons[b].lastDay ?? ''
  if (lastA !== lastB) return lastA < lastB ? -1 : 1

  return pathIndexOf(a) - pathIndexOf(b)
}

/**
 * The lesson to practice: of the finished ones, the one whose next star a round brings soonest
 * (nextStarOf inDays), then the one played longest ago, path order on a tie. A lesson played
 * yesterday waits while another is done. `stars` it has, of STAR_DAYS.length. A practice on a
 * new UTC day counts towards the next star, so `days` is the lesson's day count once a round
 * today is played, and `needDays` the days the next star needs (null with all stars): "Day 2 of
 * 3 for star 2." `nextStar` says when that star can come (nextStarOf). Null before any lesson is
 * done.
 * @param {Object} school
 * @param {string} [day] 'YYYY-MM-DD', today
 * @returns {{ key: string, title: string, stars: number, of: number, days: number,
 *   needDays: number|null, nextStar: Object|null } | null}
 */
export const practicePickOf = (school, day) => {
  const done = doneKeysOf(school)
  const isRested = (key) => !isPlayedYesterday(school, key, day)
  const rested = done.filter(isRested)
  const [key] = (rested.length > 0 ? rested : done).sort(byPracticeTurn(school, day))
  if (!key) return null

  const lesson = LESSONS[pathIndexOf(key)]
  const saved = school.lessons[key]
  const stars = starsOf(saved.days)
  const isNewDay = saved.lastDay !== day

  return {
    key,
    title: lesson.words.title,
    stars,
    of: STAR_DAYS.length,
    days: saved.days + (isNewDay ? 1 : 0),
    needDays: STAR_DAYS[stars] ?? null,
    nextStar: nextStarOf(saved, day)
  }
}

export const rankOf = (doneCount) => {
  const index = RANKS.findLastIndex((rank) => doneCount >= rank.from)
  const next = RANKS[index + 1] ?? null

  return {
    name: RANKS[index].name,
    done: doneCount,
    next: next ? { name: next.name, at: next.from } : null
  }
}

// The looks the wallet has earned, in unit order.
export const schoolLooksOf = (school) => {
  return UNIT_LOOKS.filter((look, index) => isUnitDone(school, index + 1))
}

const lessonView = (school, day) => (lesson) => {
  const saved = school.lessons[lesson.key]
  const days = saved?.days ?? 0

  return {
    key: lesson.key,
    title: lesson.words.title,
    open: isLessonOpen(school, lesson.key, day),
    done: days > 0,
    perfect: saved?.perfect === true,
    stars: starsOf(days)
  }
}

/**
 * The path as the screens show it: the units in order, each with its lessons. `locked` is
 * null, 'previous' (the unit before is not done) or 'tomorrow' (it opens tomorrow).
 * @param {{ lessons: Object }} school
 * @param {string} day 'YYYY-MM-DD'
 */
export const pathOf = (school, day) => {
  return UNIT_TITLES.map((title, index) => {
    const unit = index + 1
    const locked = unitLockOf(school, unit, day)

    return {
      unit,
      title,
      open: locked === null,
      locked,
      done: isUnitDone(school, unit),
      look: UNIT_LOOKS[index],
      lessons: LESSONS.filter((lesson) => lesson.unit === unit).map(lessonView(school, day))
    }
  })
}
