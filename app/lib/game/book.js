import { DAILY_ROUNDS_KEPT, NO_DAILY } from '@/app/lib/daily/game'
import { BARE, EARNED_LOOKS, MAX_LEVEL, isLook } from '@/app/lib/game/levels'
import { THING_KEYS } from '@/app/lib/game/things'
import {
  DAY_LOGS_KEPT,
  NO_LADDER_LOG,
  NO_PLAY_DAYS,
  WEEK_TEST_GRADES
} from '@/app/lib/game/week'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'

// A game book holds the free play of one wallet (or 'demo'): the treats, today's goals, the
// gift, the last visit and each pet's play, keyed by mint. Pure: storage lives in
// care/store.js, the rules in game/rules.js. Bond is not here: it lives in the care record.

export { GAME_PREFIX, gameKeyOf } from '@/app/lib/habitat/paths'

// A guess says how a coin moves by tomorrow: up, flat or down (rules.js GUESS_LINE_PERCENT).
export const GUESS_CHOICES = ['up', 'flat', 'down']

// The old name, kept for the screens that still import it.
export const FEELINGS = GUESS_CHOICES

const MOODS = ['ecstatic', 'happy', 'calm', 'worried', 'sad', 'devastated']

const isPlainObject = (value) => {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const isCount = (value) => Number.isInteger(value) && value >= 0

const isTime = (value) => Number.isFinite(value) && value > 0

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const isFlag = (value) => typeof value === 'boolean'

const isChoice = (value) => GUESS_CHOICES.includes(value)

const isMood = (value) => MOODS.includes(value)

const isWear = (value) => value === BARE || isLook(value) || EARNED_LOOKS.includes(value)

const isCalls = (value) => {
  return isPlainObject(value) && isCount(value.right) && isCount(value.total) &&
    value.right <= value.total
}

// Settled guesses since guesses were on the move: `flat` is how many of them came out flat, what
// saying flat every time would have got. A record saved before (with `soSo`) starts again.
const isRecord = (value) => isCalls(value) && isCount(value.flat) && value.flat <= value.total

const NO_RECORD = { right: 0, total: 0, flat: 0 }

const isFraction = (value) => Number.isFinite(value)

const isLevel = (value) => Number.isInteger(value) && value >= 1 && value <= MAX_LEVEL

// A best walk: the longest crumb streak and the most treats. Bests saved before walks paid
// what was grabbed ({ collected, total }) do not fit and fall back to none.
const isWalk = (value) => isPlainObject(value) && isCount(value.streak) && isCount(value.treats)

// A guess or result saved on the old faces (happy, so-so, sad) does not fit and falls back to
// none. The pet's guessDay stays, so it guesses again the next day.
const isGuess = (value) => isPlainObject(value) && isChoice(value.choice) && isTime(value.at)

const isResult = (value) => {
  return isPlainObject(value) && isChoice(value.choice) && isChoice(value.outcome) &&
    isFlag(value.right) && isCount(value.treats) && isTime(value.at) &&
    Number.isFinite(value.move) && typeof value.line === 'string'
}

// A pet's 24 hour move as a visit saw it, one a UTC day: what its usual move is read from.
const isMove = (value) => isPlainObject(value) && isDay(value.day) && Number.isFinite(value.move)

const isMoves = (value) => Array.isArray(value) && value.every(isMove)

const isMoodMap = (value) => isPlainObject(value) && Object.values(value).every(isMood)

const isHealth = (value) => value === null || Number.isFinite(value)

const isHealthNumber = (value) => Number.isFinite(value) && value >= 0 && value <= 100

const isRowKey = (value) => typeof value === 'string' && /^\w+$/.test(value)

// A check-up form ('notProblem|marketCap') with the day it was last asked and whether the
// player got it right (school/petQuiz.js checkupHistoryOf).
const isCheckupAsk = (value) => isPlainObject(value) && isDay(value.day) && isFlag(value.right)

const isCheckupForm = (key) => /^\w+\|\w+$/.test(key)

const isCheckupAsks = (value) => {
  const isEntry = ([key, ask]) => isCheckupForm(key) && isCheckupAsk(ask)

  return isPlainObject(value) && Object.entries(value).every(isEntry)
}

const isSeen = (value) => {
  return isPlainObject(value) &&
    isHealth(value.health) &&
    (value.stage === null || typeof value.stage === 'string') &&
    isFlag(value.asleep) &&
    Array.isArray(value.troubles)
}

// `seen` came later: a visit saved before it has none.
const isSeenMap = (value) => {
  return value === undefined || (isPlainObject(value) && Object.values(value).every(isSeen))
}

const isVisit = (value) => {
  return isPlainObject(value) && isTime(value.at) &&
    (value.realAt === undefined || isTime(value.realAt)) &&
    isMoodMap(value.moods) && isSeenMap(value.seen)
}

const isMint = (value) => typeof value === 'string' && value.length > 0

const isMoodLine = (line) => {
  return isPlainObject(line) && isMint(line.mint) && isMood(line.from) && isMood(line.to)
}

const NEWS_KINDS = ['ghost', 'worse', 'hatched', 'awake', 'better']

const isNewsLine = (line) => {
  return isPlainObject(line) && isMint(line.mint) && NEWS_KINDS.includes(line.kind) &&
    typeof line.line === 'string'
}

const isGuessLine = (line) => isPlainObject(line) && isMint(line.mint) && isResult(line)

const isGiftLine = (gift) => gift === null || (isPlainObject(gift) && isCount(gift.treats))

const isListOf = (isItem) => (value) => Array.isArray(value) && value.every(isItem)

const isPrice = (value) => Number.isFinite(value) && value > 0

const isBuy = (value) => {
  return isPlainObject(value) && isDay(value.day) && isPrice(value.price) && isPrice(value.coins)
}

// The practice plan: one pretend dollar a day on one pet, from its first buy on. `skipped` are
// days with no price.
const isPractice = (value) => {
  return isPlainObject(value) &&
    isMint(value.mint) &&
    isDay(value.startedDay) &&
    isListOf(isBuy)(value.buys) &&
    value.buys.length > 0 &&
    isListOf(isDay)(value.skipped)
}

const isWelcome = (value) => {
  return isPlainObject(value) &&
    isTime(value.since) &&
    (value.returning === undefined || isFlag(value.returning)) &&
    (value.news === undefined || isListOf(isNewsLine)(value.news)) &&
    isListOf(isMoodLine)(value.moods) &&
    isListOf(isGuessLine)(value.guesses) &&
    isGiftLine(value.gift) &&
    (value.quiet === undefined || isFlag(value.quiet)) &&
    (value.line === undefined || value.line === null || typeof value.line === 'string')
}

// Each field with its test and the value it falls back to. A broken field falls back alone.
// `wearAuto` marks a school look put on when its unit was done, `wearLevel` a level look put on
// by its level up: neither was chosen by the player. `firstLook` is the level 2 look the pet got
// when first seen, so the first pets of a wallet unlock different ones (levels.js). `moves` are
// its last 24 hour moves, one a day, for its usual move (rules.js usualMoveFor). `checkupDay`,
// `checkupRow` and `checkupHealth` are the day its last check-up was answered, the row it was
// about and its health then (school/petQuiz.js checkupPicksOf, lastCheckupRowOf), and
// `checkupAsks` the forms it asked lately ({ 'kind|row': { day, right } }). `mealPausedDay` is
// the first day a visit saw its meal plan paused (a ghost, or it can't eat), null while it is
// not: the week in review counts no missed meals from then (week.js).
const PET_FIELDS = {
  firstLook: [isLook, null],
  moves: [isMoves, []],
  wear: [isWear, null],
  wearAuto: [isFlag, false],
  wearLevel: [isFlag, false],
  seenLevel: [isLevel, null],
  treatDay: [isDay, null],
  treatsToday: [isCount, 0],
  walkPaidDay: [isDay, null],
  walkAnswerDay: [isDay, null],
  bestWalk: [isWalk, null],
  luckyDay: [isDay, null],
  guessDay: [isDay, null],
  guess: [isGuess, null],
  result: [isResult, null],
  calls: [isCalls, { right: 0, total: 0 }],
  record: [isRecord, NO_RECORD],
  planPaidDay: [isDay, null],
  quizDay: [isDay, null],
  checkupDay: [isDay, null],
  checkupRow: [isRowKey, null],
  checkupHealth: [isHealthNumber, null],
  checkupAsks: [isCheckupAsks, {}],
  mealPausedDay: [isDay, null]
}

// `paidPlays` counts the walks and plan rounds that paid today, `quizBonds` the pets' own
// questions answered right today. `gm` and `walk` say a pet was greeted or walked today, but the
// three goals are learn, care and guess. `later` holds the ids of the Next steps put off today,
// oldest first (next.js laterStepIn).
const isStepId = (value) => typeof value === 'string' && value.length <= 200

export const LATER_STEPS_KEPT = 30

const TODAY_FIELDS = {
  day: [isDay, null],
  paidPlays: [isCount, 0],
  quizBonds: [isCount, 0],
  gm: [isFlag, false],
  walk: [isFlag, false],
  learn: [isFlag, false],
  care: [isFlag, false],
  guess: [isFlag, false],
  plan: [isFlag, false],
  later: [(value) => isListOf(isStepId)(value) && value.length <= LATER_STEPS_KEPT, []]
}

// `firstDay` is the day the lesson was first finished: a unit opens the day after its last
// lesson's. Lessons finished before it was kept have none and count as long ago.
const LESSON_FIELDS = {
  days: [isCount, 0],
  firstDay: [isDay, null],
  lastDay: [isDay, null],
  perfect: [isFlag, false]
}

// A ladder month's best round: the player's edge over the plan (plan/round.js edgeOf) and the
// two average prices.
const isLadderBest = (value) => {
  return value === null || (isPlainObject(value) && isFraction(value.edge) &&
    isFraction(value.paid) && isFraction(value.planPaid))
}

const isLadderMonth = (value) => {
  return isPlainObject(value) && isCount(value.plays) && isFlag(value.cleared) &&
    isLadderBest(value.best)
}

const isMonthKeyOf = (months) => (key) => months.some((month) => month.key === key)

const isLadderMonthsOf = (months) => (value) => {
  const isKey = isMonthKeyOf(months)
  const isEntry = ([key, month]) => isKey(key) && isLadderMonth(month)

  return isPlainObject(value) && Object.entries(value).every(isEntry)
}

// A month ladder (plan/ladder.js): `from` the UTC day number its first month opened, null
// before it started, and each played month's plays, cleared flag and best. The first ladder
// takes LADDER's keys, the second LADDER_TWO's.
const isLadderOf = (months) => (value) => {
  const isFrom = value?.from === null || isCount(value?.from)

  return isPlainObject(value) && isFrom && isLadderMonthsOf(months)(value.months)
}

const isLadder = isLadderOf(LADDER)

const isLadderTwo = isLadderOf(LADDER_TWO)

const NO_LADDER = { from: null, months: {} }

// `best` and `worst` are the player's rounds against the plan, (planPaid - paid) / planPaid:
// above 0 when the player paid less.
const PLAN_FIELDS = {
  you: [isCount, 0],
  plan: [isCount, 0],
  rounds: [isCount, 0],
  best: [isFraction, null],
  worst: [isFraction, null],
  ladder: [isLadder, NO_LADDER],
  ladderTwo: [isLadderTwo, NO_LADDER]
}

const FLAME_FIELDS = {
  days: [isCount, 0],
  lastDay: [isDay, null]
}

const GIFT_FIELDS = {
  step: [isCount, 0],
  packedDay: [isDay, null]
}

// The sharing side (game/social.js). `badges` are the badge keys earned (share/badges.js), kept
// once earned; `badgesNew` the ones the screens have not announced yet. `rested` counts the ghosts
// laid to rest, `restedSignatures` the last lay to rest transactions counted, so one is never
// counted twice. `visit` is the friend's pet visiting ({ code, seenAt, treats }, its share code,
// when it first showed and the treats it paid then), `visitPaidDay` the day a visit last paid.
// `friends` are the friends whose postcard came back, once each ({ id, day }). `share` is the
// Next step that offers a share: the day it was first offered, the day it was opened or put
// away, and what is worth showing ({ id, day, card }, newest last). `frogQuizDay` is the real
// UTC day the market mood frog's question was last answered (mood/game.js), `strayDay` the one
// the day's stray was last answered (stray/game.js).
export const BADGES_KEPT = 60
export const FRIENDS_KEPT = 100
export const RESTED_SIGNATURES_KEPT = 20
export const SHARES_KEPT = 10

const CODE_LONGEST = 400

const isWord = (value) => typeof value === 'string' && /^\w{1,40}$/.test(value)

const isSignature = (value) => typeof value === 'string' && value.length > 0 && value.length <= 200

const isFriendId = (value) => typeof value === 'string' && /^[\w-]{8}$/.test(value)

const isFriend = (value) => isPlainObject(value) && isFriendId(value.id) && isDay(value.day)

const isCode = (value) => {
  return typeof value === 'string' && value.length > 0 && value.length <= CODE_LONGEST
}

const isVisitor = (value) => isPlainObject(value) && isCode(value.code) && isTime(value.seenAt)

const isCard = (value) => isPlainObject(value) && isWord(value.kind)

const isShareItem = (value) => {
  return isPlainObject(value) && isStepId(value.id) && isDay(value.day) && isCard(value.card)
}

// Each item on its own, the first of each key kept, the newest `most`.
const cleanListOf = (isItem, keyOf, most) => (saved) => {
  if (!Array.isArray(saved)) return []

  const items = saved.filter(isItem)
  const keys = items.map(keyOf)
  const isFirst = (item, index) => keys.indexOf(keyOf(item)) === index

  return items.filter(isFirst).slice(-most)
}

const itself = (value) => value

const idOf = (item) => item.id

const cleanBadges = cleanListOf(isWord, itself, BADGES_KEPT)

const cleanFriends = cleanListOf(isFriend, idOf, FRIENDS_KEPT)

const cleanSignatures = cleanListOf(isSignature, itself, RESTED_SIGNATURES_KEPT)

const cleanShareItems = cleanListOf(isShareItem, idOf, SHARES_KEPT)

const NO_SHARE = { offeredDay: null, doneDay: null, items: [] }

const cleanShare = (saved) => {
  const source = isPlainObject(saved) ? saved : {}

  return {
    offeredDay: isDay(source.offeredDay) ? source.offeredDay : null,
    doneDay: isDay(source.doneDay) ? source.doneDay : null,
    items: cleanShareItems(source.items)
  }
}

const cleanWith = (fields, saved) => {
  const source = isPlainObject(saved) ? saved : {}

  const fieldOf = ([key, [isValid, fallback]]) => {
    return [key, isValid(source[key]) ? source[key] : fallback]
  }

  return Object.fromEntries(Object.entries(fields).map(fieldOf))
}

export const newPetGame = () => cleanWith(PET_FIELDS, {})

export const newGameBook = () => ({
  treats: 0,
  today: cleanWith(TODAY_FIELDS, {}),
  gift: cleanWith(GIFT_FIELDS, {}),
  school: {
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
  },
  plan: cleanWith(PLAN_FIELDS, {}),
  flame: cleanWith(FLAME_FIELDS, {}),
  calls: { right: 0, total: 0 },
  record: NO_RECORD,
  sampleDays: 0,
  sampleBackDays: 0,
  sampleSeenDay: null,
  things: [],
  practice: null,
  lastVisit: null,
  welcome: null,
  weekSeenDay: null,
  shopSeenDay: null,
  ladderSeenDay: null,
  playDays: NO_PLAY_DAYS,
  dayLogs: [],
  badges: [],
  badgesNew: [],
  rested: 0,
  restedSignatures: [],
  visit: null,
  visitPaidDay: null,
  frogQuizDay: null,
  strayDay: null,
  friends: [],
  share: NO_SHARE,
  daily: NO_DAILY,
  pets: {}
})

const cleanEach = (fields) => (saved) => {
  if (!isPlainObject(saved)) return {}

  const entries = Object.entries(saved).map(([key, item]) => [key, cleanWith(fields, item)])

  return Object.fromEntries(entries)
}

// Books saved before guesses kept their total only counted the right ones, as `rightCalls`.
const cleanPet = (saved) => {
  const pet = cleanWith(PET_FIELDS, saved)
  const oldRight = isPlainObject(saved) && isCount(saved.rightCalls) ? saved.rightCalls : null
  const hasCalls = isPlainObject(saved) && isCalls(saved.calls)

  return oldRight !== null && !hasCalls
    ? { ...pet, calls: { right: oldRight, total: oldRight } }
    : pet
}

const cleanPets = (saved) => {
  if (!isPlainObject(saved)) return {}

  return Object.fromEntries(Object.entries(saved).map(([key, item]) => [key, cleanPet(item)]))
}

// A lesson saved with no day done is no record at all.
const cleanLessons = (saved) => {
  const lessons = Object.entries(cleanEach(LESSON_FIELDS)(saved))

  return Object.fromEntries(lessons.filter(([, lesson]) => lesson.days > 0))
}

// A question maker's id, 'lesson.maker'.
const isMakerId = (key) => /^\w+\.\w+$/.test(key)

// Maker ids with a day: `missed` the day it was last answered wrong, `asked` the day a round
// last asked it. `rechecks` is no longer filled (school/rules.js reviewsAfter) and is kept so old
// saves read.
const isQuizAnswer = (answer) => {
  return isPlainObject(answer) && isMakerId(answer.id) && isFlag(answer.right)
}

// The day's quiz so far, so a reload goes on with the same quiz:
// { day, ids, answers: [{ id, right }] }.
const cleanQuizProgress = (saved) => {
  if (!isPlainObject(saved) || !isDay(saved.day) || !Array.isArray(saved.answers)) return null

  const ids = Array.isArray(saved.ids) ? saved.ids.filter(isMakerId) : []
  const answers = saved.answers.filter(isQuizAnswer).map(({ id, right }) => ({ id, right }))

  return { day: saved.day, ids, answers }
}

const cleanDays = (saved) => {
  if (!isPlainObject(saved)) return {}

  const isEntry = ([key, day]) => isMakerId(key) && isDay(day)

  return Object.fromEntries(Object.entries(saved).filter(isEntry))
}

// What today's lesson and practice rounds showed, as lessons.js seenKeyOf keys: { day, keys }.
const isSeenKey = (key) => typeof key === 'string' && isMakerId(key.split('|')[0])

const cleanSeenToday = (saved) => {
  if (!isPlainObject(saved) || !isDay(saved.day) || !Array.isArray(saved.keys)) return null

  return { day: saved.day, keys: saved.keys.filter(isSeenKey) }
}

// What the rounds showed in the last 14 days, as seenKeyOf keys with the day (school/rules.js
// withSeenLately).
const cleanSeenLately = (saved) => {
  if (!isPlainObject(saved)) return {}

  const isEntry = ([key, day]) => isSeenKey(key) && isDay(day)

  return Object.fromEntries(Object.entries(saved).filter(isEntry))
}

const WEEK_GRADES = WEEK_TEST_GRADES.map((row) => row.grade)

// A week test taken (school/weekTest.js): its week number, the day, the right first tries of how
// many, and the grade.
const isWeekTest = (value) => {
  return isPlainObject(value) && Number.isInteger(value.week) && value.week >= 1 &&
    isDay(value.day) && isCount(value.right) && isCount(value.of) && value.right <= value.of &&
    WEEK_GRADES.includes(value.grade)
}

const cleanWeekTests = (saved) => {
  if (!Array.isArray(saved)) return []

  const byWeek = new Map(saved.filter(isWeekTest).map((test) => [test.week, test]))

  return [...byWeek.values()].sort((a, b) => a.week - b.week)
}

const cleanSchool = (saved) => {
  const school = isPlainObject(saved) ? saved : {}

  return {
    lessons: cleanLessons(school.lessons),
    quizDay: isDay(school.quizDay) ? school.quizDay : null,
    practiceDay: isDay(school.practiceDay) ? school.practiceDay : null,
    practicedDay: isDay(school.practicedDay) ? school.practicedDay : null,
    quizProgress: cleanQuizProgress(school.quizProgress),
    missed: cleanDays(school.missed),
    rechecks: cleanDays(school.rechecks),
    asked: cleanDays(school.asked),
    seenToday: cleanSeenToday(school.seenToday),
    seenLately: cleanSeenLately(school.seenLately),
    weekTests: cleanWeekTests(school.weekTests)
  }
}

// Books saved before plan rounds paid called today's paid plays `walksPaid`.
const cleanToday = (saved) => {
  const today = cleanWith(TODAY_FIELDS, saved)
  const oldCount = isPlainObject(saved) && isCount(saved.walksPaid) ? saved.walksPaid : 0

  return isPlainObject(saved) && !isCount(saved.paidPlays)
    ? { ...today, paidPlays: oldCount }
    : today
}

const isThingKey = (key) => THING_KEYS.includes(key)

// The habitat's things, each key once, in the order bought. An unknown key is dropped on its
// own, so one bad key never takes what was bought with it.
const cleanThings = (saved) => (Array.isArray(saved) ? [...new Set(saved.filter(isThingKey))] : [])

const isCountsOf = (keys) => (value) => {
  const isCountAt = (key) => isCount(value[key])

  return isPlainObject(value) && keys.every(isCountAt)
}

const isDayGuesses = isCountsOf(['right', 'total', 'flat'])
const isDayPlan = isCountsOf(['you', 'plan', 'rounds'])
const isDayRounds = isCountsOf(['passed', 'notPassed', 'newLessons'])

// The daily month (daily/game.js): the record, the calm streak and the counted rounds, each with
// PlanRun's `spend` ([{ day, usd }]). A book saved before has none.
const DAILY_WINNERS = ['you', 'plan', null]

const isSpendRow = (row) => {
  return isPlainObject(row) && isCount(row.day) && Number.isFinite(row.usd) && row.usd > 0
}

const isDailyRound = (value) => {
  return isPlainObject(value) && Number.isInteger(value.number) && value.number >= 1 &&
    isDay(value.day) && isTime(value.paid) && isTime(value.planPaid) && isCount(value.fed) &&
    DAILY_WINNERS.includes(value.winner) && Array.isArray(value.spend) &&
    value.spend.every(isSpendRow)
}

const numberOf = (round) => round.number

const cleanDailyRounds = cleanListOf(isDailyRound, numberOf, DAILY_ROUNDS_KEPT)

const isDailyCounts = isCountsOf(['you', 'plan', 'ties', 'played', 'streak'])

const isDaily = (value) => {
  return isDailyCounts(value) && (value.lastDay === null || isDay(value.lastDay))
}

const cleanDaily = (saved) => {
  if (!isDaily(saved)) return NO_DAILY

  const { you, plan, ties, played, streak, lastDay } = saved

  return { you, plan, ties, played, streak, lastDay, rounds: cleanDailyRounds(saved.rounds) }
}

// Logs saved before the ladder have no `ladder` part: they read as no months cleared.
const isDayLadder = (value) => value === undefined || isCountsOf(['cleared'])(value)

// One day of play for the week in review (game/week.js): the settled guesses counted, the Beat
// the plan rounds and the lesson and practice rounds that day.
const isDayLog = (value) => {
  return isPlainObject(value) &&
    isDay(value.day) &&
    isDayGuesses(value.guesses) &&
    isDayPlan(value.plan) &&
    isDayRounds(value.rounds) &&
    isDayLadder(value.ladder)
}

// Logs saved before `played` count as played when something happened that day.
const hasPlay = (log) => {
  const { guesses, plan, rounds } = log

  return guesses.total + plan.rounds + rounds.passed + rounds.notPassed > 0
}

const withLadderLog = (log) => ({
  ...log,
  played: typeof log.played === 'boolean' ? log.played : hasPlay(log),
  ladder: log.ladder ?? NO_LADDER_LOG
})

// The day logs oldest first, one a day, the newest DAY_LOGS_KEPT. A broken one is dropped on its
// own.
const cleanDayLogs = (saved) => {
  if (!Array.isArray(saved)) return []

  const byDay = new Map(saved.filter(isDayLog).map(withLadderLog).map((log) => [log.day, log]))
  const byDate = (a, b) => (a.day < b.day ? -1 : 1)

  return [...byDay.values()].sort(byDate).slice(-DAY_LOGS_KEPT)
}

const isPlayDays = (value) => {
  return isPlainObject(value) && isCount(value.count) &&
    (value.lastDay === null || isDay(value.lastDay)) &&
    (value.firstDay === undefined || value.firstDay === null || isDay(value.firstDay))
}

// The days of play ever (game/week.js withPlayedDayIn). A book saved before counts its played
// day logs.
const cleanPlayDays = (saved, logs) => {
  if (isPlayDays(saved)) {
    return { count: saved.count, lastDay: saved.lastDay, firstDay: saved.firstDay ?? null }
  }

  const played = logs.filter((log) => log.played)

  return {
    count: played.length,
    lastDay: played.at(-1)?.day ?? null,
    firstDay: played[0]?.day ?? null
  }
}

// `sampleDays` is how many sample days the sample moved on, `sampleBackDays` the real days its
// clock holds back and `sampleSeenDay` the real day it was last opened (game/sample.js). Always
// 0, 0 and null for a real wallet. `practice` is the old practice plan, which the meal
// plan replaced: it is only read back so practice/plan.js still runs until it is removed.
// `weekSeenDay` is the day the welcome back card last showed the week in review, `shopSeenDay`
// the day the player last opened the shop from Next (game/things.js seeShopIn), `ladderSeenDay`
// the day the player opened or played the month ladder (school/rules.js seeLadderIn).
const BOOK_FIELDS = {
  treats: [isCount, 0],
  calls: [isCalls, { right: 0, total: 0 }],
  record: [isRecord, NO_RECORD],
  sampleDays: [isCount, 0],
  sampleBackDays: [isCount, 0],
  sampleSeenDay: [isDay, null],
  practice: [isPractice, null],
  lastVisit: [isVisit, null],
  welcome: [isWelcome, null],
  weekSeenDay: [isDay, null],
  shopSeenDay: [isDay, null],
  ladderSeenDay: [isDay, null],
  rested: [isCount, 0],
  visit: [isVisitor, null],
  visitPaidDay: [isDay, null],
  frogQuizDay: [isDay, null],
  strayDay: [isDay, null]
}

/**
 * Reads a saved game book. Anything broken is dropped field by field and pet by pet, never the
 * whole book.
 * @param {string|null} text
 */
export const parseGameBook = (text) => {
  try {
    const saved = JSON.parse(text ?? '{}')
    if (!isPlainObject(saved)) return newGameBook()

    return {
      ...cleanWith(BOOK_FIELDS, saved),
      today: cleanToday(saved.today),
      gift: cleanWith(GIFT_FIELDS, saved.gift),
      school: cleanSchool(saved.school),
      plan: cleanWith(PLAN_FIELDS, saved.plan),
      flame: cleanWith(FLAME_FIELDS, saved.flame),
      things: cleanThings(saved.things),
      dayLogs: cleanDayLogs(saved.dayLogs),
      playDays: cleanPlayDays(saved.playDays, cleanDayLogs(saved.dayLogs)),
      badges: cleanBadges(saved.badges),
      badgesNew: cleanBadges(saved.badgesNew),
      restedSignatures: cleanSignatures(saved.restedSignatures),
      friends: cleanFriends(saved.friends),
      share: cleanShare(saved.share),
      daily: cleanDaily(saved.daily),
      pets: cleanPets(saved.pets)
    }
  } catch {
    return newGameBook()
  }
}

export const petGameIn = (book, mint) => book.pets[mint] ?? newPetGame()

export const withPetGame = (book, mint, changes) => ({
  ...book,
  pets: { ...book.pets, [mint]: { ...petGameIn(book, mint), ...changes } }
})

// Today's counters, fresh when the saved ones are from another day.
export const todayIn = (book, day) => {
  return book.today.day === day
    ? book.today
    : { ...cleanWith(TODAY_FIELDS, {}), day }
}
