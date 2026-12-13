import {
  formatCents,
  formatChange,
  formatCount,
  formatPercent,
  formatPriceFull,
  formatUsd,
  roundSignificant
} from '@/app/lib/format'
import {
  apartPets,
  formatCoins,
  hasNumber,
  isAlive,
  nameOf,
  numberOf,
  poolOf,
  poolsOf
} from '@/app/lib/school/numbers'

// The building blocks of questions. A maker is `(pets, day, tools) => question | null`: `pets`
// are the habitat's PetStates, `day` the UTC day and `tools.rng` a seeded random for that day.
// It returns null when the habitat (with the example pets) cannot make it.
//
// Every question carries a `fact`: what it asks, in a form the tests check against the pets'
// own numbers with code of their own.

// Coins in a sum the why shows: six significant digits, so dividing by them gives the price
// shown to its last digit.
const formatSumCoins = (value) => {
  const rounded = value >= 1e5 ? Math.round(value) : roundSignificant(value, 6)
  const [whole, decimals] = String(rounded).split('.')
  const grouped = Number(whole).toLocaleString('en-US')

  return decimals ? `${ grouped }.${ decimals }` : grouped
}

// A lesson's prices keep every digit, not the counted zeros the screens show ($0.0₄41): each one
// is a number a sum is worked from, and no lesson prints one past 6 decimals (lessons.js
// isEasyToRead).
export const FORMAT = {
  usd: formatUsd,
  cents: formatCents,
  change: formatChange,
  percent: formatPercent,
  price: formatPriceFull,
  count: formatCount,
  coins: formatCoins,
  sumCoins: formatSumCoins
}

export const both = (...tests) => (pet) => tests.every((test) => test(pet))

const SHOWN_SIZES = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }

/**
 * The number a formatted text shows: '$1.2K' is 1200, '-14%' is -14, '$0.62' is 0.62.
 * @param {string} text
 * @returns {number|null}
 */
export const shownNumberOf = (text) => {
  const match = String(text).match(/(-?)\$?([\d,]*\.?\d+)([KMBT]?)/)
  if (!match) return null

  const [, sign, digits, suffix] = match
  const number = Number(digits.replaceAll(',', '')) * (SHOWN_SIZES[suffix] ?? 1)

  return sign === '-' ? -number : number
}

// A number rounded the way `format` shows it. A sum done on it comes out exactly on screen:
// round the inputs once, then work everything out from them.
export const asShown = (format) => (value) => shownNumberOf(format(value))

// Coins that follow another price on purpose: a stablecoin stays near $1, a staking token near
// the SOL it stands for. `backing` is the engine's signals.backing.
const STEADY_BACKINGS = ['stablecoin', 'staking']

export const isSteadyKind = (pet) => {
  return pet.isStablecoin === true || STEADY_BACKINGS.includes(pet.backing)
}

// Most lessons are about coins that live and move on their own: no ghosts, no stablecoins and
// no staking tokens. Their market cap, a rise to $1 or a day's move teaches nothing about them.
export const isLive = (pet) => isAlive(pet) && !isSteadyKind(pet)

export const optionOf = (pet) => ({
  mint: pet.address,
  name: nameOf(pet),
  example: pet.example === true
})

// The pet a question is about, as the screens show it next to the question.
const subjectOf = (pet) => (pet ? optionOf(pet) : null)

/**
 * A pick question. Each option is a pet with a `note`: a short line with a number to reason
 * from, or null when the pets' own looks carry the answer (faces, sleep, belly, bowl, ghosts).
 */
export const pickQuestion = ({ prompt, pets, answer, why, fact, noteOf = null }) => ({
  type: 'pick',
  prompt,
  options: pets.map((pet) => ({ ...optionOf(pet), note: noteOf ? noteOf(pet) : null })),
  answer: answer.address,
  why,
  fact
})

// Some words for the same idea, a prompt or a function of the numbers.
export const textOf = (words, numbers) => (typeof words === 'function' ? words(numbers) : words)

