import { DAY } from '@/app/lib/format'
import { SCHOOL_LOOKS } from '@/app/lib/game/levels'
import { LESSONS } from '@/app/lib/school/lessons'
import { RANK_NAMES, UNIT_TITLES, nextStarLine } from '@/app/lib/school/words'

// The path: seven units of three lessons, every one open from the start, in any order. The
// lesson the game leads to next goes round the units (tourOf), so lessons in a row are about
// different things. Pure: progress comes in as the game book's `school` part,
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

// The game leads to this many new lessons a day at most: the day's lesson and two bonus ones.
// The school itself opens any lesson, any day.
export const NEW_LESSONS_A_DAY = 3

export const UNIT_COUNT = UNIT_TITLES.length

const keysOfUnit = (unit) => {
  return LESSONS.filter((lesson) => lesson.unit === unit).map((lesson) => lesson.key)
}

export const isLessonDone = (school, key) => (school.lessons[key]?.days ?? 0) > 0

// How many lessons were finished for the first time on this day.
export const newLessonsOn = (school, day) => {
  const isNewThatDay = (lesson) => lesson.firstDay === day

  return Object.values(school.lessons ?? {}).filter(isNewThatDay).length
}

export const doneKeysOf = (school) => {
  return LESSONS.map((lesson) => lesson.key).filter((key) => isLessonDone(school, key))
}

export const isUnitDone = (school, unit) => {
  return keysOfUnit(unit).every((key) => isLessonDone(school, key))
}

/**
 * The order the game leads through the lessons: the first lesson of each unit in turn, then
 * the second of each, then the third. So the first seven lessons are seven different ideas,
 * and a lesson still comes after the ones before it in its own unit.
 * @param {{ lessons: Object[] }[]} units Units in path order, each with its lessons in order
 * @returns {Object[]} The lessons, in tour order
 */
export const tourOf = (units) => {
  const longest = Math.max(0, ...units.map((unit) => unit.lessons.length))
  const turns = Array.from({ length: longest }, (unused, turn) => turn)

  return turns.flatMap((turn) => units.map((unit) => unit.lessons[turn]).filter(Boolean))
}

/**
 * The lesson to do next from the path as the screens show it (pathOf): the first one on the
 * tour that is not done, or null with every lesson done.
 * @param {{ lessons: { key: string, done: boolean }[] }[]} path
 */
export const nextLessonOf = (path) => tourOf(path).find((lesson) => !lesson.done)?.key ?? null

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
 * today waits while another is done, then one played yesterday. `stars` it has, of
 * STAR_DAYS.length. A practice on a new UTC day counts towards the next star, so `days` is the
 * lesson's day count once a round today is played, and `needDays` the days the next star needs
 * (null with all stars): "Day 2 of 3 for star 2." `nextStar` says when that star can come
 * (nextStarOf). Null before any lesson is done.
 * @param {Object} school
 * @param {string} [day] 'YYYY-MM-DD', today
 * @returns {{ key: string, title: string, stars: number, of: number, days: number,
 *   needDays: number|null, nextStar: Object|null } | null}
 */
export const practicePickOf = (school, day) => {
  const done = doneKeysOf(school)
  const isRested = (key) => !isPlayedYesterday(school, key, day)
  const isNotToday = (key) => school.lessons[key].lastDay !== day
  const fresh = done.filter(isNotToday)

  // A lesson played today brings no star and no practice treat today, so another finished one
  // comes first.
  const pools = [fresh.filter(isRested), fresh, done.filter(isRested), done]
  const hasAny = (pool) => pool.length > 0
  const [key] = (pools.find(hasAny) ?? []).sort(byPracticeTurn(school, day))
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

const lessonView = (school) => (lesson) => {
  const saved = school.lessons[lesson.key]
  const days = saved?.days ?? 0

  return {
    key: lesson.key,
    title: lesson.words.title,
    done: days > 0,
    perfect: saved?.perfect === true,
    stars: starsOf(days)
  }
}

/**
 * The path as the screens show it: the units in order, each with its lessons.
 * @param {{ lessons: Object }} school
 */
export const pathOf = (school) => {
  return UNIT_TITLES.map((title, index) => {
    const unit = index + 1

    return {
      unit,
      title,
      done: isUnitDone(school, unit),
      look: UNIT_LOOKS[index],
      lessons: LESSONS.filter((lesson) => lesson.unit === unit).map(lessonView(school))
    }
  })
}
