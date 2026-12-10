import { petGameIn, todayIn, withPetGame } from '@/app/lib/game/book'
import { seenIn, withBond, withGoal } from '@/app/lib/game/rules'
import { isCantSell } from '@/app/lib/habitat/copycats'
import { applyCare, needsCheckup, utcDayOf } from '@/app/lib/pet/care'
import { NEED } from '@/app/lib/pet/engine/names'
import { CONDITION_LIMITS, HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'
import { OPENER_ID, petQuestionOf } from '@/app/lib/school/lessons'
import { optionOf } from '@/app/lib/school/makers'
import { CHECKUP_QUIZ } from '@/app/lib/school/words'
import { dayBefore, doneKeysOf } from '@/app/lib/school/path'
import { isMakerId, reviewsAfter, withAsked } from '@/app/lib/school/rules'
import { rngOf } from '@/app/lib/seeded'

// A pet asks to be quizzed: one question about itself a UTC day, from the lessons the player
// can open. Pure, like school/rules.js: the rule takes a world { game, care, pets, now } and
// returns { game, care, change }.
//
// Answering it is the day's care goal, right or wrong. It is not the learn goal: that takes a
// lesson or the daily quiz.

export const PET_QUIZ_BOND = 2
export const PET_QUIZ_BONDS_PER_DAY = 5

// A check-up question answered right. It has no daily cap: a pet asks for a check-up at most
// once a day.
export const CHECKUP_BOND = 3

const refused = (world, reason) => {
  return { game: world.game, care: world.care, change: { ok: false, reason } }
}

// The finished lessons only, in an order new each day for each pet: a pet never asks about an
// idea before its lesson taught it (STDY asked about its mint key on day 6, before the Keys
// lesson, and the miss line "STDY's mint key is set." taught nothing).
const quizKeysOf = (school, mint, day) => {
  return rngOf(['petQuiz', day, mint].join('|')).shuffle(doneKeysOf(school))
}

// An egg has no face and few numbers yet, and a ghost has nothing left to care for, so neither
// asks.
const isQuiet = (pet) => pet.stage === 'egg' || pet.stage === 'ghost'

const isPlayable = (pet) => !isCantSell(pet)

// Before any lesson is done, a pet that can asks the player to read two faces first: its own
// and another pet's.
export const FIRST_PET_QUESTION = OPENER_ID

const openerOf = (school) => (doneKeysOf(school).length === 0 ? FIRST_PET_QUESTION : null)

// The words a question shows, its options included.
const wordsOf = (question) => {
  const options = (question.options ?? []).flatMap((option) => [option.text, option.note])
  const words = [question.prompt, question.voice, question.clue, question.why, ...options]

  return words.filter((text) => typeof text === 'string')
}

// A question that would answer the pet's check-up for it: it says what the check-up says, or
// prints the pet's health number ("health 0", "0 out of 100").
const givesCheckupAway = (pet) => (question) => {
  const health = Number.isFinite(pet.health) ? pet.health : null
  const healthNumber = health === null
    ? null
    : new RegExp(`\\b${ health } out of 100|\\bhealth\\b[^.]{0,20}\\b${ health }\\b`, 'i')

  const isTelling = (text) => /check-up/i.test(text) || Boolean(healthNumber?.test(text))

  return wordsOf(question).some(isTelling)
}

// While a pet's check-up question waits, its own question never gives it away: such a question
// is skipped for the next one the pet can ask, at most this many times.
const CHECKUP_SKIPS_MOST = 12

const hasCheckupOpen = (pet, day) => needsCheckup(pet) && checkupQuizOf({ pet, day }) !== null

const keptClearOf = (pet, ask) => {
  const isTelling = givesCheckupAway(pet)

  const tryFrom = (skipped) => {
    const question = ask(skipped)
    const isClear = !question || !isTelling(question)
    if (isClear || skipped.length >= CHECKUP_SKIPS_MOST) return isClear ? question : null

    return tryFrom([...skipped, question.id])
  }

  return tryFrom([])
}

// One pet's question, with `taken` the makers other pets ask today.
const oneQuizOf = ({ school, pet, day, pets, taken }) => {
  if (!pet || isQuiet(pet)) return null

  const keys = quizKeysOf(school, pet.address, day)
  const isToday = ([, askedOn]) => askedOn === day
  const isFinishedToday = ([, record]) => record?.lastDay === day

  const history = {
    missed: school.missed ?? {},
    guessFrom: doneKeysOf(school),
    opener: openerOf(school),
    answeredToday: Object.entries(school.asked ?? {}).filter(isToday).map(([id]) => id),
    lessonsToday: Object.entries(school.lessons ?? {}).filter(isFinishedToday).map(([key]) => key),
    others: pets.filter(isPlayable),
    asked: school.asked ?? {},
    taken
  }

  if (!hasCheckupOpen(pet, day)) return petQuestionOf(keys, pet, day, history)

  const ask = (skipped) => {
    return petQuestionOf(keys, pet, day, { ...history, taken: [...taken, ...skipped] })
  }

  return keptClearOf(pet, ask)
}

const byAddress = (a, b) => (a.address < b.address ? -1 : 1)

/**
 * Every playable pet's question today: Map mint -> question or null. Two pets never ask the
 * same maker on one day: they are asked in address order, so the order on screen does not
 * matter, and each skips the makers the pets before it took. The opener is the one question
 * pets share, since only one of them gets answered.
 * @param {{ school: Object, pets: Object[], day: string }} settings `pets` full PetStates
 */
export const petQuizzesOf = ({ school, pets, day }) => {
  const playable = pets.filter(isPlayable).sort(byAddress)

  const add = ({ questions, taken }, pet) => {
    const question = oneQuizOf({ school, pet, day, pets, taken })
    const takes = question && question.id !== FIRST_PET_QUESTION ? [question.id] : []

    return { questions: questions.set(pet.address, question), taken: [...taken, ...takes] }
  }

  return playable.reduce(add, { questions: new Map(), taken: [] }).questions
}

/**
 * The question a pet asks today, in its own voice where it has one, or null when no finished
 * lesson can ask about it, and for eggs and ghosts. A question due again comes
 * first, marked `again`. Before any lesson is done, a pet whose face tells it apart from another
 * pet's asks FIRST_PET_QUESTION: "Who had the better day, me or POND? Read our faces.". A maker
 * any pet was asked in the last ASKED_REST_DAYS days stays out while others are left, and no two
 * pets in `pets` ask the same maker today (petQuizzesOf). While the pet has a check-up question
 * today (needsCheckup and checkupQuizOf), its own question never gives it away: none that says
 * what the check-up says or prints its health number. The same pet asks the same question
 * all UTC day, unless a lesson is finished or a question answered in between.
 * @param {{ school: Object, pet: Object|null, day: string, pets?: Object[] }} settings `pet` is
 *   a full PetState, `pets` the habitat's pets
 */
export const petQuizOf = ({ school, pet, day, pets = [] }) => {
  if (!pet || isQuiet(pet)) return null

  const isThisPet = (row) => row.address === pet.address
  const isAmongPets = pets.some(isThisPet) && isPlayable(pet)
  if (!isAmongPets) return oneQuizOf({ school, pet, day, pets, taken: [] })

  return petQuizzesOf({ school, pets, day }).get(pet.address) ?? null
}

/**
 * The mints of the pets with a question today. Before any lesson is done, only the pets that
 * ask FIRST_PET_QUESTION, when any can, so the player's first pet question is a face to read.
 * A copycat, a stuck bag, an egg or a ghost never asks.
 * @param {{ school: Object, pets: Object[], day: string }} settings `pets` full PetStates
 * @returns {Set<string>}
 */
export const askingPetsOf = ({ school, pets, day }) => {
  const questions = petQuizzesOf({ school, pets, day })

  const asks = pets.filter(isPlayable).flatMap((pet) => {
    const question = questions.get(pet.address)

    return question ? [{ mint: pet.address, id: question.id }] : []
  })

  const opener = openerOf(school)
  const isOpener = (ask) => opener !== null && ask.id === opener
  const openers = asks.filter(isOpener)
  const asking = openers.length > 0 ? openers : asks

  return new Set(asking.map((ask) => ask.mint))
}

export const isPetQuizAsked = (game, mint, day) => petGameIn(game, mint).quizDay === day

export const petQuizPaysOn = (game, day) => {
  return todayIn(game, day).quizBonds < PET_QUIZ_BONDS_PER_DAY
}

// The pet quiz feeds the same review list as the daily quiz (reviewsAfter), and the same list
// of makers asked lately, so a kind answered right rests 7 days across the quiz and every pet.
const schoolAfter = (school, { right, id }, day) => {
  if (!isMakerId(id)) return school

  const result = right ? { right: [id] } : { wrong: [id] }
  const asked = withAsked(school.asked ?? {}, [id], day)

  return { ...school, ...reviewsAfter(school, result, day), asked }
}

/**
 * A pet's question answered: `{ right, id }`, `id` the question's id (the hook fills it in).
 * Marks it asked today either way, and the day's care goal. Right gives the pet +2 bond, at
 * most 5 times a UTC day across the wallet. Wrong gives nothing and brings the question back
 * in the next quizzes. reasons: unknown, quiet (an egg or a ghost: it asks nothing), asked
 */
export const answerPetQuizIn = (world, mint, answer) => {
  const { game } = world
  const day = utcDayOf(world.now)
  if (!world.pets.has(mint)) return refused(world, 'unknown')
  if (isQuiet(world.pets.get(mint))) return refused(world, 'quiet')
  if (isPetQuizAsked(game, mint, day)) return refused(world, 'asked')

  const right = answer?.right === true
  const pays = right && petQuizPaysOn(game, day)
  const today = todayIn(game, day)
  const school = schoolAfter(game.school, { right, id: answer?.id }, day)

  const counted = {
    ...game,
    school,
    today: { ...today, quizBonds: today.quizBonds + (pays ? 1 : 0) }
  }

  const asked = withPetGame(counted, mint, { quizDay: day })
  const bond = pays ? PET_QUIZ_BOND : 0
  const { care, level } = withBond(world, mint, bond)
  const goal = withGoal(seenIn(asked, mint, level), 'care', day)

  return {
    game: goal.game,
    care,
    change: {
      ok: true,
      right,
      bond,
      ...level,
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}

// A shown value that is itself a verdict ("Nothing unusual") would give the answer away.
const VERDICT_WORDS = /\b(unusual|normal|safe|risky|danger|warning|healthy|fine|ok|good|bad)\b/i

// A row whose meaning flips on some coins: "Can it be frozen? Yes" is fine for a stablecoin and
// a warning everywhere else, so a "Yes" marked good would teach the wrong thing.
const AUTHORITY_KEYS = ['mintAuthority', 'freezeAuthority']

const isFlippedRow = (vital) => {
  return AUTHORITY_KEYS.includes(vital.key) && vital.value === true && vital.verdict === 'good'
}

// A check-up row the player can read: a value that is not a verdict, a verdict, and a meaning
// that holds on every coin.
const isShownRow = (vital) => {
  const isKnown = vital.display !== 'unknown' && typeof vital.explanation === 'string'

  return isKnown && !VERDICT_WORDS.test(vital.display) && !isFlippedRow(vital)
}

const isFlaggedRow = (vital) => isShownRow(vital) && ['bad', 'watch'].includes(vital.verdict)

const isFineRow = (vital) => isShownRow(vital) && vital.verdict === 'good'

// How far a fine row sits from its own warning line, 0 on the line: a log step for dollar
// sizes, a share of the line for percents. A row with no line on a number (a yes or no, trades)
// is far.
const logGap = (line) => (value) => Math.log10(value / line)

const shareGap = (line, sign) => (value) => sign * (value - line) / line

const GAPS = {
  liquidity: logGap(HEALTH_LIMITS.liquidity.watchBelow),
  marketCap: logGap(HEALTH_LIMITS.marketCap.watchBelow),
  gtScore: shareGap(HEALTH_LIMITS.gtScore.watchBelow, 1),
  topHolders: shareGap(HEALTH_LIMITS.top10Percent.watchAbove, -1),
  bag: shareGap(HEALTH_LIMITS.bagShare.watchAbove, -1),
  liquidityChange: shareGap(-HEALTH_LIMITS.liquidityDrop.watchFrom, 1),
  sellers: shareGap(CONDITION_LIMITS.packingTopShareFrom, -1)
}

/**
 * How far a check-up row sits from its own warning line, 0 on it or past it, Infinity for a row
 * with no line on a number. The check-up question offers the fine rows with the smallest gap.
 * @param {{ key: string, value: * }} vital
 */
export const warningGapOf = (vital) => {
  const gap = typeof vital.value === 'number' ? GAPS[vital.key]?.(vital.value) : undefined

  return Number.isFinite(gap) ? Math.max(0, gap) : Infinity
}

const byGap = (a, b) => warningGapOf(a) - warningGapOf(b)

// The fine rows that make a player think: closest to their own warning line first. Ties keep
// the rng's order, so a pet with many far rows still varies them.
const nearestFine = (fine, rng, count) => [...rng.shuffle(fine)].sort(byGap).slice(0, count)

const rowOption = (vital) => ({ key: vital.key, text: vital.label, note: vital.display })

const verdictOf = (vital) => ({ key: vital.key, verdict: vital.verdict })

const byBadFirst = (a, b) => Number(b.verdict === 'bad') - Number(a.verdict === 'bad')

// The rows that decide what one sale fetches: the money in the pools, how fast it leaves, and
// the bag next to it.
const SALE_KEYS = ['liquidity', 'liquidityChange', 'bag']

const isSaleRow = (vital) => SALE_KEYS.includes(vital.key)

// The points a row costs the pet's health (healthParts), 0 when it costs none.
const pointsOf = (pet, key) => {
  const part = (pet.healthParts ?? []).find((row) => row.key === key)

  return part ? Math.abs(part.points) : 0
}

const costsHealth = (pet) => (vital) => pointsOf(pet, vital.key) > 0

// The flagged rows, the costliest first, then bad before watch.
const byCostOf = (pet) => (a, b) => {
  return pointsOf(pet, b.key) - pointsOf(pet, a.key) || byBadFirst(a, b)
}

// Each kind finds its answer row and the two other rows, or null when the pet's rows do not fit
// it. The answer row comes first. The other rows are the fine ones closest to their warning
// line, and a flagged answer is the costliest, so the biggest cost is always an option when it
// fits the kind.
const CHECKUP_KINDS = [
  {
    kind: 'problem',
    rowsOf: ({ pet, flagged, fine, rng }) => {
      if (flagged.length === 0 || fine.length < 2) return null

      return [[...flagged].sort(byCostOf(pet))[0], ...nearestFine(fine, rng, 2)]
    },
    whyOf: ({ answer }) => answer.explanation
  },
  {
    kind: 'notProblem',
    rowsOf: ({ pet, flagged, fine, rng }) => {
      if (flagged.length < 2 || fine.length === 0) return null

      return [...nearestFine(fine, rng, 1), ...[...flagged].sort(byCostOf(pet)).slice(0, 2)]
    },
    whyOf: ({ answer }) => CHECKUP_QUIZ.why.notProblem(answer)
  },
  {
    kind: 'healthUp',
    rowsOf: ({ pet, flagged, fine, rng }) => {
      const costly = flagged.filter(costsHealth(pet)).sort(byCostOf(pet))
      const free = fine.filter((vital) => !costsHealth(pet)(vital))
      if (costly.length === 0 || free.length < 2) return null

      return [costly[0], ...nearestFine(free, rng, 2)]
    },
    whyOf: ({ pet, answer }) => {
      return CHECKUP_QUIZ.why.healthUp({ ...answer, points: pointsOf(pet, answer.key) })
    }
  },
  {
    kind: 'sellToday',
    rowsOf: ({ pet, flagged, fine, rng }) => {
      const sale = flagged.filter(isSaleRow).sort(byCostOf(pet))
      if (sale.length === 0 || fine.length < 2) return null

      return [sale[0], ...nearestFine(fine, rng, 2)]
    },
    whyOf: ({ answer }) => CHECKUP_QUIZ.why.sellToday(answer)
  },
  {
    kind: 'mostCost',
    rowsOf: ({ pet, flagged, fine, rng }) => {
      const costly = flagged.filter(costsHealth(pet)).sort(byCostOf(pet))
      const [top, next] = costly
      const isClear = next !== undefined && pointsOf(pet, top.key) > pointsOf(pet, next.key)
      if (!isClear) return null

      const rows = [...costly.slice(0, 3), ...nearestFine(fine, rng, 3)].slice(0, 3)

      return rows.length === 3 ? rows : null
    },
    whyOf: ({ pet, answer }) => {
      return CHECKUP_QUIZ.why.mostCost({ ...answer, points: pointsOf(pet, answer.key) })
    }
  }
]

const DAY_MS = 24 * 60 * 60 * 1000

// Days take turns between two groups of kinds, so a pet whose rows fit a kind in each group never
// asks the same kind two days in a row, even when its rows change overnight. Within a group the
// kinds take turns too.
const KIND_GROUPS = [
  ['problem', 'sellToday'],
  ['healthUp', 'notProblem', 'mostCost']
]

// A group with one kind would ask it every other day (SUSD's peg as "my problem" on days 1, 3,
// 5 and so on). When the other group has 3 or more kinds, every second turn of the lone kind
// lends its day to the other group's kind that neither yesterday nor tomorrow asks.
const LEND_FROM = 3

// The day's kind among the ones built: its group's turn, else the other group's.
const turnPick = (built, turn) => {
  const inGroup = (group) => built.filter((row) => group.includes(row.kind))
  const [today, other] = [KIND_GROUPS[turn % 2], KIND_GROUPS[(turn + 1) % 2]].map(inGroup)
  const round = Math.floor(turn / 2)
  const lends = today.length === 1 && other.length >= LEND_FROM && round % 2 === 1
  if (lends) return other[(round + 1) % other.length]

  const list = today.length > 0 ? today : other

  return list[round % list.length]
}

// The day's number, plus a number of the pet's own, so pets do not all ask the same kind on
// one day.
const turnOf = (pet, day) => {
  const own = Math.floor(rngOf(['checkupTurn', pet.address].join('|')).next() * 1000)

  return Math.floor(Date.parse(`${ day }T00:00:00Z`) / DAY_MS) + own
}

/**
 * The question a pet that wants a check-up asks, about three of its check-up rows, their values
 * as notes. Its kind turns over by the day among the kinds the pet's rows fit (KIND_GROUPS), so
 * a pet whose rows fit both groups never asks the same kind two days in a row:
 * - problem: "Which of these is my problem?" One flagged row (bad first), two fine.
 * - notProblem: "Which of these is NOT my problem?" One fine row, two flagged.
 * - healthUp: "Which of these numbers would have to change for my health to go up?" One row
 *   that costs health (healthParts), two fine ones that cost none.
 * - sellToday: "If you sold me today, which of these would get in the way?" One flagged row of
 *   the pools or the bag (liquidity, liquidityChange, bag), two fine.
 * - mostCost: "Which of these costs me the most health?" With two or more rows that cost health
 *   and one clearly the costliest: up to three of them, filled with fine rows.
 * A flagged answer is the costliest row that fits, so SUSD's healthUp answer is its peg (-38),
 * not its GT Score (-10). The fine rows offered are the ones closest to their own warning line
 * (the hardest to tell apart), not the safest. No option's value is a verdict in words, and no
 * row whose meaning flips on this coin (a mint or freeze "Yes" marked good, as on a
 * stablecoin). `kind` says which. `hideVerdicts` is true: until it
 * is answered the screen shows no verdict colour or word for the rows (the check-up behind it
 * included), and `verdicts` [{ key, verdict }] are the options' verdicts to show after. Null for
 * a pet whose rows fit no kind, a ghost or no pet. The same all UTC day. `lastRow` is the row the
 * pet's last check-up was about (`fact.key`, kept as its game's `checkupRow`): while another kind
 * is about another row, that row is not asked again (SUSD asked about its peg every time).
 * `rested` lists the forms (checkupFormOf: kind and row) the pet asked and the player got right
 * in the last CHECKUP_REST_DAYS days (checkupHistoryOf): none of them is asked, and with nothing
 * else left the pet asks no check-up question that day. A form answered wrong can come back.
 * @param {{ pet: Object|null, day: string, lastRow?: string|null, rested?: string[] }} settings
 *   `pet` is a full PetState
 */
export const checkupQuizOf = ({ pet, day, lastRow = null, rested = [] }) => {
  if (!pet || pet.stage === 'ghost') return null

  const vitals = pet.vitals ?? []
  const turn = turnOf(pet, day)

  const built = CHECKUP_KINDS.flatMap((row) => {
    const rng = rngOf(['checkup', row.kind, day, pet.address].join('|'))
    const settings = { pet, flagged: vitals.filter(isFlaggedRow), fine: vitals.filter(isFineRow) }
    const rows = row.rowsOf({ ...settings, rng })

    return rows ? [{ ...row, rows, rng }] : []
  })

  const isRested = (row) => rested.includes(checkupFormOf(row.kind, row.rows[0].key))
  const askable = built.filter((row) => !isRested(row))
  if (askable.length === 0) return null

  const isNewRow = (row) => row.rows[0].key !== lastRow
  const fresh = askable.filter(isNewRow)
  const turns = fresh.length > 0 ? fresh : askable
  const { kind, rows: [answer, ...others], rng, whyOf } = turnPick(turns, turn)
  const rows = rng.shuffle([answer, ...others])

  return {
    id: `checkup.${ kind }`,
    kind,
    lesson: null,
    type: 'choice',
    prompt: CHECKUP_QUIZ.prompts[kind],
    voice: CHECKUP_QUIZ.prompts[kind],
    clue: null,
    options: rows.map(rowOption),
    answer: answer.key,
    why: whyOf({ pet, answer }),
    fact: { rule: 'checkup', kind, key: answer.key, mint: pet.address },
    pet: optionOf(pet),
    hidePet: false,
    hideVerdicts: true,
    verdicts: rows.map(verdictOf),
    reveal: { after: 2 }
  }
}

/**
 * One check-up question's form: its kind and the row it is about ('notProblem|marketCap').
 * @param {string} kind
 * @param {string} row
 */
export const checkupFormOf = (kind, row) => `${ kind }|${ row }`

// SUSD asked the same "NOT my problem" market cap question on days 2, 7 and 12. A form answered
// right rests this many days.
export const CHECKUP_REST_DAYS = 14

const DAYS_KEPT_MS = CHECKUP_REST_DAYS * DAY_MS

const daysAgoMs = (from, to) => Date.parse(`${ to }T00:00:00Z`) - Date.parse(`${ from }T00:00:00Z`)

const isRestingOn = (day) => ([, ask]) => {
  const ago = daysAgoMs(ask.day, day)

  return ask.right && ago >= 0 && ago < DAYS_KEPT_MS && ask.day < day
}

/**
 * What checkupQuizOf needs from the pet's past check-ups before `day`: `lastRow` (the row of the
 * last one) and `rested` (the forms answered right in the last CHECKUP_REST_DAYS days).
 * @param {Object|null} game The game book
 * @param {string} mint
 * @param {string} day
 * @returns {{ lastRow: string|null, rested: string[] }}
 */
export const checkupHistoryOf = (game, mint, day) => {
  if (!game) return { lastRow: null, rested: [] }

  const asks = Object.entries(petGameIn(game, mint).checkupAsks ?? {})

  return {
    lastRow: lastCheckupRowOf(game, mint, day),
    rested: asks.filter(isRestingOn(day)).map(([form]) => form)
  }
}

// The pet's asked forms with this one, the ones older than the rest dropped.
const asksAfter = (asks, form, right, day) => {
  const isKept = ([, ask]) => daysAgoMs(ask.day, day) < DAYS_KEPT_MS
  const kept = Object.entries(asks ?? {}).filter(isKept)

  return { ...Object.fromEntries(kept), [form]: { day, right } }
}

const checkedDayOf = (care, mint) => utcDayOf(care?.[mint]?.answered?.[NEED.CHECKUP])

const isCheckupAnswered = (care, mint, day) => checkedDayOf(care, mint) === day

/**
 * The row the pet's last check-up before `day` was about, for checkupQuizOf's `lastRow`.
 * @param {Object|null} game The game book
 * @param {string} mint
 * @param {string} day
 */
export const lastCheckupRowOf = (game, mint, day) => {
  if (!game) return null

  const { checkupDay, checkupRow } = petGameIn(game, mint)

  return checkupDay !== null && checkupDay < day ? checkupRow : null
}

// At most this many check-ups open a UTC day, so each one can have its bubble and the header
// counts what the habitat shows. The other pets that want one wait their turn as unwell.
export const CHECKUPS_PER_DAY = 3

const healthIn = (pet) => (Number.isFinite(pet?.health) ? pet.health : 100)

// POND's check-up came on days 9, 11 and 13, answered right each time. A check-up answered
// right rests this many days, today included, unless the pet's health fell CHECKUP_FALL_POINTS
// or more since.
export const CHECKUP_RIGHT_REST_DAYS = 7
export const CHECKUP_FALL_POINTS = 10

// Whether the pet's last check-up (its game's `checkupDay`) was answered right.
const wasLastCheckupRight = (petGame) => {
  const isRightThatDay = (ask) => ask.day === petGame.checkupDay && ask.right

  return Object.values(petGame.checkupAsks ?? {}).some(isRightThatDay)
}

/**
 * The check-ups open today: of the pets with a check-up question (`checkups`), at most
 * CHECKUPS_PER_DAY, the ones answered today first (they keep their turn all day), then the
 * worst health, then the one checked longest ago (never checked first). A pet checked yesterday
 * waits a day unless its health fell since (its game's `checkupHealth`), and one answered right
 * rests CHECKUP_RIGHT_REST_DAYS unless its health fell CHECKUP_FALL_POINTS. useGame passes the
 * result to the view as `checkups`, so `pets[mint].checkup.open`, the lessons and the header
 * agree on it.
 * @param {{ checkups: Iterable<string>, care: Object|null, game: Object|null,
 *   pets: Object[], day: string }} settings `pets` carry `address` and `health`
 * @returns {Set<string>}
 */
export const checkupPicksOf = ({ checkups, care, game, pets, day }) => {
  const healthOf = new Map(pets.map((pet) => [pet.address, healthIn(pet)]))
  const yesterday = dayBefore(day)
  const checkedOn = (mint) => checkedDayOf(care, mint) ?? ''

  const fallOf = (mint) => {
    const before = game ? petGameIn(game, mint).checkupHealth : null

    return Number.isFinite(before) ? before - healthOf.get(mint) : 0
  }

  const restsAfterRight = (mint) => {
    const petGame = game ? petGameIn(game, mint) : null
    if (!petGame?.checkupDay || !wasLastCheckupRight(petGame)) return false

    const ago = daysAgoMs(petGame.checkupDay, day) / DAY_MS

    return ago >= 1 && ago < CHECKUP_RIGHT_REST_DAYS && fallOf(mint) < CHECKUP_FALL_POINTS
  }

  const isAnsweredToday = (mint) => checkedOn(mint) === day
  const waitsADay = (mint) => checkedOn(mint) === yesterday && fallOf(mint) <= 0
  const isTurn = (mint) => !isAnsweredToday(mint) && !waitsADay(mint) && !restsAfterRight(mint)

  const byTurn = (a, b) => {
    return healthOf.get(a) - healthOf.get(b) ||
      checkedOn(a).localeCompare(checkedOn(b)) ||
      a.localeCompare(b)
  }

  const known = [...checkups].filter((mint) => healthOf.has(mint))
  const turns = known.filter(isTurn).sort(byTurn)

  return new Set([...known.filter(isAnsweredToday), ...turns].slice(0, CHECKUPS_PER_DAY))
}

/**
 * What a pet's trouble bubble says while its check-up question waits: a line that does not
 * name the problem, one of CHECKUP_QUIZ.bubbles picked by the pet ("I feel off. Check me?").
 * Null when the pet does not want a check-up (needsCheckup, the same rule as "needs a look"),
 * asks no check-up question today or it is answered today: then show its usual bubble ("My
 * pools are draining").
 * @param {{ pet: Object|null, care: Object, day: string }} settings `pet` a full PetState,
 *   `care` the care book by mint
 */
export const checkupBubbleOf = ({ pet, care, day }) => {
  if (!pet || !needsCheckup(pet) || !checkupQuizOf({ pet, day })) return null
  if (isCheckupAnswered(care, pet.address, day)) return null

  return rngOf(['checkupBubble', pet.address].join('|')).pick(CHECKUP_QUIZ.bubbles)
}

// A row key as the check-up rows have them ('liquidity', 'pegPrice').
const isRowKey = (value) => typeof value === 'string' && value.length > 0

/**
 * The check-up question answered: `{ right, key, kind }`, `key` the row the question was about
 * (its `fact.key`) and `kind` its kind (`fact.kind`): the pet's game keeps the form with the day
 * and whether it was right (`checkupAsks`), so a form answered right rests CHECKUP_REST_DAYS.
 * Either way the check-up need is answered (the full check-up opens) and it is the day's care
 * goal. Right gives the pet +3 bond, wrong nothing. The pet's game keeps the day,
 * the row and its health then (`checkupDay`, `checkupRow`, `checkupHealth`), for the next turn
 * (checkupPicksOf) and the next row (lastCheckupRowOf). reasons: unknown, answered (already
 * today)
 */
export const answerCheckupIn = (world, mint, answer) => {
  const day = utcDayOf(world.now)
  if (!world.pets.has(mint)) return refused(world, 'unknown')
  if (isCheckupAnswered(world.care, mint, day)) return refused(world, 'answered')

  const right = answer?.right === true
  const bond = right ? CHECKUP_BOND : 0
  const record = applyCare(world.care?.[mint] ?? null, NEED.CHECKUP, world.now)
  const answered = { ...world, care: { ...world.care, [mint]: record } }
  const { care, level } = withBond(answered, mint, bond)
  const health = world.pets.get(mint).health

  const row = isRowKey(answer?.key) ? answer.key : null
  const kind = isRowKey(answer?.kind) ? answer.kind : null
  const asks = petGameIn(world.game, mint).checkupAsks
  const form = row && kind ? checkupFormOf(kind, row) : null

  const checked = withPetGame(world.game, mint, {
    checkupDay: day,
    checkupRow: row,
    checkupHealth: Number.isFinite(health) ? health : null,
    checkupAsks: form ? asksAfter(asks, form, right, day) : asks ?? {}
  })

  const goal = withGoal(seenIn(checked, mint, level), 'care', day)

  return {
    game: goal.game,
    care,
    change: {
      ok: true,
      right,
      bond,
      ...level,
      giftPacked: goal.giftPacked,
      milestone: goal.milestone
    }
  }
}