/**
 * A true or false question. With an `opposite` (the same idea said the other way round) and
 * a seeded `rng`, half the time it asks the opposite, so the answer flips and the fact says
 * `negate`.
 */
export const truthQuestion = (settings) => {
  const { prompt, answer, why, fact, pet = null, opposite = null, rng = null } = settings
  const flips = opposite !== null && rng !== null && rng.next() < 0.5

  return {
    type: 'truth',
    prompt: flips ? opposite : prompt,
    answer: flips ? !answer : Boolean(answer),
    why,
    fact: flips ? { ...fact, negate: true } : fact,
    pet: subjectOf(pet)
  }
}

export const choiceQuestion = (settings, rng) => {
  const { prompt, voice = null, clue = null, options, answer, why, fact, pet = null } = settings

  return {
    type: 'choice',
    prompt,
    voice,
    clue,
    options: rng.shuffle(options),
    answer,
    why,
    fact,
    pet: subjectOf(pet)
  }
}

/**
 * A chart question: a coin's price over its last days as a line, and one tap on a day. `closes`
 * are the prices the line goes through, oldest first: where each day starts and where the last
 * one ends, so one more than there are days. `days` are the columns: { key, label, change },
 * the UTC day, "Dec 4" and its move as the screen prints it once answered.
 */
export const chartQuestion = ({ prompt, voice = null, pet, closes, days, answer, why, fact }) => ({
  type: 'chart',
  prompt,
  voice,
  chart: { closes, days },
  answer,
  why,
  fact,
  pet: subjectOf(pet)
})

// A slider has about this many positions a thumb can stop on (the screen's sliderRangeOf uses
// the same count).
export const SLIDER_POSITIONS = 150

export const slidePositionOf = (range) => {
  return Math.max(range.step ?? 0, (range.max - range.min) / SLIDER_POSITIONS)
}

// "Close enough" is at most this share of the answer and this many stops off it. The tester's
// 7 for a true 4.9% and $186 for $195 read "Close enough" before.
export const CLOSE_SHARE = 0.15
export const CLOSE_STOPS = 2

/**
 * A guess on a slider, only for an estimate ("about how much"): a sum the player can work out
 * exactly is a choice instead (sumChoiceQuestion). A guess is never at a number nobody showed:
 * the prompt gives the numbers to work it out from, or `clue` does (one short line under the
 * prompt). Only the answer's own stop is right, and its why prints that stop. `within` is the
 * band that is close enough (guessResultOf); placedGuess cuts it to CLOSE_SHARE of the answer
 * and CLOSE_STOPS stops.
 */
export const guessQuestion = (settings) => {
  const {
    prompt,
    voice = null,
    clue = null,
    range,
    answer,
    within,
    why,
    fact,
    pet = null
  } = settings

  return {
    type: 'guess',
    prompt,
    voice,
    clue,
    range,
    answer,
    within,
    why,
    fact,
    pet: subjectOf(pet)
  }
}

// A slider spans at most about this many times the answer, so the answer is not lost in a wide
// range, and at least this many steps, so 3 positions stay a small share of it.
const SPAN_TIMES = 3
const SPAN_STEPS_AT_LEAST = 60

// The range cut down to SPAN_TIMES the answer, with the answer somewhere from a fifth to four
// fifths of the way along, inside the maker's own bounds.
const narrowedOf = ({ range, answer }, rng) => {
  const span = range.max - range.min
  const most = Math.max(SPAN_TIMES * Math.abs(answer), SPAN_STEPS_AT_LEAST * range.step)
  if (span <= most) return range

  const below = most * (0.2 + rng.next() * 0.6)
  const min = Math.min(Math.max(answer - below, range.min), range.max - most)

  return { ...range, min, max: min + most }
}

// The close band: the maker's own, cut to CLOSE_SHARE of the answer and CLOSE_STOPS stops.
const withinOf = (range, within, answer) => {
  const most = Math.min(CLOSE_SHARE * Math.abs(answer), CLOSE_STOPS * shownStepOf(range))

  return Math.min(within, most)
}

const isAnswerInside = (range, answer, within) => {
  return range.min <= answer - within && answer + within <= range.max
}

// Ranges with the answer `reach` away from the middle: the range shrunk on either side first,
// so a share stays inside 0 to 100, else grown.
const RANGE_MOVES = [
  ({ range, answer, reach }) => ({ ...range, max: 2 * (answer - reach) - range.min }),
  ({ range, answer, reach }) => ({ ...range, min: 2 * (answer + reach) - range.max }),
  ({ range, answer, reach }) => ({ ...range, max: 2 * (answer + reach) - range.min })
]

// The answer stays this share of the range away from the middle at least, as well as `within`.
const MIDDLE_GAP = 0.08

const awayFromMiddle = ({ range, answer, within }, rng) => {
  const middle = (range.min + range.max) / 2
  const gap = Math.max(within, (range.max - range.min) * MIDDLE_GAP)
  if (Math.abs(answer - middle) > gap) return range

  // A step more, so rounding the ends out to the grid never brings the middle back.
  const reach = gap * (1.2 + rng.next() * 0.5) + (range.step ?? 0)
  const moved = RANGE_MOVES.map((move) => move({ range, answer, reach }))
  const fits = moved.filter((candidate) => isAnswerInside(candidate, answer, within))
  const shrunk = fits.filter((candidate) => candidate !== moved[2])

  return rng.pick(shrunk.length > 0 ? shrunk : fits) ?? range
}

// Slider values sit on the step grid: whole multiples of the step, cut to 12 digits so 0.1
// steps read 0.3, not 0.30000000000000004.
const toGrid = (value, step, round = Math.round) => {
  return Number((round(value / step) * step).toPrecision(12))
}

// The range widened out to the grid, so min, max and every stop are reachable values.
const onGrid = (range) => ({
  ...range,
  min: toGrid(range.min, range.step, Math.floor),
  max: toGrid(range.max, range.step, Math.ceil)
})

const onStep = (range, value) => {
  return Math.min(range.max, Math.max(range.min, toGrid(value, range.step)))
}

// A slider starts on the stop in the middle of its range, so where it starts gives nothing
// away. A middle in the close band moves one band and a stop past it, away from the answer.
const startOf = (range, answer, within) => {
  const step = shownStepOf(range)
  const middle = toGrid((range.min + range.max) / 2, step)
  if (Math.abs(middle - answer) > within) return middle

  const away = middle >= answer ? 1 : -1
  const moved = toGrid(answer + away * (within + step), step)

  return Math.min(range.max, Math.max(range.min, moved))
}

// The step the screen gives a slider (schoolWords.js sliderRangeOf): the range's own step, or
// the range over SLIDER_POSITIONS when that is coarser, up to 1, 2 or 5 times a power of ten.
const NICE_STEPS = [1, 2, 5, 10]

const niceAtLeast = (value) => {
  const power = 10 ** Math.floor(Math.log10(value))

  return NICE_STEPS.map((nice) => nice * power).find((nice) => nice >= value * (1 - 1e-9))
}

// Percents and counts show as whole numbers, so their steps are whole too.
const isWholeUnit = (range) => range.unit === '%' || !range.unit

const shownStepOf = (range) => {
  const step = niceAtLeast(Math.max(range.step, (range.max - range.min) / SLIDER_POSITIONS))

  return isWholeUnit(range) ? Math.max(1, step) : step
}

const isOnStep = (value, step) => {
  const stops = value / step

  return Math.abs(stops - Math.round(stops)) < 1e-6
}

// The round steps finer than `step`, coarsest first, down to a thousandth of it.
const finerSteps = (step) => {
  const power = 10 ** Math.floor(Math.log10(step) + 1e-9)
  const powers = [power, power / 10, power / 100, power / 1000]

  return powers
    .flatMap((each) => [5, 2, 1].map((nice) => Number((nice * each).toPrecision(12))))
    .filter((candidate) => candidate < step * (1 - 1e-9))
}

// A slider this narrow next to its answer (a third of it) gives the answer away, so a finer
// step that needs a narrower one is not taken.
const SPAN_AT_LEAST = 1 / 3

// The shares of the widest range a finer step allows, tried in turn.
const SPAN_SHARES = [1, 0.8, 0.6]

// A finer step's range keeps 2 positions spare, so rounding its ends out to the grid never
// takes it past SLIDER_POSITIONS stops, where the screen would show a coarser step.
const STOPS_AT_MOST = SLIDER_POSITIONS - 2

const placedOn = (question, rng) => {
  const { answer } = question
  const narrowed = narrowedOf(question, rng)
  const first = withinOf(narrowed, question.within, answer)
  const range = onGrid(awayFromMiddle({ range: narrowed, answer, within: first }, rng))
  const within = withinOf(range, question.within, answer)

  return { ...question, within, range: { ...range, start: startOf(range, answer, within) } }
}

// A slider on a finer round step that has the answer as a stop, in a range narrow enough for the
// screen to keep that step: $0.01575 is a stop at $0.00005, not at $0.0005. A whole unit never
// goes under a step of 1.
const onAnswerStep = (question, placed, rng) => {
  const { answer } = question
  const least = isWholeUnit(question.range) ? 1 : 0
  const isWideEnough = (step) => STOPS_AT_MOST * step >= SPAN_AT_LEAST * Math.abs(answer)
  const isAnswerStop = (step) => step >= least && isOnStep(answer, step) && isWideEnough(step)
  const step = finerSteps(shownStepOf(placed.range)).find(isAnswerStop)
  if (!step) return placed

  const { min, max } = question.range
  const most = Math.min(STOPS_AT_MOST * step, max - min)

  // The answer a fifth to a third of the way in from one end, so it is off the middle and
  // nothing widens the range again. A narrower range is tried when the bounds cut it short.
  const settledAt = (share) => {
    const span = Math.floor(most * share / step) * step
    const along = 0.2 + rng.next() * 0.15
    const below = toGrid(span * (rng.next() < 0.5 ? along : 1 - along), step)
    const low = Math.min(Math.max(min, toGrid(answer - below, step)), max - span)
    const bounds = { ...question.range, step, min: low, max: low + span }

    return placedOn({ ...question, range: bounds }, rng)
  }

  const fits = (settled) => {
    const span = settled.range.max - settled.range.min

    return isOnStep(answer, shownStepOf(settled.range)) && span >= SPAN_AT_LEAST * Math.abs(answer)
  }

  return SPAN_SHARES.map(settledAt).find(fits) ?? placed
}

/**
 * A guess's slider as the screen shows it: at most about SPAN_TIMES the answer wide, inside the
 * maker's own bounds (only values that make sense), never centred on the answer, starting on
 * its middle stop, never on the answer or close to it. `within`, the close band, is at most
 * CLOSE_SHARE of the answer and CLOSE_STOPS stops. min, max and start sit on the step grid, so
 * the answer can always be picked. The answer is a stop on the step the screen shows, where a round
 * step can have it: the range then gets that step and is narrowed to fit it.
 */
export const placedGuess = (question, rng) => {
  const placed = placedOn(question, rng)
  if (isOnStep(question.answer, shownStepOf(placed.range))) return placed

  return onAnswerStep(question, placed, rng)
}

// A thumb's value off the answer by less than this share of a stop is on the answer's stop.
const SAME_STOP_SHARE = 0.01

/**
 * How a slider answer reads: 'right' on the answer's own stop, the number its why prints,
 * 'close' inside `within` (an estimate, so it counts, but say "Close enough"), else 'wrong'.
 */
export const guessResultOf = (question, value) => {
  if (!Number.isFinite(value)) return 'wrong'

  const off = Math.abs(value - question.answer)
  const isOnAnswer = off <= SAME_STOP_SHARE * shownStepOf(question.range)
  if (isOnAnswer) return 'right'

  return off <= question.within
    ? 'close'
    : 'wrong'
}

// Options whose shown texts would read the same make a question with two right answers.
export const hasDistinctTexts = (options) => {
  return new Set(options.map((option) => option.text)).size === options.length
}

// Number options closer than this share of the bigger one are too close to tell apart.
const CHOICE_GAP = 0.03

const isFarFrom = (option) => (other) => {
  const bigger = Math.max(Math.abs(option.value), Math.abs(other.value))

  return option === other || Math.abs(option.value - other.value) > CHOICE_GAP * bigger
}

const areApart = (options) => options.every((option) => options.every(isFarFrom(option)))

/**
 * A choice between numbers: the right one and wrong ones, each with its `value`, shown with
 * `format`. Null when two of them would read the same or sit within 3% of each other.
 */
export const numberChoice = ({ right, wrong, format }) => {
  const options = [
    { key: 'right', value: right, text: format(right) },
    ...wrong.map((value, index) => ({ key: `wrong${ index + 1 }`, value, text: format(value) }))
  ]

  return hasDistinctTexts(options) && areApart(options) ? options : null
}

// A choice of numbers has this many wrong options.
const SUM_MISTAKES = 2

const isUsableMistake = (value) => Number.isFinite(value)

// The first mistakes, in order, that read apart from the right number and from each other, and
// sit at least `apart` from them and from the `near` numbers (1.5 points for a percent, so a
// rounding slip, or the same sum done on unrounded numbers, never lands on a wrong one).
const apartMistakesOf = ({ right, mistakes, format, apart, near }) => {
  return mistakes.filter(isUsableMistake).reduce((kept, mistake) => {
    if (kept.length >= SUM_MISTAKES) return kept

    const isNear = (other) => Math.abs(mistake - other) < apart
    const fits = numberChoice({ right, wrong: [...kept, mistake], format }) !== null &&
      ![right, ...near, ...kept].some(isNear)

    return fits ? [...kept, mistake] : kept
  }, [])
}

/**
 * The options of a sum asked as a choice: the right number and the first two `mistakes` that
 * read apart (apartMistakesOf). Null when fewer than two fit.
 */
export const sumOptionsOf = ({ right, mistakes, format, apart = 0, near = [] }) => {
  const wrong = apartMistakesOf({ right, mistakes, format, apart, near })
  if (wrong.length < SUM_MISTAKES) return null

  return numberChoice({ right, wrong, format })
}

/**
 * A sum the player can work out, asked as a choice: the right number, as the why prints it, and
 * wrong ones from common mistakes (the rest instead of the part, the whole, a slipped decimal).
 * `mistakes` are tried in order and the first two that read apart are kept, `apart` from the
 * right one and each other. Null when fewer than two fit. `worked: true` marks it: it takes
 * the place a slider had in a round's mix of kinds (questionKindOf).
 */
export const sumChoiceQuestion = (settings, rng) => {
  const { right, mistakes, format, apart = 0, near = [], ...question } = settings
  const options = sumOptionsOf({ right, mistakes, format, apart, near })
  if (!options) return null

  return { ...choiceQuestion({ ...question, options, answer: 'right' }, rng), worked: true }
}

// The question `build` makes from the own pool, else from the examples: never from both.
export const fromOneSide = (pools, build) => pools.reduce((made, pool) => made ?? build(pool), null)

// The first own pet (else example) the test lets through, after the seeded shuffle.
export const onePet = (pets, isUsable, rng) => poolOf(pets, isUsable, rng)[0] ?? null

// A face the player can read: an asleep pet shows a sleeping face, a sick one a thermometer. A
// pet swinging hard in the last hour is not read as calm off its 24 hour face.
const COVERING_CONDITIONS = ['asleep', 'nervous']

const showsItsFace = (pet) => {
  const isCovering = (condition) => COVERING_CONDITIONS.includes(condition)
  const covered = (pet.conditions ?? []).some(isCovering)

  return !covered && pet.appetite?.level !== 'sick'
}

// The looks rank in the same order as the numbers, every pair strictly: what is drawn is what
// is graded.
const isLookOrdered = ({ chosen, metric, sign, lookOf }) => {
  const ranked = [...chosen].sort((a, b) => sign * (numberOf(b, metric) - numberOf(a, metric)))

  return ranked.every((pet, index) => {
    const next = ranked[index + 1]

    return !next || sign * (lookOf(pet) - lookOf(next)) > 0
  })
}

/**
 * Pets for a pick the drawn looks can answer: the right one is clearly best on the number, and
 * the looks of all of them rank strictly in the order of the number. `lookOf` ranks what is
 * drawn, higher reading as more. Null-faced pets (asleep, sick) never take part.
 */
const readablePets = ({ pool, metric, best, lookOf, count }) => {
  const sign = best === 'most' ? 1 : -1
  const faced = pool.filter(showsItsFace)

  const beats = (pet) => (other) => {
    const isBetter = sign * (numberOf(pet, metric) - numberOf(other, metric)) > 0
    const looksBetter = sign * (lookOf(pet) - lookOf(other)) > 0

    return isBetter && looksBetter
  }

  for (const top of faced) {
    const chosen = apartPets([top, ...faced.filter(beats(top))], metric, count)
    const ordered = isLookOrdered({ chosen, metric, sign, lookOf })

    if (chosen.length >= 2 && ordered) return chosen
  }

  return []
}

/**
 * A comparison's why lists every option's number, then, when the words have a `verdict`, one
 * short line that names the right one and the rule: "OAK: the biggest trades, since ...".
 */
export const withVerdict = (words, why, pet) => {
  return words.verdict ? `${ why } ${ words.verdict({ name: nameOf(pet) }) }` : why
}

/**
 * A pick question on one number: the pets are clearly apart on it, and the right one has the
 * most (or least) of it. The player reasons from each option's `noteOf` line, or from the
 * pets' looks when `lookOf` is given (then the looks must point to the answer). `promptOf`
 * words the prompt for the pets chosen, when the plain `words.prompt` would not fit them all.
 */
export const pickMaker = (settings) => {
  const { metric, best, words, lineOf, noteOf = null, lookOf = null, isUsable = isLive } = settings
  const { promptOf = () => words.prompt } = settings

  return (pets, day, { rng }) => {
    const pools = poolsOf(pets, both(isUsable, hasNumber(metric)), rng)
    const count = rng.next() < 0.5 ? 2 : 3

    const chosenIn = (pool) => {
      const chosen = lookOf
        ? readablePets({ pool, metric, best, lookOf, count })
        : apartPets(pool, metric, count)

      return chosen.length >= 2 ? chosen : null
    }

    const chosen = fromOneSide(pools, chosenIn)
    if (!chosen) return null

    const order = best === 'most' ? -1 : 1
    const ranked = [...chosen].sort((a, b) => order * (numberOf(a, metric) - numberOf(b, metric)))
    const options = rng.shuffle(chosen)

    return pickQuestion({
      prompt: promptOf(chosen),
      pets: options,
      answer: ranked[0],
      why: withVerdict(words, words.why({ lines: options.map(lineOf) }), ranked[0]),
      fact: { rule: best, metric },
      noteOf
    })
  }
}

// An order answer is the pets' mints, first to last, as one text: a response is right when it
// is the same text.
const ORDER_JOIN = '>'

export const ORDER_COUNT = 3

export const orderOf = (mints) => mints.join(ORDER_JOIN)

export const mintsInOrder = (order) => (order ? order.split(ORDER_JOIN) : [])

/**
 * An order question: put the pets in order, most first. Each option is a pet with a `note` to
 * reason from, or null when the pets' own looks carry the order.
 */
export const orderQuestion = ({ prompt, pets, ranked, why, fact, noteOf = null }) => ({
  type: 'order',
  prompt,
  options: pets.map((pet) => ({ ...optionOf(pet), note: noteOf ? noteOf(pet) : null })),
  answer: orderOf(ranked.map((pet) => pet.address)),
  why,
  fact
})

// Never laid out in the right order already: then tapping left to right would answer it.
const mixedUp = (ranked, rng) => {
  const mixed = rng.shuffle(ranked)
  const isInOrder = mixed.every((pet, index) => pet === ranked[index])

  return isInOrder ? [...mixed].reverse() : mixed
}

// Every group of `size` pets from the pool, in the pool's order.
const groupsOf = (pool, size) => {
  if (size === 0) return [[]]

  return pool.flatMap((pet, index) => {
    return groupsOf(pool.slice(index + 1), size - 1).map((rest) => [pet, ...rest])
  })
}

/**
 * An order question on one number: three pets clearly apart on it, to put most first. The
 * player reasons from each option's `noteOf` line, or from the pets' looks when `lookOf` is
 * given (then the looks rank strictly in the order of the number). Every group of three in a
 * pool is tried, so the player's own pets are asked about whenever three of them can be.
 */
export const orderMaker = (settings) => {
  const { metric, words, lineOf, noteOf = null, lookOf = null, isUsable = isLive } = settings

  const isReadable = (group) => {
    const isApart = apartPets(group, metric, ORDER_COUNT).length === ORDER_COUNT
    const isShown = !lookOf || isLookOrdered({ chosen: group, metric, sign: 1, lookOf })

    return isApart && isShown
  }

  return (pets, day, { rng }) => {
    const pools = poolsOf(pets, both(isUsable, hasNumber(metric)), rng)

    const chosenIn = (pool) => {
      const shown = lookOf ? pool.filter(showsItsFace) : pool

      return groupsOf(shown, ORDER_COUNT).find(isReadable) ?? null
    }

    const chosen = fromOneSide(pools, chosenIn)
    if (!chosen) return null

    const ranked = [...chosen].sort((a, b) => numberOf(b, metric) - numberOf(a, metric))

    return orderQuestion({
      prompt: words.prompt,
      pets: mixedUp(ranked, rng),
      ranked,
      why: words.why({ lines: ranked.map(lineOf) }),
      fact: { rule: 'order', metric },
      noteOf
    })
  }
}

/**
 * A pick question where exactly one pet has a yes on a yes or no number (a mint key, a ghost).
 */
export const onlyMaker = ({ metric, words, lineOf, noteOf = null, isUsable = isAlive }) => {
  return (pets, day, { rng }) => {
    const known = both(isUsable, hasNumber(metric))

    const sideOf = (pool) => {
      const yes = pool.find((pet) => numberOf(pet, metric) === true)
      const noes = pool.filter((pet) => numberOf(pet, metric) === false)

      return yes && noes.length > 0 ? { yes, noes } : null
    }

    const side = fromOneSide(poolsOf(pets, known, rng), sideOf)
    if (!side) return null

    const { yes, noes } = side
    const options = rng.shuffle([yes, ...noes.slice(0, rng.next() < 0.5 ? 1 : 2)])

    return pickQuestion({
      prompt: words.prompt,
      pets: options,
      answer: yes,
      why: withVerdict(words, words.why({ lines: options.map(lineOf) }), yes),
      fact: { rule: 'only', metric },
      noteOf
    })
  }
}

// True or false: a pet's number is over (or under) a line. Not made when it sits too close to
// the line: `near` is how close counts, as a share of the line (or of 1 when the line is 0).
// `numbersOf` gives the prompt the numbers to reason from.
export const lineMaker = (settings) => {
  const { metric, than, op = 'above', words, why, isUsable = isLive, near = 0.1 } = settings
  const { numbersOf = () => ({}) } = settings

  return (pets, day, { rng }) => {
    const isClear = (pet) => {
      const value = numberOf(pet, metric)

      return Math.abs(value - than) > near * Math.max(Math.abs(than), 1)
    }

    const pet = onePet(pets, both(isUsable, hasNumber(metric), isClear), rng)
    if (!pet) return null

    const value = numberOf(pet, metric)

    return truthQuestion({
      prompt: words.prompt({ name: nameOf(pet), ...numbersOf(pet, value) }),
      answer: op === 'above' ? value > than : value < than,
      why: why(pet, value),
      fact: { rule: op, metric, mint: pet.address, than },
      pet
    })
  }
}

// The digits a printed amount shows, leading zeros left out: "$419.9K" shows 4, "$42K" 2.
const shownDigitsOf = (text) => text.replace(/\D/g, '').replace(/^0+/, '').length

const COMPACT_UNITS = [
  { suffix: 'T', size: 1e12 },
  { suffix: 'B', size: 1e9 },
  { suffix: 'M', size: 1e6 },
  { suffix: 'K', size: 1e3 }
]

// Dollars from $1,000 up to `digits` significant digits, with a K, M, B or T: "$4.199M".
const compactToDigits = (value, digits) => {
  const rounded = roundSignificant(value, digits)
  const unit = COMPACT_UNITS.find((one) => rounded >= one.size) ?? COMPACT_UNITS.at(-1)

  return `$${ Number((rounded / unit.size).toPrecision(digits)) }${ unit.suffix }`
}

/**
 * Dollar options of one choice, the wrong ones printed to as many digits as the right one, so
 * the right one is not the longest: "$419.9K" next to "$4.199M" and "$41.99K", not "$4.2M" and
 * "$42K". The right one prints as formatUsd prints it, since a sum's why shows it so.
 */
export const sameDigitsUsd = (right) => {
  const digits = shownDigitsOf(formatUsd(right))

  return (value) => {
    const isCompact = value >= 999.5 && value !== right

    return isCompact ? compactToDigits(value, digits) : formatUsd(value)
  }
}

// A rough-size question: the real number, ten times it and a tenth of it. `numbersOf` gives
// the prompt the numbers to work it out from, and `numberFor` works the answer out from those
// numbers as printed, so the sum comes out on screen.
export const sizeMaker = (settings) => {
  const { metric, format, words, why, numbersOf, isUsable = isLive } = settings
  const { numberFor = (pet) => numberOf(pet, metric) } = settings

  return (pets, day, { rng }) => {
    const pet = onePet(pets, both(isUsable, hasNumber(metric)), rng)
    if (!pet) return null

    const value = numberFor(pet)
    const optionFormat = format === formatUsd ? sameDigitsUsd(value) : format
    const wrong = [value * 10, value / 10]
    const options = numberChoice({ right: value, wrong, format: optionFormat })
    if (!options || value <= 0) return null

    const numbers = { name: nameOf(pet), ...numbersOf(pet) }

    return choiceQuestion({
      prompt: words.prompt(numbers),
      voice: words.voice ? words.voice(numbers) : null,
      options,
      answer: 'right',
      why: why(pet, format(value)),
      fact: { rule: 'value', metric, mint: pet.address },
      pet
    }, rng)
  }
}

/**
 * A sum at one pet's number, worked out from what `clueOf(pet)` shows: one line with the
 * inputs, never the answer itself. `numberFor` works the number out from the clue's numbers as
 * printed, so the sum comes out on screen, and `format` prints it as the why does.
 * `mistakesOf(pet, value)` gives the wrong options (sumChoiceQuestion).
 */
export const clueSumMaker = (settings) => {
  const { metric, words, why, clueOf, isUsable = isLive, range, format, mistakesOf } = settings
  const { numberFor = (pet) => numberOf(pet, metric), apart = 0 } = settings

  return (pets, day, { rng }) => {
    const fits = (pet) => {
      const value = numberFor(pet)

      return value >= range.min && value <= range.max && clueOf(pet) !== null
    }

    const pet = onePet(pets, both(isUsable, hasNumber(metric), fits), rng)
    if (!pet) return null

    const value = numberFor(pet)

    return sumChoiceQuestion({
      prompt: words.prompt({ name: nameOf(pet) }),
      clue: clueOf(pet),
      right: value,
      mistakes: mistakesOf(pet, value),
      format,
      apart,
      why: why(pet, value),
      fact: { rule: 'value', metric, mint: pet.address },
      pet
    }, rng)
  }
}

// What `usd` dollars buy at each price, and the average price paid: dollars over coins.
export const buysOf = (buys) => {
  const coins = buys.reduce((total, buy) => total + buy.usd / buy.price, 0)
  const usd = buys.reduce((total, buy) => total + buy.usd, 0)

  return { coins, usd, average: usd / coins }
}

// The plain middle of the prices, which is not what you paid on average.
export const middleOf = (prices) => {
  return prices.reduce((total, price) => total + price, 0) / prices.length
}
