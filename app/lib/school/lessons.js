import { DAY, roundSignificant } from '@/app/lib/format'
import { bagSaleOf, isCantSell } from '@/app/lib/habitat/copycats'
import { MAX_GHOSTS_SENT } from '@/app/lib/habitat/summary'
import { CHECKUP_HEALTH_BELOW } from '@/app/lib/pet/care'
import { ENERGY_ESTIMATE } from '@/app/lib/pet/engine/energy'
import { scaleFactorOf } from '@/app/lib/pet/engine/signals'
import { SIZE_BANDS, isScaledSize, sizeOf } from '@/app/lib/pet/engine/size'
import { APPETITE_LIMITS, HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'
import {
  FORMAT,
  asShown,
  both,
  buysOf,
  shownNumberOf,
  chartQuestion,
  choiceQuestion,
  guessQuestion,
  isLive,
  lineMaker,
  middleOf,
  numberChoice,
  fromOneSide,
  guessResultOf,
  onePet,
  onlyMaker,
  optionOf,
  orderMaker,
  clueSumMaker,
  pickMaker,
  pickQuestion,
  placedGuess,
  sizeMaker,
  sumChoiceQuestion,
  sumOptionsOf,
  textOf,
  truthQuestion,
  withVerdict
} from '@/app/lib/school/makers'
import {
  EXAMPLE_PETS,
  apartPets,
  formatAmount,
  hasNumber,
  isAlive,
  isApart,
  isGhost,
  nameOf,
  numberOf,
  poolOf,
  poolsOf,
  rngOf
} from '@/app/lib/school/numbers'
import {
  bestDayOf,
  dateOf,
  dayAfterOf,
  finishedDaysOf,
  pastDaysOf,
  worstDayOf
} from '@/app/lib/school/pastDays'
import { fetchShareOf } from '@/app/lib/school/slippage'
import {
  ACCOUNT_DEPOSIT_SOL,
  AVERAGE,
  CHASING,
  COMEBACKS,
  DIPS,
  ENERGY,
  FACE_WORDS,
  FEES,
  GHOSTS,
  HOLDERS,
  KEYS,
  MOOD,
  NEW_COINS,
  PLANS,
  POOLS,
  SIZE,
  SLIPPAGE,
  STABLECOINS,
  SWINGS,
  TIME,
  TOGETHER,
  TOO_BIG,
  REPEAT_LINE,
  RETRY_SAME_LINE,
  TRIMS,
  changeLine,
  faceChangeLine
} from '@/app/lib/school/words'

// The lessons of the path. Each has a teacher (the pet whose numbers show the idea
// best), an idea card, and at least six question makers, so four questions can be drawn with
// different types. All the words are in school/words.js.

export const QUESTIONS_PER_LESSON = 4

const { usd, change, percent, price, count, coins, sumCoins } = FORMAT

// Reuse the seven decimal formats across lesson questions and retries.
const decimalFormats = Array.from({ length: 7 }, (_, digits) => new Intl.NumberFormat('en-US', {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits
}))

// Dollars in a chain of sums keep their cents from $1,000 up too, so each step starts from the
// number printed before it: "$1,038.75 halves to $519.38", never "$1,039 halves to $519.50".
const cents = (value) => {
  if (!Number.isFinite(value) || Math.abs(value) < 999.995) return FORMAT.cents(value)

  const amount = Math.round(Math.abs(value) * 100 + 1e-6) / 100
  const text = decimalFormats[2].format(amount)

  return `${ value < 0 ? '-' : '' }$${ text }`
}

// A real dollar amount said before a sum: to the cent under $10, else to 2 significant digits,
// so the sum comes out on round numbers a slider can stop on: 76% of $19,000 is $14,440, never
// 76% of $18,972.00 is about $14,418.72. The words then say "about" (`about` in the numbers).
const ROUND_DOLLARS_FROM = 10

const isWholeDollars = (value) => Math.abs(value - Math.round(value)) < 0.005

const wholeDollars = (value) => {
  const text = Math.round(Math.abs(value)).toLocaleString('en-US')

  return `${ value < 0 ? '-' : '' }$${ text }`
}

// The dollars of one sum print alike: whole when every one is whole, else all to the cent.
const dollarsFor = (values) => (values.every(isWholeDollars) ? wholeDollars : cents)

// Dollars, percents, prices and coins as the screen shows them, for sums a player can redo by
// hand.
const shownCents = asShown(cents)
const shownChange = asShown(change)
const shownUsd = asShown(usd)
const shownPrice = asShown(price)
const shownCoins = asShown(coins)
const shownPercent = asShown(percent)
const shownSumCoins = asShown(sumCoins)

const sumDollarsOf = (value) => {
  return Math.abs(value) < ROUND_DOLLARS_FROM ? shownCents(value) : roundSignificant(value, 2)
}

// A dollar result worked out from `from`: to the dollar when `from` was rounded to whole dollars
// ("It was $420 yesterday and is $580 now"), else to the cent.
const resultDollarsOf = (value, from) => {
  const isWhole = Math.abs(from) >= ROUND_DOLLARS_FROM && isWholeDollars(from)

  return isWhole ? Math.round(value) : shownCents(value)
}

const isRoundedFrom = (real, said) => Math.abs(real - said) >= 0.005

// An "about" result from $10 up, to 3 significant digits: "about $13,900".
const aboutDollarsOf = (value) => {
  return Math.abs(value) < ROUND_DOLLARS_FROM ? shownCents(value) : roundSignificant(value, 3)
}

// Float noise off a number worked out from round ones: 0.61 * 10 is 6.1, not 6.1000000000000005.
const clean = (value) => roundSignificant(value, 10)

// In a lesson sum a coin's price is said to 2 significant digits, "about" once: "BEAM is about
// $0.61". Its real price, with all its digits, stays on the pet's sheet.
const easyPrice = (value) => roundSignificant(value, 2)

// A round count of coins worth $2 to $20 at `each`, so a buy comes out whole: 10 coins at $0.61
// is $6.10, and $6.10 at twice the price buys 5.
const roundCountAt = (each) => 10 ** Math.ceil(Math.log10(2 / each) - 1e-9)

const decimalsIn = (value) => {
  const [, decimals = ''] = clean(value).toFixed(10).replace(/0+$/, '').split('.')

  return decimals.length
}

// Numbers that add up print with the same decimals, so the sum reads the way a person adds
// them: "10.0 and 2.5, so 12.5", never "172 and 86.21, so 258.21".
const sameDecimals = (values) => {
  const digits = Math.min(6, Math.max(...values.map(decimalsIn)))

  return decimalFormats[digits].format
}

// Buys of the same dollars at easy prices, the first the coin's price now to 2 digits and the
// others simple steps from it (x0.8, x0.5, x2), so every buy gets a whole or short number of
// coins: the coins, the dollars and the average all come out on the numbers printed.
const shownBuysOf = (steps, today) => {
  const each = easyPrice(today)
  const dollars = clean(each * roundCountAt(each))
  const buys = steps.map((factor) => ({ usd: dollars, price: clean(each * factor) }))
  const { coins: exact } = buysOf(buys)
  const got = clean(exact)
  const spent = clean(dollars * steps.length)

  return {
    buys,
    got,
    dollars,
    spent,
    average: spent / got,
    middle: middleOf(buys.map((buy) => buy.price))
  }
}

const lineOfChange = (pet) => {
  return changeLine({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) })
}

const faceWordOf = (pet) => FACE_WORDS[pet.mood].toLowerCase()

// A pick graded on faces names the face and the number: "FALL is bawling: -55%".
const lineOfFace = (pet) => {
  const numbers = { name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }

  return faceChangeLine({ ...numbers, face: faceWordOf(pet) })
}

// An egg has no face, bowl or sleep to show yet, so it never teaches. A ghost only teaches
// the Ghosts lesson.
const isHatched = (pet) => pet.stage !== 'egg'

// A pet whose drawn look can answer a question: alive, hatched and not pegged to $1.
const isDrawnLive = both(isLive, isHatched)

// What a drawn pet shows, ranked so higher reads as more. The face follows the 24 hour move.
const MOODS_IN_ORDER = ['devastated', 'sad', 'worried', 'calm', 'happy', 'ecstatic']

const faceRank = (pet) => MOODS_IN_ORDER.indexOf(pet.mood)

// How far a face is from calm, as a player reads it: bawling and dancing are the wildest.
const SWING_RANKS = { calm: 0, happy: 1, worried: 1, sad: 2, ecstatic: 2, devastated: 3 }

const swingRank = (pet) => SWING_RANKS[pet.mood] ?? 0

const canSell = (pet) => !isCantSell(pet)

// The own pet with the most (or least) of a number, else the example pet with it. Never a coin
// that likely can't be sold: its price says little. Every teacher rule takes the example pets
// it may fall back on, so newsTeacherOf can ask whether a rule takes one pet with none.
const teacherBy = (metric, best, isUsable = isLive) => (pets, examples = EXAMPLE_PETS) => {
  const usable = both(isUsable, isHatched, canSell, hasNumber(metric))
  const order = best === 'most' ? -1 : 1
  const byNumber = (a, b) => order * (numberOf(a, metric) - numberOf(b, metric))
  const own = pets.filter(usable).sort(byNumber)

  return own[0] ?? examples.filter(usable).sort(byNumber)[0] ?? null
}

// A question about an idea, the same for every wallet: no pet, no numbers.
const conceptMaker = ({ words, answer }) => (pets, day, { rng }) => {
  const { options } = words

  return choiceQuestion({
    prompt: words.prompt,
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer,
    why: words.why(),
    fact: { rule: 'constant' }
  }, rng)
}

// Unit 1: Read your pet

// Yesterday's price and today's, as shown, for working out the 24 hour move.
const movePrices = (pet) => {
  const now = numberOf(pet, 'price')
  const before = now / (1 + numberOf(pet, 'change24h') / 100)

  return { before: price(before), now: price(now) }
}

// The day's move as a player works it out from the two prices shown.
const moveFromPrices = (pet) => {
  const { before, now } = movePrices(pet)

  return (shownNumberOf(now) / shownNumberOf(before) - 1) * 100
}

// The usual slips on a move worked out from two prices: over the new price instead of the old
// one, the sign the wrong way round, a decimal off.
const moveMistakesOf = (pet, value) => {
  const { before, now } = movePrices(pet)
  const overNew = (1 - shownNumberOf(before) / shownNumberOf(now)) * 100

  return [overNew, -value, value / 10, value * 10]
}

// The usual slips on a share of a whole: the rest instead of the part, a decimal off either way.
// A share under 10% prints a decimal, so a tenth of it, with one too, comes first: the right
// option is then not the only long one.
const isShare = (value) => value <= 100

const isPositive = (value) => value > 0

const shareMistakesOf = (share) => {
  const slips = share < 10
    ? [share / 10, 100 - share, share * 10]
    : [100 - share, share * 10, share / 10]

  return slips.filter(isShare)
}

// Percent options of a sum sit at least this many points apart, so a rounding slip never
// lands on a wrong one.
const PERCENT_APART = 1.5

// A coin moved when its day was 1% or more, and its two prices print differently. A question
// about the day's move only uses a coin that moved: "From $0.00000000066 to $0.00000000066 is
// 0%" teaches nothing.
const MOVED_FROM = 1

const hasMoved = (pet) => {
  const day = numberOf(pet, 'change24h')
  if (day === null || Math.abs(day) < MOVED_FROM) return false
  if (numberOf(pet, 'price') === null) return true

  const { before, now } = movePrices(pet)

  return before !== now
}

const hasMove = both(hasNumber('change24h'), hasMoved)

// How the face and the appetite read a coin's day move (pet/engine/size.js): a coin worth $1B or
// more moves less, so its move is divided by its size's moveFactor. The sum is done on the move
// as shown, so a player can redo it: -6.2% ÷ 0.6 = -10%.
const SCALED_FROM = Math.min(...SIZE_BANDS.filter((band) => band.moveFactor < 1).map((band) => {
  return band.from
}))

const sizeReadOf = (pet) => {
  const band = sizeOf(numberOf(pet, 'marketCap'))
  const factor = band?.moveFactor ?? 1
  const counts = shownChange(numberOf(pet, 'change24h')) / factor

  return { isBig: factor < 1, size: band?.words, factor, counts }
}

const sizeNumbersOf = (pet) => {
  const { isBig, size, factor, counts } = sizeReadOf(pet)

  return { isBig, size, factor: String(factor), counts: change(counts), from: usd(SCALED_FROM) }
}

const faceMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, isHatched, hasMove, showsItsFace)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const index = MOODS_IN_ORDER.indexOf(pet.mood)
  const isFar = (mood) => Math.abs(MOODS_IN_ORDER.indexOf(mood) - index) >= 2
  const others = rng.shuffle(MOODS_IN_ORDER.filter(isFar)).slice(0, 2)
  const options = [pet.mood, ...others].map((mood) => ({ key: mood, text: FACE_WORDS[mood] }))
  const numbers = {
    name: nameOf(pet),
    change: change(numberOf(pet, 'change24h')),
    face: FACE_WORDS[pet.mood].toLowerCase(),
    cap: usd(numberOf(pet, 'marketCap')),
    ...sizeNumbersOf(pet)
  }

  return choiceQuestion({
    prompt: MOOD.face.prompt(numbers),
    options,
    answer: pet.mood,
    why: numbers.isBig ? MOOD.face.whyBig(numbers) : MOOD.face.why(numbers),
    fact: { rule: 'face', mint: pet.address },
    pet
  }, rng)
}

const isBillion = (pet) => isScaledSize(numberOf(pet, 'marketCap'))

// A face that says up or down by itself: smiling or dancing when up, worried or worse when
// down. A calm face could be either.
const UP_FACES = ['happy', 'ecstatic']
const DOWN_FACES = ['worried', 'sad', 'devastated']

const isFaceOfTheSign = (pet) => {
  const faces = numberOf(pet, 'change24h') > 0 ? UP_FACES : DOWN_FACES

  return faces.includes(pet.mood)
}

// The face words as said in a sentence: "I'm smiling today."
const FACE_SAID = {
  ecstatic: 'dancing',
  happy: 'smiling',
  worried: 'worried',
  sad: 'crying',
  devastated: 'bawling'
}

// A plain face: not covered by sleep or sickness, and not swinging hard in the last hour.
const isCovering = (condition) => condition === 'asleep' || condition === 'nervous'

const showsItsFace = (pet) => {
  return !(pet.conditions ?? []).some(isCovering) && pet.appetite?.level !== 'sick'
}

// The pet and one other pet, read off their two faces: which had the better day? It takes a
// look at both, so it is only ever the very first question of a new player (OPENER), never in a
// lesson or a quiz. The faces must say it: two different faces in the same order as the moves.
const betterDayMaker = (pet, others, day, { rng }) => {
  const isSellable = (row) => !isCantSell(row)
  const isReadable = both(isDrawnLive, hasMove, showsItsFace, isSellable)
  if (!isReadable(pet)) return null

  const isOrdered = (other) => {
    const byFace = Math.sign(faceRank(pet) - faceRank(other))
    const byMove = Math.sign(numberOf(pet, 'change24h') - numberOf(other, 'change24h'))

    return byFace !== 0 && byFace === byMove
  }

  const isOther = (other) => other.address !== pet.address
  const other = rng.pick(others.filter(both(isOther, isReadable, isOrdered)))
  if (!other) return null

  const better = numberOf(pet, 'change24h') > numberOf(other, 'change24h') ? pet : other
  const numbers = { name: nameOf(pet), other: nameOf(other) }
  const options = rng.shuffle([pet, other])

  return {
    ...pickQuestion({
      prompt: MOOD.betterDay.prompt(numbers),
      pets: options,
      answer: better,
      why: MOOD.betterDay.why({ lines: options.map(lineOfFace) }),
      fact: { rule: 'most', metric: 'change24h', mint: pet.address }
    }),
    voice: MOOD.betterDay.voice(numbers),
    pet: optionOf(pet)
  }
}

// The move the big coin question compares on both coins: "how much does a 5% move count".
const BIG_COIN_MOVE = 5

const bigCoinMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, isBillion), rng)
  if (!pet) return null

  const { size, factor, from } = sizeNumbersOf(pet)
  const numbers = {
    name: nameOf(pet),
    cap: usd(numberOf(pet, 'marketCap')),
    size,
    factor,
    from,
    counts: percent(BIG_COIN_MOVE / sizeReadOf(pet).factor)
  }

  const { options } = MOOD.bigCoin

  return choiceQuestion({
    prompt: MOOD.bigCoin.prompt(numbers),
    voice: MOOD.bigCoin.voice(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'more',
    why: MOOD.bigCoin.why(numbers),
    fact: { rule: 'bigScale', mint: pet.address },
    pet
  }, rng)
}

// Past days: when none of the player's own coins fits a question today, one of their own past
// days does before a made-up example pet. A day is the coin's biggest one-day fall (or rise) in
// its last 30 daily prices (school/pastDays.js), said with its date: "On Dec 4 BONK fell 17%".
// Its facts carry `past: true` and the day.

// A question shows an example pet: as the one it is about, or as an option of a pick.
const showsExample = (question) => {
  const shown = [question.pet, ...(question.options ?? [])]

  return shown.some((row) => row?.example === true)
}

// Today's question about the player's own coins, else one about their own past day, and the
// question about an example pet only when no past day fits either.
const orPastDay = (maker, pastMaker) => (pets, day, tools) => {
  const made = maker(pets, day, tools)
  if (made && !showsExample(made)) return made

  return pastMaker(pets, day, tools) ?? made
}

// Clear enough to ask about, like a day's move (isClearFall, hasRisenClearly).
const isClearPastFall = (past) => past !== null && past.change <= -3 && past.change >= -75

const isClearPastRise = (past) => past !== null && past.change >= 5 && past.change <= 300

const hasClearWorstDay = (pet) => isClearPastFall(worstDayOf(pet))

const hasClearBestDay = (pet) => isClearPastRise(bestDayOf(pet))

// The player's own coins that fit, shuffled: never an example, which has no past days.
const ownPetsOf = (pets, isUsable, rng) => poolsOf(pets, both(isLive, isUsable), rng)[0]

// A coin's worst day as the words print it.
const worstNumbersOf = (pet) => {
  const worst = worstDayOf(pet)
  const drop = shownChange(worst.change)

  return {
    name: nameOf(pet),
    date: dateOf(worst),
    before: price(worst.from),
    now: price(worst.to),
    change: change(drop),
    fall: percent(-drop),
    left: percent(100 + drop),
    need: change(riseBackOf(drop))
  }
}

// Up to `count` coins whose worst days are clearly apart, the way a pick's numbers must be.
const apartByWorstDay = (pool, count) => pool.reduce((chosen, pet) => {
  if (chosen.length >= count) return chosen

  const fall = worstDayOf(pet).change
  const isApartFrom = (other) => isApart('change24h', fall, worstDayOf(other).change)

  return chosen.every(isApartFrom) ? [...chosen, pet] : chosen
}, [])

const byWorstDay = (a, b) => worstDayOf(a).change - worstDayOf(b).change

// A pick between the worst days of 2 or 3 own coins: the deepest fall is the answer. `words`
// give the prompt, each option's note and the why's lines; `metric` names the number the fact
// checks (worstDay, the fall as a move, or worstFall, its size).
const pastWorstPick = ({ words, rule, metric }) => (pets, day, { rng }) => {
  const count = rng.next() < 0.5 ? 2 : 3
  const chosen = apartByWorstDay(ownPetsOf(pets, hasClearWorstDay, rng), count)
  if (chosen.length < 2) return null

  const options = rng.shuffle(chosen)
  const lines = options.map((pet) => words.line(worstNumbersOf(pet)))

  return pickQuestion({
    prompt: words.prompt,
    pets: options,
    answer: chosen.toSorted(byWorstDay)[0],
    why: words.why({ lines }),
    fact: { rule, metric, past: true },
    noteOf: (pet) => words.note(worstNumbersOf(pet))
  })
}

// A coin's whole past day, by its UTC day 'YYYY-MM-DD'.
const pastDayOn = (pet, date) => pastDaysOf(pet).find((past) => past.day === date) ?? null

// A move worth asking about on a past day: it prints as 1% or more.
const PAST_MOVE_FROM = 1

const hasPastDays = (pet) => pastDaysOf(pet).length > 0

// A pick between 2 or 3 own coins on one past day: the one with the most of `sizeOf` its move
// that day (the move itself, or its size either way) is the answer. The day is the first, in a
// seeded order, on which 2 or more coins moved clearly apart. Each option's note gives its
// prices that day, so the move is worked out, not read.
const pastDayPick = ({ words, sizeOf, metric }) => (pets, day, { rng }) => {
  const own = ownPetsOf(pets, hasPastDays, rng)
  const count = rng.next() < 0.5 ? 2 : 3
  const dates = [...new Set(own.flatMap((pet) => pastDaysOf(pet).map((past) => past.day)))]

  const movesOn = (date) => {
    const isClear = (row) => row.past !== null && Math.abs(row.past.change) >= PAST_MOVE_FROM
    const rows = own.map((pet) => ({ pet, past: pastDayOn(pet, date) })).filter(isClear)

    return rows.reduce((chosen, row) => {
      if (chosen.length >= count) return chosen

      const size = sizeOf(row.past.change)
      const isApartFrom = (other) => isApart('change24h', size, sizeOf(other.past.change))

      return chosen.every(isApartFrom) ? [...chosen, row] : chosen
    }, [])
  }

  const date = rng.shuffle(dates).find((one) => movesOn(one).length >= 2)
  if (!date) return null

  const chosen = movesOn(date)
  const bySize = (a, b) => sizeOf(b.past.change) - sizeOf(a.past.change)
  const options = rng.shuffle(chosen)

  const numbersOf = ({ pet, past }) => ({
    name: nameOf(pet),
    before: price(past.from),
    now: price(past.to),
    change: change(past.change)
  })

  const noteOf = (pet) => words.note(numbersOf(chosen.find((row) => row.pet === pet)))

  return pickQuestion({
    prompt: words.prompt({ date: dateOf(chosen[0].past) }),
    pets: options.map((row) => row.pet),
    answer: chosen.toSorted(bySize)[0].pet,
    why: words.why({ lines: options.map((row) => words.line(numbersOf(row))) }),
    fact: { rule: 'pastDayMost', metric, day: date, past: true },
    noteOf
  })
}

// A chart question reads a coin's own last week: its daily prices as a line, a column a day,
// and the player taps the day the words ask for. Only when that day stands clear of every other
// day both in percent and in dollars, so the steepest step on the chart is also the biggest
// move in percent.
const CHART_DAYS = 7
const CHART_MOVE_FROM = 3
const CHART_MOVE_UP_TO = 75
const CHART_CLEAR_BY = 1.3

// What the eye needs: the answer's step takes at least this share of the chart's height (the
// week's lowest price to its highest), and is taller than any other step of its kind by at
// least that share. After a 70% fall a 5% rise is the week's best day, and a step of 3 pixels.
const CHART_STEP_SHARE = 0.2
const CHART_GAP_SHARE = 0.08

// What each kind of chart question measures a day by: its move in percent and in dollars.
const CHART_KINDS = {
  fall: { sizeOf: (past) => -past.change, stepOf: (past) => past.from - past.to },
  rise: { sizeOf: (past) => past.change, stepOf: (past) => past.to - past.from },
  swing: {
    sizeOf: (past) => Math.abs(past.change),
    stepOf: (past) => Math.abs(past.to - past.from)
  }
}

// The coin's last CHART_DAYS finished days, when they follow each other with no day missing.
// Never today: late in the UTC day it is a whole day by the clock's slack, but not over.
const chartWeekOf = (pet) => {
  const week = finishedDaysOf(pet).slice(-CHART_DAYS)
  const follows = (past, index) => index === 0 || dayAfterOf(pet, week[index - 1]) === past

  return week.length === CHART_DAYS && week.every(follows) ? week : null
}

// The chart's height in dollars: the week's lowest price to its highest.
const chartRangeOf = (week) => {
  const closes = [week[0].from, ...week.map((past) => past.to)]

  return Math.max(...closes) - Math.min(...closes)
}

// The week's days by a kind's measure, biggest first, when the first is clear of the rest: in
// percent, in dollars, and to the eye on the chart drawn.
const chartRankOf = (pet, kind) => {
  const week = chartWeekOf(pet)
  if (!week) return null

  const { sizeOf, stepOf } = CHART_KINDS[kind]
  const [top, ...rest] = week.toSorted((a, b) => sizeOf(b) - sizeOf(a))
  const range = chartRangeOf(week)
  const isSized = sizeOf(top) >= CHART_MOVE_FROM && sizeOf(top) <= CHART_MOVE_UP_TO
  const isSeen = stepOf(top) >= CHART_STEP_SHARE * range
  const isClearOf = (other) => {
    return sizeOf(top) >= CHART_CLEAR_BY * sizeOf(other) &&
      stepOf(top) >= CHART_CLEAR_BY * stepOf(other) &&
      stepOf(top) - stepOf(other) >= CHART_GAP_SHARE * range
  }

  return isSized && isSeen && rest.every(isClearOf) ? { week, top, rest } : null
}

const chartDayOf = (past) => ({
  key: past.day,
  label: dateOf(past),
  change: change(shownChange(past.change))
})

// "Tap the day it fell the most": the answer is the day, read off the line.
const chartMaker = ({ words, kind }) => (pets, day, { rng }) => {
  const [pet] = ownPetsOf(pets, (one) => chartRankOf(one, kind) !== null, rng)
  if (!pet) return null

  const { week, top, rest } = chartRankOf(pet, kind)
  const { sizeOf } = CHART_KINDS[kind]
  const next = rest.find((past) => sizeOf(past) >= 1) ?? null
  const numbers = {
    name: nameOf(pet),
    days: CHART_DAYS,
    date: dateOf(top),
    change: change(shownChange(top.change)),
    size: percent(Math.abs(shownChange(top.change))),
    next: next && { date: dateOf(next), change: change(shownChange(next.change)) }
  }

  return chartQuestion({
    prompt: words.prompt(numbers),
    voice: words.voice(numbers),
    pet,
    closes: [week[0].from, ...week.map((past) => past.to)],
    days: week.map(chartDayOf),
    answer: top.day,
    why: words.why(numbers),
    fact: { rule: 'chartDay', kind, mint: pet.address, day: top.day, past: true }
  })
}

// The first lesson a new player meets. Its card shows the teacher's day, and a coin that lost
// nearly everything overnight ("-100% in 24 hours") is a poor first example of an ordinary day,
// so such a pet teaches only when no other can.
const MOOD_TEACHER_MOVE_UP_TO = 60

const hasOrdinaryDay = (pet) => {
  return Math.abs(numberOf(pet, 'change24h') ?? 0) <= MOOD_TEACHER_MOVE_UP_TO
}

const moodTeacher = (pets, examples = EXAMPLE_PETS) => {
  const ordinary = teacherBy('move24h', 'most', both(isLive, hasOrdinaryDay))

  const plain = pets.filter((pet) => /^[a-z]+$/i.test(pet.symbol ?? ''))
  const awake = (pet) => !pet.conditions?.includes('asleep')

  return ordinary(plain.filter(awake), []) ?? ordinary(pets.filter(awake), []) ??
    ordinary(pets, []) ??
    teacherBy('move24h', 'most')(pets, examples)
}

const MOOD_LESSON = {
  key: 'mood',
  unit: 1,
  words: MOOD,
  card: ['change24h', 'move24h'],
  teacher: moodTeacher,
  idea: (pet) => MOOD.idea({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }),
  makers: {
    didBetter: orPastDay(pickMaker({
      metric: 'change24h',
      best: 'most',
      words: MOOD.didBetter,
      lineOf: lineOfFace,
      lookOf: faceRank,
      isUsable: both(isDrawnLive, hasMoved)
    }), pastDayPick({ words: MOOD.pastDidBetter, sizeOf: (move) => move, metric: 'dayMove' })),
    movedMore: pickMaker({
      metric: 'move24h',
      best: 'most',
      words: MOOD.movedMore,
      lineOf: lineOfFace,
      lookOf: swingRank,
      isUsable: both(isDrawnLive, hasMoved)
    }),
    isUp: lineMaker({
      metric: 'change24h',
      than: 0,
      near: 1,
      words: MOOD.isUp,
      isUsable: both(isDrawnLive, isFaceOfTheSign, hasMoved),
      why: (pet, value) => MOOD.isUp.why({ name: nameOf(pet), change: change(value) })
    }),
    face: faceMaker,
    guessMove: clueSumMaker({
      metric: 'change24h',
      range: { min: -50, max: 100 },
      isUsable: both(isLive, hasNumber('price'), hasMoved),
      words: MOOD.guessMove,
      clueOf: (pet) => MOOD.guessMove.clue(movePrices(pet)),
      numberFor: moveFromPrices,
      format: change,
      apart: PERCENT_APART,
      mistakesOf: moveMistakesOf,
      why: (pet, value) => {
        return MOOD.guessMove.why({ name: nameOf(pet), ...movePrices(pet), change: change(value) })
      }
    }),
    bigCoin: bigCoinMaker,
    chartBest: chartMaker({ words: MOOD.chartBest, kind: 'rise' }),
    faceOrder: orderMaker({
      metric: 'change24h',
      words: MOOD.faceOrder,
      lineOf: lineOfFace,
      lookOf: faceRank,
      isUsable: both(isDrawnLive, hasMoved)
    })
  }
}

const usualDayText = (pet) => (pet.energyText ?? '').startsWith('Trading')

const isClearEnergy = (pet) => numberOf(pet, 'energy') >= 60 || numberOf(pet, 'energy') <= 40

const usualDayMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('energy'), usualDayText, isClearEnergy)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const energy = numberOf(pet, 'energy')
  const numbers = { name: nameOf(pet), energy: count(energy), energyText: pet.energyText }
  const { options } = ENERGY.usualDay

  return choiceQuestion({
    prompt: ENERGY.usualDay.prompt(numbers),
    voice: ENERGY.usualDay.voice(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: energy >= 60 ? 'more' : 'less',
    why: ENERGY.usualDay.why(numbers),
    fact: { rule: 'energyKind', mint: pet.address },
    pet
  }, rng)
}

const hasTenTrades = (pet) => numberOf(pet, 'trades') >= 10

// The day's trading of one pet, for notes and sums: the dollars as shown, the trades, and the
// dollars a trade worked out from those two.
const tradeSumsOf = (pet) => {
  const volume = shownUsd(numberOf(pet, 'volume'))
  const trades = numberOf(pet, 'trades')

  return { volume, trades, each: volume / trades }
}

const tradeNumbers = (pet) => {
  const { volume, trades, each } = tradeSumsOf(pet)

  return { name: nameOf(pet), usd: usd(volume), count: count(trades), each: usd(each) }
}

const perTradeMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('tradeSize'), hasTenTrades)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const { volume, each } = tradeSumsOf(pet)
  const options = numberChoice({ right: each, wrong: [each * 10, each / 10], format: usd })
  if (!options || volume <= 0) return null

  const numbers = tradeNumbers(pet)

  return choiceQuestion({
    prompt: ENERGY.perTrade.prompt(numbers),
    options,
    answer: 'right',
    why: ENERGY.perTrade.why(numbers),
    fact: { rule: 'perTrade', mint: pet.address, shown: volume },
    pet
  }, rng)
}

// The money traded over the money in its pools: a real number behind energy, which reads it
// when no usual day is known yet (pet/engine/energy.js says so in energyText). Worked out from
// the two printed amounts, to 2 digits.
const TURNS_FROM = 0.05
const TURNS_UP_TO = 20

const turnsOf = (pet) => {
  const volume = shownUsd(numberOf(pet, 'volume'))
  const pools = shownUsd(numberOf(pet, 'liquidity'))

  return { volume, pools, turns: Number((volume / pools).toPrecision(2)) }
}

const hasClearTurns = (pet) => {
  const { turns } = turnsOf(pet)

  return turns >= TURNS_FROM && turns <= TURNS_UP_TO
}

const poolTurnsMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('volume'), hasNumber('liquidity'), hasClearTurns)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const { volume, pools, turns } = turnsOf(pet)
  const format = (value) => ENERGY.poolTurns.times(Number(value.toPrecision(2)))
  const options = numberChoice({ right: turns, wrong: [turns * 10, turns / 10], format })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    usd: usd(volume),
    pools: usd(pools),
    turns: String(turns),
    guessed: (pet.energyText ?? '').startsWith(ENERGY_ESTIMATE)
  }

  return choiceQuestion({
    prompt: ENERGY.poolTurns.prompt(numbers),
    voice: ENERGY.poolTurns.voice(numbers),
    options,
    answer: 'right',
    why: ENERGY.poolTurns.why(numbers),
    fact: { rule: 'poolTurns', mint: pet.address, volume, pools },
    pet
  }, rng)
}

const ENERGY_LESSON = {
  key: 'energy',
  unit: 1,
  words: ENERGY,
  card: ['energy'],
  teacher: teacherBy('energy', 'most', both(isLive, usualDayText)),
  idea: (pet) => ENERGY.idea({
    name: nameOf(pet),
    energy: count(numberOf(pet, 'energy')),
    energyText: pet.energyText
  }),
  makers: {
    moreMoney: pickMaker({
      metric: 'volume',
      best: 'most',
      words: ENERGY.moreMoney,
      isUsable: both(isLive, hasNumber('tradeSize')),
      noteOf: (pet) => ENERGY.moreMoney.note(tradeNumbers(pet)),
      lineOf: (pet) => ENERGY.moreMoney.line(tradeNumbers(pet))
    }),
    biggerTrades: pickMaker({
      metric: 'tradeSize',
      best: 'most',
      words: ENERGY.biggerTrades,
      noteOf: (pet) => ENERGY.biggerTrades.note(tradeNumbers(pet)),
      lineOf: (pet) => ENERGY.biggerTrades.line(tradeNumbers(pet))
    }),
    busyDay: conceptMaker({ words: ENERGY.busyDay, answer: 'watched' }),
    usualDay: usualDayMaker,
    perTrade: perTradeMaker,
    poolTurns: poolTurnsMaker,
    howMuch: sizeMaker({
      metric: 'volume',
      format: usd,
      words: ENERGY.howMuch,
      isUsable: both(isLive, hasNumber('tradeSize')),
      numbersOf: tradeNumbers,
      numberFor: (pet) => numberOf(pet, 'trades') * shownUsd(tradeSumsOf(pet).each),
      why: (pet, text) => ENERGY.howMuch.why({ ...tradeNumbers(pet), usd: text })
    })
  }
}

// What the player sees to work out a coin's size: the price of one coin and the coins out.
const sizeNumbers = (pet) => ({
  name: nameOf(pet),
  price: price(numberOf(pet, 'price')),
  coins: formatAmount(numberOf(pet, 'coinsOut'))
})

// A coin's worth as a player works it out from what it shows: the price of one coin times the
// coins out, both as printed. Its market cap when the coins out are not known.
const sizeCapOf = (pet) => {
  if (!hasNumber('coinsOut')(pet)) return numberOf(pet, 'marketCap')

  const { price: each, coins: out } = sizeNumbers(pet)

  return shownNumberOf(each) * shownNumberOf(out)
}

const capLine = (words) => (pet) => words.line({ name: nameOf(pet), cap: usd(sizeCapOf(pet)) })

const isSized = both(isLive, hasNumber('coinsOut'))

const sizeNote = (pet) => SIZE.note(sizeNumbers(pet))

const worthMoreMaker = (pets, day, { rng }) => {
  const pool = rng.shuffle(pets.filter(isSized))
  const own = apartPets(pool, 'marketCap', 2)
  const pair = own.length === 2 ? own : apartPets(EXAMPLE_PETS.filter(isSized), 'marketCap', 2)
  if (pair.length < 2) return null

  const [pet, other] = rng.shuffle(pair)
  const lines = [pet, other].map(capLine(SIZE.bigger))

  return truthQuestion({
    prompt: SIZE.worthMore.prompt({ one: sizeNumbers(pet), other: sizeNumbers(other) }),
    answer: numberOf(pet, 'marketCap') > numberOf(other, 'marketCap'),
    why: SIZE.worthMore.why({ lines }),
    fact: { rule: 'compare', metric: 'marketCap', mint: pet.address, other: other.address },
    pet
  })
}

const millionMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const each = shownPrice(numberOf(pet, 'price'))
  const options = numberChoice({ right: each * 1e6, wrong: [each * 1e3, each * 1e9], format: usd })
  if (!options) return null

  const numbers = { name: nameOf(pet), price: price(each), total: usd(each * 1e6) }

  return choiceQuestion({
    prompt: SIZE.million.prompt(numbers),
    voice: SIZE.million.voice(numbers),
    options,
    answer: 'right',
    why: SIZE.million.why(numbers),
    fact: { rule: 'scaled', metric: 'price', mint: pet.address, by: 1e6, shown: each },
    pet
  }, rng)
}

// Two coins where the one with the lower price is the bigger coin by far.
const isCheapButBig = ([cheap, dear]) => {
  const isCheaper = numberOf(cheap, 'price') * 2 <= numberOf(dear, 'price')

  return isCheaper && numberOf(cheap, 'marketCap') > numberOf(dear, 'marketCap')
}

const cheapButBigMaker = (pets, day, { rng }) => {
  const isApartOnCap = (pair) => apartPets(pair, 'marketCap', 2).length === 2

  const pairIn = (pool) => {
    const pairs = pool.flatMap((cheap) => pool.map((dear) => [cheap, dear]))

    return pairs.find(both(isCheapButBig, isApartOnCap)) ?? null
  }

  const pair = fromOneSide(poolsOf(pets, isSized, rng), pairIn)
  if (!pair) return null

  const options = rng.shuffle(pair)

  return pickQuestion({
    prompt: SIZE.cheapButBig.prompt,
    pets: options,
    answer: pair[0],
    why: SIZE.cheapButBig.why({ lines: options.map(capLine(SIZE.cheapButBig)) }),
    fact: { rule: 'most', metric: 'marketCap' },
    noteOf: sizeNote
  })
}

const CAP_TIMES = [
  { by: 0.5, verb: 'halves', much: 'half' },
  { by: 2, verb: 'doubles', much: 'twice' },
  { by: 3, verb: 'triples', much: '3 times' }
]

const capTimesMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('marketCap')), rng)
  if (!pet) return null

  const cap = sumDollarsOf(numberOf(pet, 'marketCap'))
  const { by, verb, much } = rng.pick(CAP_TIMES)
  const about = isRoundedFrom(shownUsd(numberOf(pet, 'marketCap')), cap)
  const numbers = { name: nameOf(pet), cap: usd(cap), about, verb, much, total: usd(cap * by) }

  // The size unchanged, the move done twice, the move the wrong way.
  return sumChoiceQuestion({
    prompt: SIZE.capTimes.prompt(numbers),
    right: cap * by,
    mistakes: [cap, cap * by * by, cap / by],
    format: usd,
    why: SIZE.capTimes.why(numbers),
    fact: { rule: 'scaled', metric: 'marketCap', mint: pet.address, by, shown: cap },
    pet
  }, rng)
}

const SIZE_LESSON = {
  key: 'size',
  unit: 1,
  words: SIZE,
  card: ['marketCap'],
  teacher: teacherBy('marketCap', 'least'),
  idea: (pet) => SIZE.idea({ name: nameOf(pet), cap: usd(numberOf(pet, 'marketCap')) }),
  makers: {
    whatCap: conceptMaker({ words: SIZE.whatCap, answer: 'cap' }),
    toADollar: conceptMaker({ words: SIZE.toADollar, answer: 'cap' }),
    sameRise: conceptMaker({ words: SIZE.sameRise, answer: 'big' }),
    supply: conceptMaker({ words: SIZE.supply, answer: 'halves' }),
    bigger: pickMaker({
      metric: 'marketCap',
      best: 'most',
      words: SIZE.bigger,
      isUsable: isSized,
      noteOf: sizeNote,
      lineOf: capLine(SIZE.bigger)
    }),
    smaller: pickMaker({
      metric: 'marketCap',
      best: 'least',
      words: SIZE.smaller,
      isUsable: isSized,
      noteOf: sizeNote,
      lineOf: capLine(SIZE.smaller)
    }),
    capOrder: orderMaker({
      metric: 'marketCap',
      words: SIZE.capOrder,
      isUsable: isSized,
      noteOf: (pet) => SIZE.capOrder.note({ cap: usd(sizeCapOf(pet)) }),
      lineOf: capLine(SIZE.capOrder)
    }),
    overBillion: lineMaker({
      metric: 'marketCap',
      than: 1e9,
      words: SIZE.overBillion,
      isUsable: isSized,
      numbersOf: sizeNumbers,
      why: (pet) => SIZE.overBillion.why({ name: nameOf(pet), cap: usd(sizeCapOf(pet)) })
    }),
    worthMore: worthMoreMaker,
    million: millionMaker,
    cheapButBig: cheapButBigMaker,
    capTimes: capTimesMaker,
    howBig: sizeMaker({
      metric: 'marketCap',
      format: usd,
      words: SIZE.howBig,
      isUsable: isSized,
      numbersOf: sizeNumbers,
      numberFor: sizeCapOf,
      why: (pet, text) => SIZE.howBig.why({ name: nameOf(pet), cap: text })
    })
  }
}

// Unit 2: Can you get out?

const poolLine = (words) => (pet) => {
  return words.line({ name: nameOf(pet), usd: usd(numberOf(pet, 'liquidity')) })
}

const SALE_SHARES = [0.05, 0.1, 0.2, 0.25, 0.5]

const saleShareMaker = (pets, day, { rng }) => {
  const isBigEnough = (pet) => numberOf(pet, 'liquidity') >= 1000
  const pet = onePet(pets, both(isLive, hasNumber('liquidity'), isBigEnough), rng)
  if (!pet) return null

  const liquidity = shownUsd(numberOf(pet, 'liquidity'))
  const sale = shownUsd(liquidity * rng.pick(SALE_SHARES))

  // A whole percent, as the slider shows them.
  const share = Math.round(sale / liquidity * 100)
  const numbers = {
    name: nameOf(pet),
    usd: usd(liquidity),
    sale: usd(sale),
    share: percent(share)
  }

  return sumChoiceQuestion({
    prompt: POOLS.saleShare.prompt(numbers),
    right: share,
    mistakes: shareMistakesOf(share),
    format: percent,
    apart: PERCENT_APART,
    why: POOLS.saleShare.why(numbers),
    fact: { rule: 'share', metric: 'liquidity', mint: pet.address, part: sale },
    pet
  }, rng)
}

const BAG_SMALL_BELOW = 2
const BAG_BIG_FROM = 10

const isClearBag = (pet) => {
  const bag = numberOf(pet, 'bag')

  return bag < BAG_SMALL_BELOW || bag >= BAG_BIG_FROM
}

const yourBagMaker = (pets, day, { rng }) => {
  const own = rng.shuffle(pets.filter(both(isLive, hasNumber('bag'), isClearBag)))
  const pet = own[0]
  if (!pet) return null

  const bag = numberOf(pet, 'bag')
  const numbers = { name: nameOf(pet), bag: percent(bag) }
  const { options } = POOLS.yourBag

  return choiceQuestion({
    prompt: POOLS.yourBag.prompt(numbers),
    voice: POOLS.yourBag.voice(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: bag < BAG_SMALL_BELOW ? 'small' : 'big',
    why: POOLS.yourBag.why(numbers),
    fact: { rule: 'bagKind', mint: pet.address },
    pet
  }, rng)
}

const isClearChange = (pet) => Math.abs(numberOf(pet, 'liquidityChange')) >= 5

// Half of a pool is the coin itself, so its dollar size moves with the price. Only when the
// price barely moved does a change in the pools say money came or went.
const STILL_PRICE_WITHIN = 2

const isStillPrice = (pet) => Math.abs(numberOf(pet, 'change24h')) < STILL_PRICE_WITHIN

const poolChangeMaker = (pets, day, { rng }) => {
  const isUsable = both(
    isLive,
    hasNumber('liquidityChange'),
    hasNumber('liquidity'),
    hasNumber('change24h'),
    isClearChange,
    isStillPrice
  )

  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const value = numberOf(pet, 'liquidityChange')
  const numbers = {
    name: nameOf(pet),
    change: change(value),
    price: change(numberOf(pet, 'change24h')),
    usd: usd(numberOf(pet, 'liquidity'))
  }

  const { options } = POOLS.change

  return choiceQuestion({
    prompt: POOLS.change.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: value < 0 ? 'left' : 'came',
    why: POOLS.change.why(numbers),
    fact: {
      rule: 'sign',
      metric: 'liquidityChange',
      mint: pet.address,
      below: 'left',
      above: 'came'
    },
    pet
  }, rng)
}

// Half of a pool is the coin itself: a rising price grows the pools with no new money.
const halfCoinMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('liquidity')), rng)
  if (!pet) return null

  const numbers = { name: nameOf(pet), usd: usd(numberOf(pet, 'liquidity')) }
  const { options } = POOLS.halfCoin

  return choiceQuestion({
    prompt: POOLS.halfCoin.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'grows',
    why: POOLS.halfCoin.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

const poolNote = (pet) => POOLS.note({ usd: usd(numberOf(pet, 'liquidity')) })

// Two coins clearly apart on their pools: the same sale moves the smaller pools' price more.
const sameSaleMaker = (pets, day, { rng }) => {
  const pools = poolsOf(pets, both(isLive, hasNumber('liquidity')), rng)

  const pairIn = (pool) => {
    const pair = apartPets(pool, 'liquidity', 2)

    return pair.length === 2 ? pair : null
  }

  const pair = fromOneSide(pools, pairIn)
  if (!pair) return null

  const [pet, other] = rng.shuffle(pair)
  const lines = [pet, other].map(poolLine(POOLS.sameSale))

  const numbers = {
    name: nameOf(pet),
    other: nameOf(other),
    usd: usd(numberOf(pet, 'liquidity')),
    otherUsd: usd(numberOf(other, 'liquidity'))
  }

  return truthQuestion({
    prompt: POOLS.sameSale.prompt(numbers),
    answer: numberOf(pet, 'liquidity') < numberOf(other, 'liquidity'),
    why: POOLS.sameSale.why({ lines }),
    fact: { rule: 'compareBelow', metric: 'liquidity', mint: pet.address, other: other.address },
    pet
  })
}

// The sheet's own line for a bag from 10% to 100% of its pools (bagSaleOf), word for word,
// turned into dollars: the listed value as printed, times the share the line says.
const hasSheetSale = (pet) => bagSaleOf(pet) !== null

const sheetSaleMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isSellable, hasSheetSale), rng)
  if (!pet) return null

  const { fetches, line } = bagSaleOf(pet)
  const listed = sumDollarsOf(numberOf(pet, 'listed'))
  const fetched = aboutDollarsOf(listed * fetches / 100)
  const say = dollarsFor([listed, fetched])

  const numbers = {
    name: nameOf(pet),
    line,
    about: isRoundedFrom(numberOf(pet, 'listed'), listed),
    listed: say(listed),
    fetches: percent(fetches),
    fetched: say(fetched)
  }

  // The whole listed value, the part lost, a decimal off.
  return sumChoiceQuestion({
    prompt: POOLS.sheetSale.prompt(numbers),
    right: fetched,
    mistakes: [listed, listed - fetched, fetched / 10],
    format: say,
    why: POOLS.sheetSale.why(numbers),
    fact: { rule: 'sheetSale', metric: 'bag', mint: pet.address },
    pet
  }, rng)
}

const POOLS_LESSON = {
  key: 'pools',
  unit: 3,
  words: POOLS,
  card: ['liquidity'],
  teacher: teacherBy('liquidity', 'least'),
  idea: (pet) => POOLS.idea({ name: nameOf(pet), usd: usd(numberOf(pet, 'liquidity')) }),
  makers: {
    most: pickMaker({
      metric: 'liquidity',
      best: 'most',
      words: POOLS.most,
      noteOf: poolNote,
      lineOf: poolLine(POOLS.most)
    }),
    movedMost: pickMaker({
      metric: 'liquidity',
      best: 'least',
      words: POOLS.movedMost,
      noteOf: poolNote,
      lineOf: poolLine(POOLS.movedMost)
    }),
    sameSale: sameSaleMaker,
    saleShare: saleShareMaker,
    yourBag: yourBagMaker,
    sheetSale: sheetSaleMaker,
    change: poolChangeMaker,
    halfCoin: halfCoinMaker
  }
}

const shareLine = (words) => (pet) => {
  return words.line({ name: nameOf(pet), share: percent(numberOf(pet, 'topHolders')) })
}

// The check-up's own lines for the top 10 wallets, so the lesson and the verdict agree.
const TOP_LINES = HEALTH_LIMITS.top10Percent

const isMostlyTop = (pet) => numberOf(pet, 'topHolders') > TOP_LINES.watchAbove

const lineVerdictOf = (share) => {
  if (share > TOP_LINES.badAbove) return 'bad'

  return share > TOP_LINES.watchAbove ? 'watch' : 'good'
}

const topVerdictOf = (pet) => (pet.vitals ?? []).find((row) => row.key === 'topHolders')?.verdict

// The check-up's verdict on the top 10 wallets, read off the lines. Only where the check-up
// uses those lines (it skips them for stablecoins and big coins).
const topVerdictMaker = (pets, day, { rng }) => {
  const isOnTheLines = (pet) => topVerdictOf(pet) === lineVerdictOf(numberOf(pet, 'topHolders'))
  const pet = onePet(pets, both(isLive, hasNumber('topHolders'), isOnTheLines), rng)
  if (!pet) return null

  const numbers = {
    name: nameOf(pet),
    share: percent(numberOf(pet, 'topHolders')),
    watch: percent(TOP_LINES.watchAbove),
    bad: percent(TOP_LINES.badAbove)
  }

  const { options } = HOLDERS.verdict

  return choiceQuestion({
    prompt: HOLDERS.verdict.prompt(numbers),
    voice: HOLDERS.verdict.voice(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text: text(numbers) })),
    answer: topVerdictOf(pet),
    why: HOLDERS.verdict.why(numbers),
    fact: { rule: 'topVerdict', metric: 'topHolders', mint: pet.address },
    pet
  }, rng)
}

const fewSellersMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('topHolders'), isMostlyTop), rng)
  if (!pet) return null

  const numbers = { name: nameOf(pet), share: percent(numberOf(pet, 'topHolders')) }
  const { options } = HOLDERS.fewSellers

  return choiceQuestion({
    prompt: HOLDERS.fewSellers.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'sell',
    why: HOLDERS.fewSellers.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

const topNote = (pet) => HOLDERS.note({ share: percent(numberOf(pet, 'topHolders')) })

// Not near the middle, so the rest is clearly apart from the top 10's share.
const isFarFromHalf = (pet) => Math.abs(numberOf(pet, 'topHolders') - 50) >= 5

// The top 10 wallets' share worked out from dollars in the prompt: what they hold of what the
// coin is worth.
const topShareMaker = (words) => (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('topHolders'), hasNumber('marketCap'))
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const cap = shownUsd(numberOf(pet, 'marketCap'))
  const top = shownUsd(cap * numberOf(pet, 'topHolders') / 100)
  const share = top / cap * 100
  const numbers = { name: nameOf(pet), cap: usd(cap), top: usd(top) }

  return sumChoiceQuestion({
    prompt: words.prompt(numbers),
    right: share,
    mistakes: shareMistakesOf(share),
    format: percent,
    apart: PERCENT_APART,
    why: words.why({ ...numbers, share: percent(share) }),
    fact: { rule: 'value', metric: 'topHolders', mint: pet.address },
    pet
  }, rng)
}

const restHoldMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('topHolders'), isFarFromHalf), rng)
  if (!pet) return null

  const top = shownPercent(numberOf(pet, 'topHolders'))
  const rest = 100 - top
  const options = numberChoice({ right: rest, wrong: [top, rest / 2], format: percent })
  if (!options) return null

  const numbers = { name: nameOf(pet), share: percent(top), rest: percent(rest) }

  return choiceQuestion({
    prompt: HOLDERS.restHold.prompt(numbers),
    options,
    answer: 'right',
    why: HOLDERS.restHold.why(numbers),
    fact: { rule: 'restShare', mint: pet.address },
    pet
  }, rng)
}

const HOLDERS_LESSON = {
  key: 'holders',
  unit: 3,
  words: HOLDERS,
  card: ['topHolders'],
  teacher: teacherBy('topHolders', 'most'),
  idea: (pet) => HOLDERS.idea({
    name: nameOf(pet),
    share: percent(numberOf(pet, 'topHolders')),
    watch: percent(TOP_LINES.watchAbove),
    bad: percent(TOP_LINES.badAbove)
  }),
  makers: {
    moreTop: pickMaker({
      metric: 'topHolders',
      best: 'most',
      words: HOLDERS.moreTop,
      noteOf: topNote,
      lineOf: shareLine(HOLDERS.moreTop)
    }),
    mostOutside: pickMaker({
      metric: 'topHolders',
      best: 'least',
      words: HOLDERS.mostOutside,
      noteOf: topNote,
      lineOf: shareLine(HOLDERS.mostOutside)
    }),
    restMore: lineMaker({
      metric: 'topHolders',
      than: 50,
      op: 'below',
      words: HOLDERS.restMore,
      numbersOf: (pet, value) => ({ share: percent(value) }),
      why: (pet, value) => {
        return HOLDERS.restMore.why({
          name: nameOf(pet),
          share: percent(value),
          rest: percent(100 - shownPercent(value))
        })
      }
    }),
    guessTop: topShareMaker(HOLDERS.guessTop),
    restHold: restHoldMaker,
    fewSellers: fewSellersMaker,
    verdict: topVerdictMaker
  }
}

// Stablecoins teach keys well: most of them can be frozen by their issuer.
const hasKey = (metric) => both(isAlive, hasNumber(metric))

const flagMaker = (metric, words) => (pets, day, { rng }) => {
  const pet = onePet(pets, hasKey(metric), rng)
  if (!pet) return null

  const isSet = numberOf(pet, metric)

  return truthQuestion({
    prompt: words.prompt({ name: nameOf(pet), isSet, isOwn: pet.example !== true }),
    answer: isSet,
    why: words.why({ name: nameOf(pet), isSet }),
    fact: { rule: 'flag', metric, mint: pet.address },
    pet
  })
}

const keyLine = (metric, words) => (pet) => {
  return words.line({ name: nameOf(pet), isSet: numberOf(pet, metric) })
}

const keysNote = (pet) => {
  return KEYS.note({
    mint: numberOf(pet, 'mintAuthority'),
    freeze: numberOf(pet, 'freezeAuthority')
  })
}

const hasBothKeys = both(isAlive, hasNumber('mintAuthority'), hasNumber('freezeAuthority'))

const doubledMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const each = shownPrice(numberOf(pet, 'price'))
  const options = numberChoice({ right: each / 2, wrong: [each, each * 2], format: price })
  if (!options) return null

  const numbers = { name: nameOf(pet), price: price(each), half: price(each / 2) }

  return choiceQuestion({
    prompt: KEYS.doubled.prompt(numbers),
    voice: KEYS.doubled.voice(numbers),
    options,
    answer: 'right',
    why: KEYS.doubled.why(numbers),
    fact: { rule: 'scaled', metric: 'price', mint: pet.address, by: 0.5 },
    pet
  }, rng)
}

const canFreeze = (pet) => isAlive(pet) && numberOf(pet, 'freezeAuthority') === true

// About a pet whose freeze key is set when there is one. Else about freeze keys, with no pet.
const freezeMeansMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, canFreeze, rng)
  const name = pet ? nameOf(pet) : null
  const { options } = KEYS.freezeMeans

  return choiceQuestion({
    prompt: KEYS.freezeMeans.prompt({ name }),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'lock',
    why: KEYS.freezeMeans.why({ name, isOwn: pet?.example !== true }),
    fact: { rule: 'constant', metric: 'freezeAuthority', mint: pet?.address ?? null },
    pet
  }, rng)
}

const hasAnyKey = (pet) => {
  return numberOf(pet, 'mintAuthority') === true || numberOf(pet, 'freezeAuthority') === true
}

const keysTeacher = (pets, examples = EXAMPLE_PETS) => {
  const known = both(isHatched, hasKey('mintAuthority'), hasKey('freezeAuthority'))
  const withKey = both(known, hasAnyKey)

  return pets.find(withKey) ?? pets.find(known) ?? examples.find(withKey) ?? null
}

const KEYS_LESSON = {
  key: 'keys',
  unit: 3,
  words: KEYS,
  card: ['mintAuthority', 'freezeAuthority'],
  teacher: keysTeacher,
  idea: (pet) => KEYS.idea({
    name: nameOf(pet),
    mint: numberOf(pet, 'mintAuthority'),
    freeze: numberOf(pet, 'freezeAuthority')
  }),
  makers: {
    canMint: flagMaker('mintAuthority', KEYS.canMint),
    canFreeze: flagMaker('freezeAuthority', KEYS.canFreeze),
    whichFreeze: onlyMaker({
      metric: 'freezeAuthority',
      words: KEYS.whichFreeze,
      noteOf: keysNote,
      isUsable: hasBothKeys,
      lineOf: keyLine('freezeAuthority', KEYS.whichFreeze)
    }),
    whichMint: onlyMaker({
      metric: 'mintAuthority',
      words: KEYS.whichMint,
      noteOf: keysNote,
      isUsable: hasBothKeys,
      lineOf: keyLine('mintAuthority', KEYS.whichMint)
    }),
    doubled: doubledMaker,
    freezeMeans: freezeMeansMaker,
    bigKeys: conceptMaker({ words: KEYS.bigKeys, answer: 'risk' })
  }
}

// Unit 3: Buying well

// Buys at simple steps from today's real price, so the sums stay easy to follow.
const averageMaker = ({ steps, words, wrong }) => (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const today = numberOf(pet, 'price')
  const { buys, got, dollars, spent, average, middle } = shownBuysOf(steps, today)
  const numbers = {
    name: nameOf(pet),
    usd: cents(dollars),
    spent: cents(spent),
    first: price(buys[0].price),
    second: price(buys[1].price),
    prices: buys.map((buy) => price(buy.price)).join(', '),
    coins: sumCoins(got),
    average: price(average),
    middle: price(middle)
  }

  const fact = { rule: 'average', mint: pet.address, buys }

  const options = numberChoice({ right: average, wrong: wrong({ buys, middle }), format: price })
  if (!options) return null

  return choiceQuestion({
    prompt: words.prompt(numbers),
    options,
    answer: 'right',
    why: words.why(numbers),
    fact,
    pet
  }, rng)
}

// A true or false sum on two buys: is the average below (or equal to) a price?
const averageTruthMaker = ({ steps, words, statement }) => (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const today = numberOf(pet, 'price')
  const { buys, got, dollars, spent, average, middle } = shownBuysOf(steps, today)
  const { rule, than, answer } = statement({ average, middle, first: buys[0].price })
  const numbers = {
    name: nameOf(pet),
    usd: cents(dollars),
    spent: cents(spent),
    first: price(buys[0].price),
    second: price(buys[1].price),
    coins: sumCoins(got),
    average: price(average),
    middle: price(middle)
  }

  return truthQuestion({
    prompt: textOf(words.prompt, numbers),
    opposite: textOf(words.opposite, numbers),
    rng,
    answer,
    why: words.why(numbers),
    fact: { rule, mint: pet.address, buys, than },
    pet
  })
}

const coinsGotMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const each = easyPrice(numberOf(pet, 'price'))
  const count = roundCountAt(each)
  const dollars = clean(each * count)
  const double = clean(each * 2)
  const buys = [{ usd: dollars, price: each }, { usd: dollars, price: double }]
  const got = [count, clean(count / 2)]
  const total = clean(got[0] + got[1])
  const shown = sameDecimals([...got, total])

  // The tempting wrong ones: both buys at the first price, and the first buy alone.
  const options = numberChoice({ right: total, wrong: [clean(count * 2), count], format: shown })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    usd: cents(dollars),
    first: price(each),
    second: price(double),
    firstCoins: shown(got[0]),
    secondCoins: shown(got[1]),
    coins: shown(total)
  }

  return choiceQuestion({
    prompt: AVERAGE.coinsGot.prompt(numbers),
    options,
    answer: 'right',
    why: AVERAGE.coinsGot.why(numbers),
    fact: { rule: 'coins', mint: pet.address, buys, coins: got },
    pet
  }, rng)
}

const AVERAGE_LESSON = {
  key: 'average',
  unit: 2,
  words: AVERAGE,
  card: ['price'],
  teacher: teacherBy('price', 'most', both(isLive, (pet) => Boolean(pet.holding))),
  idea: (pet) => {
    const each = easyPrice(numberOf(pet, 'price'))
    const count = roundCountAt(each)

    return AVERAGE.idea({
      name: nameOf(pet),
      price: price(each),
      usd: cents(clean(each * count)),
      coins: coins(count)
    })
  },
  makers: {
    twoBuys: averageMaker({
      steps: [1, 2],
      words: AVERAGE.twoBuys,
      wrong: ({ buys, middle }) => [middle, buys[0].price]
    }),
    halfPrice: averageMaker({
      steps: [1, 1 / 2],
      words: AVERAGE.halfPrice,
      wrong: ({ buys, middle }) => [middle, buys[1].price]
    }),
    threeBuys: averageMaker({
      steps: [1, 1 / 2, 1],
      words: AVERAGE.threeBuys,
      wrong: ({ buys, middle }) => [middle, buys[1].price]
    }),
    lower: averageTruthMaker({
      steps: [1, 0.8],
      words: AVERAGE.lower,
      statement: ({ average, first }) => {
        return { rule: 'averageBelow', than: first, answer: average < first }
      }
    }),
    middle: averageTruthMaker({
      steps: [1, 1 / 2],
      words: AVERAGE.middle,
      statement: ({ average, middle }) => {
        const isSame = Math.abs(average - middle) < middle * 0.005

        return { rule: 'averageIs', than: middle, answer: isSame }
      }
    }),
    coinsGot: coinsGotMaker,
    whyUnder: conceptMaker({ words: AVERAGE.whyUnder, answer: 'more' }),
    buyAfterFall: conceptMaker({ words: AVERAGE.buyAfterFall, answer: 'more' })
  }
}

// The same lines as the pet's appetite: a dip from the hungry line, a crash from the crash line,
// both on the day's move scaled by the coin's size.
const { hungryAtOrBelow: DIP_AT, crashAtOrBelow: CRASH_AT } = APPETITE_LIMITS

const scaledDayOf = (pet) => {
  return numberOf(pet, 'change24h') / scaleFactorOf(numberOf(pet, 'marketCap'))
}

const DAY_KINDS = [
  { kind: 'crash', isMatch: (scaled) => scaled <= CRASH_AT },
  { kind: 'dip', isMatch: (scaled) => scaled <= DIP_AT },
  { kind: 'none', isMatch: () => true }
]

const dayKindOf = (pet) => DAY_KINDS.find((row) => row.isMatch(scaledDayOf(pet))).kind

// Not within a point of either line, so the answer never hangs on rounding.
const isClearDay = (pet) => {
  const scaled = scaledDayOf(pet)

  return [DIP_AT, CRASH_AT].every((line) => Math.abs(scaled - line) > 1)
}

const isDipDay = (pet) => dayKindOf(pet) === 'dip'

const dayKindMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasMove, isClearDay)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const numbers = {
    name: nameOf(pet),
    change: change(numberOf(pet, 'change24h')),
    cap: usd(numberOf(pet, 'marketCap')),
    ...sizeNumbersOf(pet)
  }

  const { options } = DIPS.dayKind

  return choiceQuestion({
    prompt: DIPS.dayKind.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: dayKindOf(pet),
    why: DIPS.dayKind.why(numbers),
    fact: { rule: 'dayKind', mint: pet.address },
    pet
  }, rng)
}

// An own pet in a dip teaches it best, else the own pet that fell most, and only then an example
// pet, so a crash in the wallet beats a dip on an example.
const dipsTeacher = (pets, examples = EXAMPLE_PETS) => {
  const withHealth = both(isLive, hasMove, hasNumber('health'))
  const inDip = teacherBy('change24h', 'least', both(withHealth, isDipDay))
  const fellMost = teacherBy('change24h', 'least', withHealth)

  return inDip(pets, []) ?? fellMost(pets, []) ?? inDip([], examples) ?? fellMost([], examples)
}

const isDown = (pet) => numberOf(pet, 'change24h') <= -5

// The price ratio a player works out, to 2 decimals: $0.042 ÷ $0.019 = 2.21.
const RATIO_DECIMALS = 2

const ratioOf = (top, bottom) => Number((top / bottom).toFixed(RATIO_DECIMALS))

// The share more (or fewer) coins a meal buys at a price ratio: 1.11 is 11% more.
export const ratioShareOf = (ratio) => Math.abs(ratio - 1) * 100

// Significant digits tried for the two prices, fewest first: a price prints 4 at most.
const MEAL_DIGITS = [2, 3, 4]

/**
 * Yesterday's and today's price, easy to read: 2 significant digits, or more when fewer would
 * bend the day's move, or the coins a meal buys, by more than a point, or would print another
 * share of coins than the shown move gives: PCAT's $0.000049 to $0.000044 made 11% more where
 * its -9.4% makes 10%. The coins go by the ratio of the two prices, as printed: $0.042 ÷ $0.019
 * = 2.21, so 2.21 times the coins. The share check is only for a question that asks the share
 * (`asksShare`); `agrees` is false when no digits get there.
 */
const mealPricesOf = (pet, move, asksShare = false) => {
  const real = numberOf(pet, 'price')
  const realRatio = 1 / (1 + move / 100)
  const pricesAt = (digits) => {
    const now = roundSignificant(real, digits)
    const before = roundSignificant(now / (1 + move / 100), digits)

    return { now, before, ratio: ratioOf(before, now), realRatio }
  }

  return agreeingPricesOf({ pricesAt, move, asksShare })
}

// A past day's first and last price as they were, to the fewest digits that agree with its move
// as shown, the same way.
const pastPricesOf = (past, asksShare = false) => {
  const realRatio = past.from / past.to
  const pricesAt = (digits) => {
    const now = roundSignificant(past.to, digits)
    const before = roundSignificant(past.from, digits)

    return { now, before, ratio: ratioOf(before, now), realRatio }
  }

  return agreeingPricesOf({ pricesAt, move: shownChange(past.change), asksShare })
}

// The prices at the fewest MEAL_DIGITS that agree with `move` (mealPricesOf), else at 4 digits
// with `agrees` false. `pricesAt(digits)` gives { now, before, ratio, realRatio }.
const agreeingPricesOf = ({ pricesAt, move, asksShare }) => {
  const isTrue = ({ now, before, ratio, realRatio }) => {
    const isMoveTrue = Math.abs((now / before - 1) * 100 - move) <= 1
    const isRatioTrue = Math.abs(ratio - realRatio) * 100 <= 1

    // The ratio has 2 decimals, so the share it gives is a whole percent: the shown move's share
    // must round to the same one.
    const isShareTrue = !asksShare ||
      Math.round(ratioShareOf(ratio)) === Math.round(ratioShareOf(realRatio))

    return isMoveTrue && isRatioTrue && isShareTrue
  }

  const found = MEAL_DIGITS.map(pricesAt).find(isTrue)

  return found
    ? { ...found, agrees: true }
    : { ...pricesAt(4), agrees: false }
}

// The prices a sum prints give the same share of coins as the pet's shown move.
const hasAgreeingPrices = (pet) => {
  return mealPricesOf(pet, shownChange(numberOf(pet, 'change24h')), true).agrees
}

// The share more coins a meal buys after a fall, from the printed prices, with its options and
// the numbers its words print. Null when the share is under 1% or the options sit too close.
const moreCoinsSumOf = ({ before, now, ratio, realRatio }) => {
  const more = clean((ratio - 1) * 100)
  if (more < 1) return null

  // The tempting wrong one is the fall itself, worked from the same printed prices, then half
  // and twice the answer. None sits within 1.5 points of the answer from the printed prices or
  // from the pet's shown move: on a small fall the two are close, so the fall is left out.
  const fall = clean((1 - now / before) * 100)
  const options = sumOptionsOf({
    right: more,
    mistakes: [fall, more / 2, more * 2],
    format: percent,
    apart: PERCENT_APART,
    near: [ratioShareOf(realRatio)]
  })

  if (!options) return null

  const numbers = {
    before: price(before),
    now: price(now),
    ratio: ratio.toFixed(RATIO_DECIMALS),
    more: percent(more)
  }

  return { options, numbers }
}

const moreCoinsMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('price'), hasMove, isDown, hasAgreeingPrices)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const drop = shownChange(numberOf(pet, 'change24h'))
  const prices = mealPricesOf(pet, drop, true)
  const sum = moreCoinsSumOf(prices)
  if (!sum) return null

  const numbers = { ...sum.numbers, name: nameOf(pet) }

  return choiceQuestion({
    prompt: DIPS.moreCoins.prompt(numbers),
    options: sum.options,
    answer: 'right',
    why: DIPS.moreCoins.why(numbers),
    fact: { rule: 'moreCoins', mint: pet.address, coins: [1, prices.ratio] },
    pet
  }, rng)
}

const pastMoreCoinsMaker = (pets, day, { rng }) => {
  const isUsable = (pet) => hasClearWorstDay(pet) && pastPricesOf(worstDayOf(pet), true).agrees
  const pet = ownPetsOf(pets, isUsable, rng)[0]
  if (!pet) return null

  const worst = worstDayOf(pet)
  const prices = pastPricesOf(worst, true)
  const sum = moreCoinsSumOf(prices)
  if (!sum) return null

  const numbers = { ...sum.numbers, name: nameOf(pet), date: dateOf(worst) }

  return choiceQuestion({
    prompt: DIPS.pastMoreCoins.prompt(numbers),
    options: sum.options,
    answer: 'right',
    why: DIPS.pastMoreCoins.why(numbers),
    fact: {
      rule: 'pastMoreCoins',
      mint: pet.address,
      day: worst.day,
      past: true,
      coins: [1, prices.ratio]
    },
    pet
  }, rng)
}

// A plan is no shield against a coin that keeps falling: always false.
const keepsFallingMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  return truthQuestion({
    prompt: DIPS.keepsFalling.prompt({ name: nameOf(pet) }),
    opposite: DIPS.keepsFalling.opposite({ name: nameOf(pet) }),
    rng,
    answer: false,
    why: DIPS.keepsFalling.why({ name: nameOf(pet), price: price(numberOf(pet, 'price')) }),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// The Dips card names the pet's health only when it is low enough to matter for the idea: a
// dip with poor health is the point of "it can be the start of a longer fall". FALL at -55% with
// health 75 (its health counts its size and safety score, not the price move) read like a
// mistake.
const DIPS_HEALTH_BELOW = CHECKUP_HEALTH_BELOW

const dipsHealthOf = (pet, hidesHealth) => {
  const health = numberOf(pet, 'health')
  const isLow = health !== null && health < DIPS_HEALTH_BELOW

  return hidesHealth || !isLow ? null : count(health)
}

const DIPS_LESSON = {
  key: 'dips',
  unit: 2,
  words: DIPS,
  card: ['change24h', 'move24h', 'health'],
  teacher: dipsTeacher,
  idea: (pet, pets, { hidesHealth = false } = {}) => DIPS.idea({
    name: nameOf(pet),
    change: change(numberOf(pet, 'change24h')),
    health: dipsHealthOf(pet, hidesHealth)
  }),
  makers: {
    dayKind: dayKindMaker,
    fellMore: orPastDay(pickMaker({
      metric: 'change24h',
      best: 'least',
      words: DIPS.fellMore,
      isUsable: both(isDrawnLive, (pet) => numberOf(pet, 'change24h') < 0, hasMoved),
      lookOf: faceRank,
      lineOf: lineOfFace
    }), pastWorstPick({ words: DIPS.pastFellMore, rule: 'least', metric: 'worstDay' })),
    planOnDip: conceptMaker({ words: DIPS.planOnDip, answer: 'buys' }),
    dipOrDrain: conceptMaker({ words: DIPS.dipOrDrain, answer: 'drain' }),
    chartWorst: chartMaker({ words: DIPS.chartWorst, kind: 'fall' }),
    moreCoins: orPastDay(moreCoinsMaker, pastMoreCoinsMaker),
    keepsFalling: keepsFallingMaker
  }
}

// Steps from the price now that keep the coins whole: x0.5 buys twice the coins, x2 half.
const WEEK_STEPS = [1, 0.8, 2, 0.5]

const bestWeekMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const each = easyPrice(numberOf(pet, 'price'))
  const dollars = clean(each * roundCountAt(each))
  const prices = rng.shuffle(WEEK_STEPS).map((step) => clean(each * step))
  const options = prices.map((value, index) => ({
    key: `week${ index + 1 }`,
    value,
    text: PLANS.bestWeek.option({ week: index + 1, price: price(value) })
  }))

  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const numbers = {
    name: nameOf(pet),
    usd: cents(dollars),
    prices: prices.map(price).join(', '),
    low: price(low),
    high: price(high),
    lowCoins: coins(clean(dollars / low)),
    highCoins: coins(clean(dollars / high))
  }

  return {
    ...choiceQuestion({
      prompt: PLANS.bestWeek.prompt(numbers),
      options,
      answer: options[prices.indexOf(low)].key,
      why: PLANS.bestWeek.why(numbers),
      fact: { rule: 'cheapest', mint: pet.address },
      pet
    }, rng),
    options
  }
}

const lowBuysMoreMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const high = easyPrice(numberOf(pet, 'price'))
  const low = clean(high * 0.8)
  const dollars = clean(high * roundCountAt(high))
  const numbers = {
    usd: cents(dollars),
    high: price(high),
    low: price(low),
    highCoins: coins(clean(dollars / high)),
    lowCoins: coins(clean(dollars / low))
  }

  return truthQuestion({
    prompt: PLANS.lowBuysMore.prompt({ name: nameOf(pet), usd: numbers.usd }),
    opposite: PLANS.lowBuysMore.opposite({ name: nameOf(pet), usd: numbers.usd }),
    rng,
    answer: dollars / low > dollars / high,
    why: `${ nameOf(pet) }: ${ PLANS.lowBuysMore.why(numbers) }`,
    fact: {
      rule: 'lowerBuysMore',
      mint: pet.address,
      buys: [{ usd: dollars, price: high }, { usd: dollars, price: low }]
    },
    pet
  })
}

// The plan's numbers come from the seed, so a retry after a miss asks other numbers.
const PLAN_AMOUNTS = [2, 5, 10, 20]
const PLAN_GAPS = [2, 3, 5, 7]
const PLAN_BUYS = [4, 6, 8, 10, 12]

const planCostMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isLive, rng)
  if (!pet) return null

  const amount = rng.pick(PLAN_AMOUNTS)
  const every = rng.pick(PLAN_GAPS)
  const buys = rng.pick(PLAN_BUYS)
  const days = every * buys
  const total = amount * buys
  const numbers = { name: nameOf(pet), amount, every, days, buys, total }

  // The tempting wrong ones: buying every day, and one buy too many.
  const options = numberChoice({
    right: total,
    wrong: [amount * days, total + amount],
    format: usd
  })

  if (!options) return null

  return choiceQuestion({
    prompt: PLANS.planCost.prompt(numbers),
    options,
    answer: 'right',
    why: PLANS.planCost.why(numbers),
    fact: { rule: 'planCost', usd: amount, every, days },
    pet
  }, rng)
}

const bestDayMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasMove), rng)
  if (!pet) return null

  const { options } = PLANS.bestDay
  const numbers = { name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }

  return choiceQuestion({
    prompt: PLANS.bestDay.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'nobody',
    why: PLANS.bestDay.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

// A coin whose own risk shows on screen: a ghost, or pools that shrank a lot lately. A plan
// spreads the risk of a bad buying day, never this one.
const DRAINING_FROM = -15

const hasDrained = (pet) => numberOf(pet, 'liquidityChange') <= DRAINING_FROM

const isDraining = both(isLive, hasNumber('liquidity'), hasNumber('liquidityChange'), hasDrained)

const isCoinRiskShown = (pet) => isKnownGhost(pet) || isDraining(pet)

const coinRiskOf = (pet) => {
  const numbers = {
    name: nameOf(pet),
    usd: usd(numberOf(pet, 'liquidity')),
    change: change(numberOf(pet, 'liquidityChange'))
  }

  const state = isGhost(pet) ? PLANS.ghost(numbers) : PLANS.draining(numbers)

  return { name: numbers.name, state }
}

const protectsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isCoinRiskShown, rng)
  if (!pet) return null

  const numbers = coinRiskOf(pet)
  const { options } = PLANS.protects

  return choiceQuestion({
    prompt: PLANS.protects.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'day',
    why: PLANS.protects.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

const spreadsZeroMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isCoinRiskShown, rng)
  if (!pet) return null

  const numbers = coinRiskOf(pet)

  return truthQuestion({
    prompt: PLANS.spreadsZero.prompt(numbers),
    opposite: PLANS.spreadsZero.opposite(numbers),
    rng,
    answer: false,
    why: PLANS.spreadsZero.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// Pick the plan, on the pet's own last 30 daily prices (pet.dailyPrices: popular coins and real
// wallets): $30 all on day 1, $1 a day or all on day 30, which got the most coins. Asked only
// when the best way is clearly ahead, so the printed counts point to one answer.
const PICK_PLAN_DAYS = 30
const PICK_PLAN_USD = 30
const PICK_PLAN_APART = 1.02

// A real coin's month from its daily prices, a sample coin's from its own days (`sampleMonth`).
const monthClosesOf = (pet) => {
  const isSample = Array.isArray(pet.sampleMonth) && pet.sampleMonth.length === PICK_PLAN_DAYS
  if (isSample) return pet.sampleMonth

  const days = pastDaysOf(pet)
  if (days.length < PICK_PLAN_DAYS) return null

  return [days[0].from, ...days.map((past) => past.to)].slice(-PICK_PLAN_DAYS)
}

const hasMonthCloses = (pet) => monthClosesOf(pet) !== null

export const pickPlanCoinsOf = (closes) => {
  const each = PICK_PLAN_USD / closes.length

  return {
    first: PICK_PLAN_USD / closes[0],
    daily: closes.reduce((sum, close) => sum + each / close, 0),
    last: PICK_PLAN_USD / closes.at(-1)
  }
}

const pickPlanMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price'), hasMonthCloses), rng)
  if (!pet) return null

  const closes = monthClosesOf(pet)
  const counts = pickPlanCoinsOf(closes)
  const [best, next] = Object.entries(counts).sort(([, a], [, b]) => b - a)
  if (best[1] < next[1] * PICK_PLAN_APART) return null

  const { options } = PLANS.pickPlan
  const shownCoins = Object.fromEntries(Object.entries(counts).map(([key, n]) => [key, coins(n)]))
  const numbers = {
    name: nameOf(pet),
    first: price(closes[0]),
    last: price(closes.at(-1)),
    low: price(Math.min(...closes)),
    high: price(Math.max(...closes))
  }

  return choiceQuestion({
    prompt: PLANS.pickPlan.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: best[0],
    why: PLANS.pickPlan.why(shownCoins),
    fact: { rule: 'pickPlan', mint: pet.address, closes, past: true },
    pet
  }, rng)
}

const PLANS_LESSON = {
  key: 'plans',
  unit: 2,
  words: PLANS,
  card: ['change24h', 'move24h'],
  teacher: teacherBy('move24h', 'most'),
  idea: (pet) => PLANS.idea({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }),
  makers: {
    bestWeek: bestWeekMaker,
    pickPlan: pickPlanMaker,
    drainingPools: conceptMaker({ words: PLANS.drainingPools, answer: 'nothing' }),
    planAverage: averageMaker({
      steps: [1, 0.5, 2, 0.8],
      words: PLANS.planAverage,
      wrong: ({ buys }) => [buys[0].price, buys[1].price]
    }),
    lowBuysMore: lowBuysMoreMaker,
    belowMiddle: averageTruthMaker({
      steps: [1, 0.5],
      words: PLANS.belowMiddle,
      statement: ({ average, middle }) => {
        return { rule: 'averageAbove', than: middle, answer: average > middle }
      }
    }),
    swingsMore: orPastDay(pickMaker({
      metric: 'move24h',
      best: 'most',
      words: PLANS.swingsMore,
      isUsable: both(isDrawnLive, hasMoved),
      lookOf: swingRank,
      lineOf: lineOfFace
    }), pastDayPick({ words: PLANS.pastSwingsMore, sizeOf: Math.abs, metric: 'daySwing' })),
    planCost: planCostMaker,
    bestDay: bestDayMaker,
    protects: protectsMaker,
    spreadsZero: spreadsZeroMaker
  }
}

// Unit 4: Selling well

const isHeld = both(isLive, hasNumber('value'))

// The Trims idea is about selling after a rise, so its teacher has risen.
const hasRisen = (pet) => numberOf(pet, 'change24h') > 0

// A bag's dollars as said before a sum (sumDollarsOf): every trim, swing and fee sum is worked
// out from this.
const bagDollarsOf = (pet) => sumDollarsOf(numberOf(pet, 'value'))

// A bag rounded to whole dollars says so once and never adds cents: "worth about $190".
// Under $10 it keeps its cents.
const holderNumbers = (pet, say = cents) => {
  const bag = bagDollarsOf(pet)
  const about = isRoundedFrom(numberOf(pet, 'value'), bag)

  return {
    name: nameOf(pet),
    value: about ? wholeDollars(bag) : say(bag),
    about,
    isOwn: pet.example !== true
  }
}

// A quarter of the bag as shown, and the rest as the bag minus that, so the two add up.
const quarterSplitOf = (value) => {
  const quarter = shownCents(value / 4)

  return { quarter, rest: shownCents(value - quarter) }
}

// A bag whose quarter is not on half a cent. There the quarter and the three quarters kept would
// both round up and add to more than the bag, so a player redoing either one gets a different
// number.
const isClearQuarter = (pet) => {
  const value = bagDollarsOf(pet)

  return Math.abs(quarterSplitOf(value).rest - shownCents(value * 0.75)) < 0.001
}

const isTrimmable = both(isHeld, isClearQuarter)

const quarterMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isTrimmable, rng)
  if (!pet) return null

  const value = bagDollarsOf(pet)
  const { quarter, rest } = quarterSplitOf(value)
  const say = dollarsFor([value, quarter, rest, value / 2])
  const options = numberChoice({ right: quarter, wrong: [value / 2, value], format: say })
  if (!options) return null

  const numbers = { ...holderNumbers(pet, say), quarter: say(quarter), rest: say(rest) }

  return choiceQuestion({
    prompt: TRIMS.quarter.prompt(numbers),
    options,
    answer: 'right',
    why: TRIMS.quarter.why(numbers),
    fact: { rule: 'scaled', metric: 'value', mint: pet.address, by: 0.25, shown: value },
    pet
  }, rng)
}

const keepMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('amount')), rng)
  if (!pet) return null

  const amount = shownCoins(numberOf(pet, 'amount'))
  const options = numberChoice({
    right: amount * 0.75,
    wrong: [amount * 0.25, amount],
    format: coins
  })

  if (!options) return null

  const numbers = { name: nameOf(pet), amount: coins(amount), kept: coins(amount * 0.75) }

  return choiceQuestion({
    prompt: TRIMS.keep.prompt(numbers),
    voice: TRIMS.keep.voice(numbers),
    options,
    answer: 'right',
    why: TRIMS.keep.why(numbers),
    fact: { rule: 'scaled', metric: 'amount', mint: pet.address, by: 0.75 },
    pet
  }, rng)
}

// A quarter trimmed, then the price moves by `move`: what was kept, what it became, and the
// total with the cash taken out, all from the bag as shown.
const trimNumbersOf = (pet, move) => {
  const value = bagDollarsOf(pet)
  const { quarter, rest: kept } = quarterSplitOf(value)
  const moved = shownCents(kept * move)
  const total = shownCents(moved + quarter)
  const untrimmed = shownCents(value * move)

  return { value, quarter, kept, moved, total, untrimmed }
}

const trimWordsOf = (pet, sums) => {
  const say = dollarsFor(Object.values(sums))

  return {
    ...holderNumbers(pet, say),
    kept: say(sums.kept),
    moved: say(sums.moved),
    quarter: say(sums.quarter),
    total: say(sums.total),
    untrimmed: say(sums.untrimmed)
  }
}

// Trim a quarter, then it doubles: is what you kept worth more than the bag was?
const keptDoublesMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isTrimmable, rng)
  if (!pet) return null

  const sums = trimNumbersOf(pet, 2)
  const numbers = trimWordsOf(pet, sums)

  return truthQuestion({
    prompt: TRIMS.doubles.prompt(numbers),
    opposite: TRIMS.doubles.opposite(numbers),
    rng,
    answer: sums.moved > sums.value,
    why: TRIMS.doubles.why(numbers),
    fact: {
      rule: 'trimThen',
      mint: pet.address,
      move: 2,
      cash: false,
      op: 'above',
      than: sums.value
    },
    pet
  })
}

// Trim a quarter, then the price moves by `move`: what do you end up with in all? The wrong
// options are the bag with no trim and what was kept without the cash taken out.
const trimTotalMaker = (move, words) => (pets, day, { rng }) => {
  const pet = onePet(pets, isTrimmable, rng)
  if (!pet) return null

  const sums = trimNumbersOf(pet, move)
  const wrong = [sums.untrimmed, sums.moved]
  const format = dollarsFor(Object.values(sums))
  const options = numberChoice({ right: sums.total, wrong, format })
  if (!options) return null

  const numbers = trimWordsOf(pet, sums)

  return choiceQuestion({
    prompt: words.prompt(numbers),
    options,
    answer: 'right',
    why: words.why(numbers),
    fact: { rule: 'trimTotal', mint: pet.address, move, shown: sums.value },
    pet
  }, rng)
}

const whatsLeftMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isHeld, rng)
  if (!pet) return null

  const value = bagDollarsOf(pet)
  const left = shownCents(value * 0.8)
  const say = dollarsFor([value, left])
  const numbers = { ...holderNumbers(pet, say), left: say(left) }

  // What was sold instead of what stays, 20 dollars taken off instead of 20%, 30% taken off.
  return sumChoiceQuestion({
    prompt: TRIMS.whatsLeft.prompt(numbers),
    right: left,
    mistakes: [shownCents(value * 0.2), value - 20, shownCents(value * 0.7)].filter(isPositive),
    format: say,
    why: TRIMS.whatsLeft.why(numbers),
    fact: { rule: 'scaled', metric: 'value', mint: pet.address, by: 0.8, shown: value },
    pet
  }, rng)
}

// Whether the pets of a pick all rose, all fell, or some of each.
const trendOf = (pets) => {
  const isRise = (pet) => numberOf(pet, 'change24h') > 0
  if (pets.every(isRise)) return 'up'

  return pets.some(isRise) ? 'mixed' : 'down'
}

const TRIMS_LESSON = {
  key: 'trims',
  unit: 4,
  words: TRIMS,
  card: ['change24h', 'move24h'],
  teacher: teacherBy('change24h', 'most', both(isHeld, hasRisen)),
  idea: (pet) => TRIMS.idea({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }),
  makers: {
    tradeOff: conceptMaker({ words: TRIMS.tradeOff, answer: 'both' }),
    quarter: quarterMaker,
    keep: keepMaker,
    doubles: keptDoublesMaker,
    halves: trimTotalMaker(0.5, TRIMS.halves),
    doublesCost: trimTotalMaker(2, TRIMS.doublesCost),
    roseMost: pickMaker({
      metric: 'change24h',
      best: 'most',
      words: TRIMS.roseMost,
      promptOf: (chosen) => TRIMS.roseMost.prompt({ trend: trendOf(chosen) }),
      isUsable: both(isDrawnLive, hasMoved),
      lookOf: faceRank,
      lineOf: lineOfFace
    }),
    whatsLeft: whatsLeftMaker
  }
}

// A coin in the wallet that can teach "too big": it moves, and it is not an egg.
const canTeachWallet = both(isLive, isHatched)

const isResting = (pet) => pet.resting === true

// A wallet for the "too big" lesson: the habitat's own held coins, else the sample wallet. The
// own wallet needs two coins, one of them able to teach. `coins` make the total, `askable` are
// the ones a question may be about: a resting pet still counts in the wallet, and in the sample
// wallet a resting stand-in (withResting) rests its example too.
const walletOf = (pets) => {
  const isPart = both(isAlive, hasNumber('value'))
  const own = pets.filter(isPart)
  const isOwn = own.length >= 2 && own.some(canTeachWallet)
  const coinsIn = isOwn ? own : EXAMPLE_PETS.filter(isPart)
  const total = coinsIn.reduce((sum, pet) => sum + numberOf(pet, 'value'), 0)
  const shareOf = (pet) => numberOf(pet, 'value') / total * 100
  const restingMints = new Set(pets.filter(isResting).map((pet) => pet.address))
  const isAwake = (pet) => !isResting(pet) && !restingMints.has(pet.address)
  const askable = coinsIn.filter(isAwake)

  return { coins: coinsIn, askable, total, shareOf, isOwn }
}

// The wallet's coins a question about a move may be about: a stablecoin or a staking token
// still counts in the wallet's total, but "if it falls by half" is not about them.
const moversOf = (wallet) => wallet.askable.filter(isLive)

// A coin's share of the wallet as a player works it out: its dollars over the wallet's, both as
// printed.
const shownShareOf = (wallet, pet) => {
  return shownUsd(numberOf(pet, 'value')) / shownUsd(wallet.total) * 100
}

const walletNumbers = (wallet, pet) => ({
  name: nameOf(pet),
  value: usd(numberOf(pet, 'value')),
  total: usd(wallet.total),
  share: percent(shownShareOf(wallet, pet)),
  isOwn: wallet.isOwn
})

const walletFact = (rule, wallet, pet, extra = {}) => ({
  rule,
  mint: pet.address,
  mints: wallet.coins.map((coin) => coin.address),
  ...extra
})

const walletShareGuess = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const pet = rng.pick(wallet.askable)
  if (!pet) return null

  const numbers = walletNumbers(wallet, pet)

  const share = shownShareOf(wallet, pet)

  return sumChoiceQuestion({
    prompt: TOO_BIG.guessShare.prompt(numbers),
    right: share,
    mistakes: shareMistakesOf(share),
    format: percent,
    apart: PERCENT_APART,
    why: TOO_BIG.guessShare.why(numbers),
    fact: walletFact('walletShare', wallet, pet, { by: 1 }),
    pet
  }, rng)
}

const biggestMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const chosen = apartPets(rng.shuffle(moversOf(wallet)), 'value', rng.next() < 0.5 ? 2 : 3)
  if (chosen.length < 2) return null

  const ranked = [...chosen].sort((a, b) => numberOf(b, 'value') - numberOf(a, 'value'))
  const lines = chosen.map((pet) => TOO_BIG.biggest.line(walletNumbers(wallet, pet)))

  return pickQuestion({
    prompt: TOO_BIG.biggest.prompt({ isOwn: wallet.isOwn }),
    pets: chosen,
    answer: ranked[0],
    why: TOO_BIG.biggest.why({ lines }),
    fact: { rule: 'most', metric: 'value' },
    noteOf: (pet) => TOO_BIG.biggest.note(walletNumbers(wallet, pet))
  })
}

const isNear = (value, line, gap) => Math.abs(value - line) < gap

const overHalfMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const isClear = (pet) => !isNear(wallet.shareOf(pet), 50, 5)
  const pet = rng.shuffle(wallet.askable).find(isClear)
  if (!pet) return null

  const numbers = walletNumbers(wallet, pet)

  return truthQuestion({
    prompt: TOO_BIG.overHalf.prompt(numbers),
    answer: shownShareOf(wallet, pet) > 50,
    why: TOO_BIG.overHalf.why(numbers),
    fact: walletFact('walletShareAbove', wallet, pet, { than: 50 }),
    pet
  })
}

// A coin from 5% of the wallet up, so its share and the sums on it read clearly. Below that a
// wallet's biggest part, the teacher, is often the only one left.
const PART_FROM = 5

const isBigPart = (wallet) => (coin) => wallet.shareOf(coin) >= PART_FROM

const fallsMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const pet = rng.shuffle(moversOf(wallet)).find(isBigPart(wallet))
  if (!pet) return null

  // The half is of the share as shown, so the sum on screen is exact: half of 10% is 5%.
  const share = shownPercent(shownShareOf(wallet, pet))
  const options = numberChoice({ right: share / 2, wrong: [50, share], format: percent })
  if (!options) return null

  const numbers = { ...walletNumbers(wallet, pet), share: percent(share), drop: percent(share / 2) }

  return choiceQuestion({
    prompt: TOO_BIG.falls.prompt(numbers),
    options,
    answer: 'right',
    why: TOO_BIG.falls.why(numbers),
    fact: walletFact('walletShare', wallet, pet, { by: 0.5, shown: true }),
    pet
  }, rng)
}

const walletDoublesMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const pet = rng.shuffle(moversOf(wallet)).find(isBigPart(wallet))
  if (!pet) return null

  const total = shownUsd(wallet.total)
  const value = shownUsd(numberOf(pet, 'value'))
  const sum = total + value
  const options = numberChoice({ right: sum, wrong: [total * 2, total], format: usd })
  if (!options) return null

  const numbers = { ...walletNumbers(wallet, pet), sum: usd(sum) }

  return choiceQuestion({
    prompt: TOO_BIG.doubles.prompt(numbers),
    options,
    answer: 'right',
    why: TOO_BIG.doubles.why(numbers),
    fact: walletFact('walletSum', wallet, pet, { shown: { total, value } }),
    pet
  }, rng)
}

const smallestMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const isClear = (pet) => !isNear(wallet.shareOf(pet), 1, 0.25)
  const bySize = (a, b) => wallet.shareOf(a) - wallet.shareOf(b)
  const pet = [...wallet.askable].sort(bySize).find(isClear)
  if (!pet) return null

  const numbers = walletNumbers(wallet, pet)

  return truthQuestion({
    prompt: TOO_BIG.smallest.prompt(numbers),
    opposite: TOO_BIG.smallest.opposite(numbers),
    rng,
    answer: shownShareOf(wallet, pet) < 1,
    why: TOO_BIG.smallest.why(numbers),
    fact: walletFact('walletShareBelow', wallet, pet, { than: 1 }),
    pet
  })
}

// The biggest part that moves: a stablecoin's share does not decide how the wallet does.
const biggestPartOf = (pets) => {
  const wallet = walletOf(pets)
  const bySize = (a, b) => wallet.shareOf(b) - wallet.shareOf(a)

  return wallet.coins.filter(canTeachWallet).sort(bySize)[0] ?? null
}

const TOO_BIG_LESSON = {
  key: 'tooBig',
  unit: 4,
  words: TOO_BIG,
  card: ['value'],
  teacher: biggestPartOf,
  idea: (pet, pets) => TOO_BIG.idea(walletNumbers(walletOf(pets), pet)),
  makers: {
    oneCoin: conceptMaker({ words: TOO_BIG.oneCoin, answer: 'most' }),
    guessShare: walletShareGuess,
    biggest: biggestMaker,
    overHalf: overHalfMaker,
    falls: fallsMaker,
    doubles: walletDoublesMaker,
    smallest: smallestMaker
  }
}

// A ghost whose last numbers are known, so its question can name them.
const isKnownGhost = both(isGhost, hasNumber('liquidity'), hasNumber('trades'))

const isBusy = (pet) => numberOf(pet, 'liquidity') >= 100_000 && numberOf(pet, 'trades') >= 100

const ghostNumbers = (pet) => ({
  name: nameOf(pet),
  usd: usd(numberOf(pet, 'liquidity')),
  trades: count(numberOf(pet, 'trades'))
})

const ghostTruthMaker = ({ words, answer, rule }) => (pets, day, { rng }) => {
  const pet = onePet(pets, isKnownGhost, rng)
  if (!pet) return null

  const numbers = ghostNumbers(pet)
  const { prompt, opposite, why } = words

  return truthQuestion({
    prompt: textOf(prompt, numbers),
    opposite: textOf(opposite, numbers),
    rng,
    answer,
    why: why(numbers),
    fact: { rule, mint: pet.address },
    pet
  })
}

const nobodyMaker = (pets, day, { rng }) => {
  const ghosts = poolsOf(pets, isKnownGhost, rng)
  const busy = poolsOf(pets, both(isLive, isBusy), rng)

  // A ghost and the busy pets from the same side: own with own, examples with examples.
  const sideOf = (side) => {
    const [ghost] = ghosts[side]

    return ghost && busy[side].length > 0 ? { ghost, pool: busy[side] } : null
  }

  const found = fromOneSide([0, 1], sideOf)
  if (!found) return null

  const { ghost, pool } = found

  const options = rng.shuffle([ghost, ...pool.slice(0, rng.next() < 0.5 ? 1 : 2)])
  const lines = options.map((pet) => GHOSTS.nobody.line(ghostNumbers(pet)))

  return pickQuestion({
    prompt: GHOSTS.nobody.prompt,
    pets: options,
    answer: ghost,
    why: withVerdict(GHOSTS.nobody, GHOSTS.nobody.why({ lines }), ghost),
    fact: { rule: 'onlyGhost' }
  })
}

const canYouSellMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, (pet) => isKnownGhost(pet) || both(isLive, isBusy)(pet), rng)
  if (!pet) return null

  const numbers = ghostNumbers(pet)
  const { options } = GHOSTS.canYouSell

  return choiceQuestion({
    prompt: GHOSTS.canYouSell.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: isGhost(pet) ? 'no' : 'yes',
    why: GHOSTS.canYouSell.why(numbers),
    fact: { rule: 'sellable', mint: pet.address },
    pet
  }, rng)
}

const SOL_MINT = 'So11111111111111111111111111111111111111112'

// SOL as a person writes a small amount: 4 significant digits, "0.01224".
const solText = (amount) => String(Number(amount.toPrecision(4)))

const isOwnGhost = (pet) => isGhost(pet) && pet.example !== true

const isAwake = (pet) => pet.resting !== true

const isSol = (pet) => pet.address === SOL_MINT && hasNumber('price')(pet)

// The wallet's own ghosts, laid to rest at once: the SOL deposits that come back, and what that
// is in dollars at SOL's price when the wallet holds SOL. Needs 2 ghosts or more. The habitat
// sends at most MAX_GHOSTS_SENT ghosts, so at that many the count may be short: no question.
// A resting ghost still counts, it just isn't the question's pet.
const restAllMaker = (pets, day, { rng }) => {
  const ghosts = pets.filter(isOwnGhost)
  const awake = ghosts.filter(isAwake)
  if (ghosts.length < 2 || ghosts.length >= MAX_GHOSTS_SENT || awake.length === 0) return null

  const ghost = rng.pick(awake)
  const deposit = Number(ACCOUNT_DEPOSIT_SOL)
  const total = Number(solText(ghosts.length * deposit))
  const options = numberChoice({
    right: total,
    wrong: [deposit, total * 10],
    format: (amount) => `${ solText(amount) } SOL`
  })

  if (!options) return null

  const sol = pets.find(isSol)
  const solPrice = sol ? shownPrice(numberOf(sol, 'price')) : null

  const numbers = {
    ghosts: count(ghosts.length),
    deposit: ACCOUNT_DEPOSIT_SOL,
    total: solText(total),
    solPrice: solPrice === null ? null : price(solPrice),
    dollars: solPrice === null ? null : cents(total * solPrice)
  }

  return choiceQuestion({
    prompt: GHOSTS.restAll.prompt(numbers),
    options,
    answer: 'right',
    why: GHOSTS.restAll.why(numbers),
    fact: { rule: 'restAll', mint: ghost.address, ghosts: ghosts.length },
    pet: ghost
  }, rng)
}

const GHOSTS_LESSON = {
  key: 'ghosts',
  unit: 4,
  words: GHOSTS,
  card: ['liquidity'],
  teacher: (pets, examples = EXAMPLE_PETS) => {
    return pets.find(isKnownGhost) ?? examples.find(isKnownGhost) ?? null
  },
  idea: (pet, pets, { ghosts, coins }) => GHOSTS.idea({ ...ghostNumbers(pet), ghosts, coins }),
  makers: {
    canSell: ghostTruthMaker({ words: GHOSTS.canSell, answer: false, rule: 'sellable' }),
    nobody: nobodyMaker,
    getBack: conceptMaker({ words: GHOSTS.getBack, answer: 'deposit' }),
    deadRule: ghostTruthMaker({ words: GHOSTS.deadRule, answer: true, rule: 'constant' }),
    canYouSell: canYouSellMaker,
    depositSize: conceptMaker({ words: GHOSTS.depositSize, answer: 'small' }),
    restAll: restAllMaker
  }
}

// Unit 5: Staying calm

// The rise that takes a coin back after a fall of `drop` percent (a negative number).
const riseBackOf = (drop) => -drop / (100 + drop) * 100

const hasFallen = (pet) => numberOf(pet, 'change24h') < 0

const isClearFall = (pet) => {
  const day = numberOf(pet, 'change24h')

  return day <= -3 && day >= -75
}

// The fall as shown, and the prices and the rise back worked out from it, so they agree.
const fallNumbers = (pet) => {
  const day = shownChange(numberOf(pet, 'change24h'))
  const now = shownPrice(numberOf(pet, 'price'))

  return {
    name: nameOf(pet),
    change: change(day),
    need: change(riseBackOf(day)),
    now: price(now),
    before: price(now / (1 + day / 100))
  }
}

const backUpMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasNumber('price'), hasMove, isClearFall)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  const need = riseBackOf(shownChange(numberOf(pet, 'change24h')))
  const numbers = fallNumbers(pet)

  const fall = -shownChange(numberOf(pet, 'change24h'))

  // The fall's own size as the rise, half of it, twice the rise.
  return sumChoiceQuestion({
    prompt: COMEBACKS.backUp.prompt(numbers),
    voice: COMEBACKS.backUp.voice(numbers),
    right: need,
    mistakes: [fall, fall / 2, need * 2],
    format: change,
    apart: PERCENT_APART,
    why: COMEBACKS.backUp.why(numbers),
    fact: { rule: 'riseBack', mint: pet.address },
    pet
  }, rng)
}

// The rise a coin needed after its worst day, from the fall as shown.
const pastBackUpMaker = (pets, day, { rng }) => {
  const pet = ownPetsOf(pets, hasClearWorstDay, rng)[0]
  if (!pet) return null

  const worst = worstDayOf(pet)
  const drop = shownChange(worst.change)
  const need = riseBackOf(drop)
  const numbers = worstNumbersOf(pet)

  // The fall's own size as the rise, half of it, twice the rise.
  return sumChoiceQuestion({
    prompt: COMEBACKS.pastBackUp.prompt(numbers),
    right: need,
    mistakes: [-drop, -drop / 2, need * 2],
    format: change,
    apart: PERCENT_APART,
    why: COMEBACKS.pastBackUp.why(numbers),
    fact: { rule: 'pastRiseBack', mint: pet.address, day: worst.day, past: true },
    pet
  }, rng)
}

const STATED_FALLS = [20, 25, 50, 75]

// A price from a cent up, so the sums on it read easily.
const hasReadablePrice = (pet) => numberOf(pet, 'price') >= 0.01

const isReadablyPriced = both(isLive, hasNumber('price'), hasReadablePrice)

const halfBackMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isReadablyPriced, rng)
  if (!pet) return null

  const fall = rng.pick(STATED_FALLS)
  const need = riseBackOf(-fall)
  const options = numberChoice({ right: need, wrong: [fall, need * 2], format: change })
  if (!options) return null

  const each = shownPrice(numberOf(pet, 'price'))

  const numbers = {
    name: nameOf(pet),
    price: price(each),
    fall: percent(fall),
    after: price(each * (1 - fall / 100)),
    need: change(need)
  }

  return choiceQuestion({
    prompt: COMEBACKS.halfBack.prompt(numbers),
    options,
    answer: 'right',
    why: COMEBACKS.halfBack.why(numbers),
    fact: { rule: 'riseBack', drop: -fall },
    pet
  }, rng)
}

// A fall and a rise: some pairs land back at the start, most do not.
const FALL_RISE = [[20, 20], [50, 50], [10, 10], [50, 100], [20, 25], [80, 400]]

const downUpMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isReadablyPriced, rng)
  if (!pet) return null

  // Each step from the price as shown. A pair that lands back at the start only when the
  // printed prices do too, so the why never shows a cent of drift.
  const each = shownPrice(numberOf(pet, 'price'))

  const sumsOf = ([fall, rise]) => {
    const low = shownPrice(each * (1 - fall / 100))
    const end = shownPrice(low * (1 + rise / 100))
    const isBack = Math.abs((1 - fall / 100) * (1 + rise / 100) - 1) < 1e-9

    return { fall, rise, low, end, isBack, isClear: isBack === (end === each) }
  }

  const sums = rng.shuffle(FALL_RISE).map(sumsOf).find((candidate) => candidate.isClear)
  if (!sums) return null

  const { fall, rise, low, end } = sums

  const numbers = {
    name: nameOf(pet),
    price: price(each),
    fall: percent(fall),
    rise: percent(rise),
    low: price(low),
    end: price(end)
  }

  return truthQuestion({
    prompt: COMEBACKS.downUp.prompt(numbers),
    answer: sums.isBack,
    why: COMEBACKS.downUp.why(numbers),
    fact: { rule: 'downUp', fall, rise },
    pet
  })
}

const SAME_FALL_RISE = [20, 30, 50]

const shortByMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isReadablyPriced, rng)
  if (!pet) return null

  const fall = rng.pick(SAME_FALL_RISE)
  const each = shownPrice(numberOf(pet, 'price'))
  const low = shownPrice(each * (1 - fall / 100))
  const end = shownPrice(low * (1 + fall / 100))
  const options = numberChoice({ right: end, wrong: [each, low], format: price })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    price: price(each),
    fall: percent(fall),
    low: price(low),
    end: price(end)
  }

  return choiceQuestion({
    prompt: COMEBACKS.shortBy.prompt(numbers),
    options,
    answer: 'right',
    why: COMEBACKS.shortBy.why(numbers),
    fact: { rule: 'downUpPrice', mint: pet.address, fall, rise: fall },
    pet
  }, rng)
}

const twoDaysMaker = (pets, day, { rng }) => {
  const isUsable = both(isLive, hasMove, isClearFall)
  const pet = onePet(pets, isUsable, rng)
  if (!pet) return null

  // The fall as shown, and the sums from it, so the screen adds up.
  const drop = shownChange(numberOf(pet, 'change24h'))
  const left = (1 + drop / 100) ** 2
  const below = (1 - left) * 100

  const numbers = {
    name: nameOf(pet),
    change: change(drop),
    left: percent(left * 100),
    below: percent(below),
    twice: percent(-drop * 2)
  }

  // Only when the real answer and the trap read differently.
  if (numbers.below === numbers.twice) return null

  // Twice the fall, the fall once, what is left instead of how far below.
  return sumChoiceQuestion({
    prompt: COMEBACKS.twoDays.prompt(numbers),
    right: below,
    mistakes: [-drop * 2, -drop, left * 100],
    format: percent,
    apart: PERCENT_APART,
    why: COMEBACKS.twoDays.why(numbers),
    fact: { rule: 'twoFalls', mint: pet.address, shown: drop },
    pet
  }, rng)
}

const COMEBACKS_LESSON = {
  key: 'comebacks',
  unit: 5,
  words: COMEBACKS,
  card: ['change24h', 'move24h'],
  teacher: teacherBy('change24h', 'least', both(isLive, hasFallen, hasNumber('price'))),
  idea: (pet) => COMEBACKS.idea(fallNumbers(pet)),
  makers: {
    whyMore: conceptMaker({ words: COMEBACKS.whyMore, answer: 'smaller' }),
    holdOn: conceptMaker({ words: COMEBACKS.holdOn, answer: 'both' }),
    backUp: orPastDay(backUpMaker, pastBackUpMaker),
    halfBack: halfBackMaker,
    downUp: downUpMaker,
    shortBy: shortByMaker,
    needsMost: orPastDay(pickMaker({
      metric: 'change24h',
      best: 'least',
      words: COMEBACKS.needsMost,
      isUsable: both(isDrawnLive, hasFallen, isClearFall, hasMoved),
      lookOf: faceRank,
      lineOf: (pet) => COMEBACKS.needsMost.line({ ...fallNumbers(pet), face: faceWordOf(pet) })
    }), pastWorstPick({ words: COMEBACKS.pastNeedsMost, rule: 'most', metric: 'worstFall' })),
    twoDays: twoDaysMaker
  }
}

const isClearSwing = (pet) => {
  const move = numberOf(pet, 'move24h')

  return move >= 5 && move <= 60
}

const afterSwingMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasMove, isClearSwing), rng)
  if (!pet) return null

  // The move as shown, so $50 and +12% of it is exactly $56.
  const day24 = shownChange(numberOf(pet, 'change24h'))
  const worth = 50 * (1 + day24 / 100)
  const options = numberChoice({ right: worth, wrong: [50, 50 * (1 - day24 / 100)], format: usd })
  if (!options) return null

  const numbers = { name: nameOf(pet), change: change(day24), worth: usd(worth) }

  return choiceQuestion({
    prompt: SWINGS.afterSwing.prompt(numbers),
    voice: SWINGS.afterSwing.voice(numbers),
    options,
    answer: 'right',
    why: SWINGS.afterSwing.why(numbers),
    fact: { rule: 'afterMove', mint: pet.address, usd: 50, shown: day24 },
    pet
  }, rng)
}

const bagNumbers = (pet) => {
  const value = bagDollarsOf(pet)
  const say = dollarsFor([value, value / 10])

  return { name: nameOf(pet), value: say(value), tenth: say(value / 10) }
}

const guessDollarsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isHeld, hasMove, isClearSwing), rng)
  if (!pet) return null

  const value = bagDollarsOf(pet)
  const day24 = shownChange(numberOf(pet, 'change24h'))
  const before = resultDollarsOf(value / (1 + day24 / 100), value)
  const moved = shownCents(Math.abs(value - before))
  const say = dollarsFor([value, before, moved])

  const numbers = {
    name: nameOf(pet),
    isOwn: pet.example !== true,
    about: isRoundedFrom(numberOf(pet, 'value'), value),
    value: say(value),
    change: change(day24),
    before: say(before),
    moved: say(moved)
  }

  // The move taken from today's value instead of yesterday's, and yesterday's value itself.
  const fromToday = shownCents(value * Math.abs(day24) / 100)

  return sumChoiceQuestion({
    prompt: SWINGS.guessDollars.prompt(numbers),
    right: moved,
    mistakes: [fromToday, before, moved * 2],
    format: say,
    why: SWINGS.guessDollars.why(numbers),
    fact: { rule: 'swingDollars', mint: pet.address, shown: value },
    pet
  }, rng)
}

const sameSwingMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasMove, isClearSwing), rng)
  if (!pet) return null

  // The move as shown, so +28% is $28 on $100 and $280 on $1,000.
  const move = Math.abs(shownChange(numberOf(pet, 'change24h')))

  const numbers = {
    name: nameOf(pet),
    change: change(numberOf(pet, 'change24h')),
    small: usd(move),
    big: usd(move * 10)
  }

  return truthQuestion({
    prompt: SWINGS.sameSwing.prompt(numbers),
    opposite: SWINGS.sameSwing.opposite(numbers),
    rng,
    answer: true,
    why: SWINGS.sameSwing.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

const tomorrowMaker = ({ words, isUsable }) => (pets, day, { rng }) => {
  const pet = onePet(pets, both(isUsable, hasMove), rng)
  if (!pet) return null

  const numbers = { name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }
  const { options } = words

  return choiceQuestion({
    prompt: words.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'nothing',
    why: words.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

// The smallest wallet move worth asking about, in %: under it the answer prints as 0%.
const WALLET_MOVE_FROM = 0.15

// A held coin's day moves the whole wallet by its share of it: 16% of the wallet at -1.8% is
// -0.3% of the wallet. Every step from the numbers as printed.
const walletMoveMaker = (pets, day, { rng }) => {
  const wallet = walletOf(pets)
  const moveOf = (pet) => {
    const share = shownPercent(shownShareOf(wallet, pet))

    return { share, day: shownChange(numberOf(pet, 'change24h')) }
  }

  const isClearMove = (pet) => {
    const { share, day: move } = moveOf(pet)

    return Math.abs(share * move / 100) >= WALLET_MOVE_FROM
  }

  const pet = rng.shuffle(moversOf(wallet)).find(both(hasMove, isClearMove))
  if (!pet) return null

  const { share, day: move } = moveOf(pet)
  const result = share * move / 100
  const options = numberChoice({ right: result, wrong: [move, result * 10], format: change })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    isOwn: wallet.isOwn,
    share: percent(share),
    part: String(Number((share / 100).toPrecision(6))),
    change: change(move),
    result: change(result)
  }

  return choiceQuestion({
    prompt: SWINGS.walletMove.prompt(numbers),
    options,
    answer: 'right',
    why: SWINGS.walletMove.why(numbers),
    fact: walletFact('walletMove', wallet, pet, { share, move }),
    pet
  }, rng)
}

const SWINGS_LESSON = {
  key: 'swings',
  unit: 5,
  words: SWINGS,
  card: ['change24h', 'move24h'],
  teacher: teacherBy('move24h', 'most'),
  idea: (pet) => SWINGS.idea({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) }),
  makers: {
    chartSwing: chartMaker({ words: SWINGS.chartSwing, kind: 'swing' }),
    afterSwing: afterSwingMaker,
    swungMore: pickMaker({
      metric: 'move24h',
      best: 'most',
      words: SWINGS.swungMore,
      isUsable: both(isDrawnLive, hasMoved),
      lookOf: swingRank,
      lineOf: lineOfFace
    }),
    biggerBag: pickMaker({
      metric: 'value',
      best: 'most',
      words: SWINGS.biggerBag,
      noteOf: (pet) => SWINGS.biggerBag.note(bagNumbers(pet)),
      lineOf: (pet) => SWINGS.biggerBag.line(bagNumbers(pet))
    }),
    guessDollars: guessDollarsMaker,
    walletMove: walletMoveMaker,
    sameSwing: sameSwingMaker,
    tomorrow: tomorrowMaker({ words: SWINGS.tomorrow, isUsable: both(isLive, isClearSwing) })
  }
}

const hasRisenClearly = (pet) => {
  const day = numberOf(pet, 'change24h')

  return day >= 5 && day <= 300
}

// Yesterday's and today's easy prices, and the share fewer coins the same dollars buy, from
// their ratio as printed: $0.30 ÷ $0.45 = 0.67, so 33% fewer.
const riseSumsOf = (pet, asksShare = false) => {
  const prices = mealPricesOf(pet, shownChange(numberOf(pet, 'change24h')), asksShare)

  return { ...prices, fewer: clean((1 - prices.ratio) * 100) }
}

// The share fewer after the rise as shown, for lines that print no prices to work it out from.
const fewerAfterRiseOf = (pet) => {
  const rise = shownChange(numberOf(pet, 'change24h'))

  return (1 - 1 / (1 + rise / 100)) * 100
}

const riseNumbers = (pet, asksShare = false) => {
  const { now, before, ratio, fewer } = riseSumsOf(pet, asksShare)

  return {
    name: nameOf(pet),
    change: change(shownChange(numberOf(pet, 'change24h'))),
    fewer: percent(fewer),
    now: price(now),
    before: price(before),
    ratio: ratio.toFixed(RATIO_DECIMALS)
  }
}

const isRiser = both(isLive, hasNumber('price'), hasMove, hasRisenClearly)

// The share fewer coins after a rise as a sum's options: the rise itself, the share still
// bought instead of the share fewer, half the rise.
const fewerCoinsSumOf = ({ ratio, fewer, realRatio }, rise) => ({
  right: fewer,
  mistakes: [rise, ratio * 100, rise / 2],
  format: percent,
  apart: PERCENT_APART,
  near: [ratioShareOf(realRatio)]
})

const fewerCoinsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isRiser, hasAgreeingPrices), rng)
  if (!pet) return null

  const numbers = riseNumbers(pet, true)
  const sums = riseSumsOf(pet, true)
  const rise = shownChange(numberOf(pet, 'change24h'))

  return sumChoiceQuestion({
    prompt: CHASING.fewerCoins.prompt(numbers),
    voice: CHASING.fewerCoins.voice(numbers),
    ...fewerCoinsSumOf(sums, rise),
    why: CHASING.fewerCoins.why(numbers),
    fact: { rule: 'fewerCoins', mint: pet.address, coins: [1, sums.ratio] },
    pet
  }, rng)
}

// The coins $10 bought after a coin's best day of the last 30, from its prices that day.
const pastFewerCoinsMaker = (pets, day, { rng }) => {
  const isUsable = (pet) => hasClearBestDay(pet) && pastPricesOf(bestDayOf(pet), true).agrees
  const pet = ownPetsOf(pets, isUsable, rng)[0]
  if (!pet) return null

  const best = bestDayOf(pet)
  const prices = pastPricesOf(best, true)
  const sums = { ...prices, fewer: clean((1 - prices.ratio) * 100) }

  const numbers = {
    name: nameOf(pet),
    date: dateOf(best),
    before: price(prices.before),
    now: price(prices.now),
    ratio: prices.ratio.toFixed(RATIO_DECIMALS),
    fewer: percent(sums.fewer)
  }

  return sumChoiceQuestion({
    prompt: CHASING.pastFewerCoins.prompt(numbers),
    ...fewerCoinsSumOf(sums, shownChange(best.change)),
    why: CHASING.pastFewerCoins.why(numbers),
    fact: {
      rule: 'pastFewerCoins',
      mint: pet.address,
      day: best.day,
      past: true,
      coins: [1, prices.ratio]
    },
    pet
  }, rng)
}

const doubledPriceMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const each = easyPrice(numberOf(pet, 'price'))
  const count = roundCountAt(each)
  const dollars = clean(each * count)
  const double = clean(each * 2)
  const right = clean(count / 2)
  const options = numberChoice({ right, wrong: [count, clean(count * 2)], format: coins })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    usd: cents(dollars),
    price: price(each),
    double: price(double),
    coins: coins(right),
    coinsBefore: coins(count)
  }

  return choiceQuestion({
    prompt: CHASING.doubled.prompt(numbers),
    options,
    answer: 'right',
    why: CHASING.doubled.why(numbers),
    fact: { rule: 'coins', mint: pet.address, buys: [{ usd: dollars, price: double }] },
    pet
  }, rng)
}

// A pet after a jump: its face is dancing.
const isJumpFull = (pet) => pet.mood === 'ecstatic'

const whyFullMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isDrawnLive, isRiser, isJumpFull), rng)
  if (!pet) return null

  // The share fewer from the rise as shown: the why gives no prices to work it out from.
  const numbers = { ...riseNumbers(pet), fewer: percent(fewerAfterRiseOf(pet)) }
  const { options } = CHASING.whyFull

  return choiceQuestion({
    prompt: CHASING.whyFull.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'fewer',
    why: CHASING.whyFull.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  }, rng)
}

const riseTomorrowMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isRiser, rng)
  if (!pet) return null

  const numbers = riseNumbers(pet)

  return truthQuestion({
    prompt: CHASING.tomorrow.prompt(numbers),
    opposite: CHASING.tomorrow.opposite(numbers),
    rng,
    answer: false,
    why: CHASING.tomorrow.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// A coin's best day said nothing for sure about the day after: always false. The why shows what
// the next day did, when it is over.
const pastTomorrowMaker = (pets, day, { rng }) => {
  const pet = ownPetsOf(pets, hasClearBestDay, rng)[0]
  if (!pet) return null

  const best = bestDayOf(pet)
  const after = dayAfterOf(pet, best)

  const numbers = {
    name: nameOf(pet),
    date: dateOf(best),
    change: change(shownChange(best.change)),
    next: after ? change(after.change) : null,
    nextDate: after ? dateOf(after) : null
  }

  return truthQuestion({
    prompt: CHASING.pastTomorrow.prompt(numbers),
    opposite: CHASING.pastTomorrow.opposite(numbers),
    rng,
    answer: false,
    why: CHASING.pastTomorrow.why(numbers),
    fact: { rule: 'pastNextDay', mint: pet.address, day: best.day, past: true },
    pet
  })
}

const coinsNowMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isRiser, rng)
  if (!pet) return null

  const { now, before } = riseSumsOf(pet)
  const count = roundCountAt(now)
  const dollars = clean(now * count)
  const coinsBefore = dollars / before
  const options = numberChoice({ right: count, wrong: [coinsBefore, count * 2], format: coins })
  if (!options) return null

  const numbers = {
    ...riseNumbers(pet),
    usd: cents(dollars),
    coinsBefore: coins(coinsBefore),
    coinsNow: coins(count)
  }

  return choiceQuestion({
    prompt: CHASING.coinsNow.prompt(numbers),
    options,
    answer: 'right',
    why: CHASING.coinsNow.why(numbers),
    fact: { rule: 'coins', mint: pet.address, buys: [{ usd: dollars, price: now }] },
    pet
  }, rng)
}

const CHASING_LESSON = {
  key: 'chasing',
  unit: 5,
  words: CHASING,
  card: ['change24h', 'move24h', 'price'],
  teacher: teacherBy('change24h', 'most', isRiser),
  idea: (pet) => CHASING.idea({ ...riseNumbers(pet), fewer: percent(fewerAfterRiseOf(pet)) }),
  makers: {
    bigRise: conceptMaker({ words: CHASING.bigRise, answer: 'fewer' }),
    planNoChase: conceptMaker({ words: CHASING.planNoChase, answer: 'both' }),
    fewerCoins: orPastDay(fewerCoinsMaker, pastFewerCoinsMaker),
    doubled: doubledPriceMaker,
    whyFull: whyFullMaker,
    tomorrow: orPastDay(riseTomorrowMaker, pastTomorrowMaker),
    fewestCoins: pickMaker({
      metric: 'change24h',
      best: 'most',
      words: CHASING.fewestCoins,
      isUsable: both(isDrawnLive, hasRisenClearly, hasMoved),
      lookOf: faceRank,
      lineOf: lineOfFace
    }),
    coinsNow: coinsNowMaker
  }
}

// Unit 6: Costs and traps

// A held bag with its pools known and big enough next to them (half a percent or more) for its
// slip to show in the numbers.
const isBigNextToPools = (pet) => numberOf(pet, 'bag') >= 0.5

const isSellable = both(
  isHeld,
  hasNumber('bag'),
  hasNumber('listed'),
  hasNumber('liquidity'),
  isBigNextToPools
)

// A sale of the bag, every step from the numbers as printed: the bag's share of the pools from
// its listed dollars and theirs, the share it fetches from that, and the dollars from those.
const slipSumsOf = (pet) => {
  const listed = shownUsd(numberOf(pet, 'listed'))
  const liquidity = shownUsd(numberOf(pet, 'liquidity'))
  const bag = shownPercent(listed / liquidity * 100)
  const fetches = shownPercent(fetchShareOf(bag / 100) * 100)

  return { listed, liquidity, bag, fetches, fetch: aboutDollarsOf(listed * fetches / 100) }
}

const slipNumbers = (pet) => {
  const { listed, liquidity, bag, fetches, fetch } = slipSumsOf(pet)

  return {
    name: nameOf(pet),
    isOwn: pet.example !== true,
    bag: percent(bag),
    listed: usd(listed),
    usd: usd(liquidity),
    fetch: dollarsFor([fetch])(fetch),
    fetches: percent(fetches)
  }
}

const fetchListedMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isSellable, rng)
  if (!pet) return null

  const numbers = slipNumbers(pet)

  return truthQuestion({
    prompt: SLIPPAGE.fetchListed.prompt(numbers),
    opposite: SLIPPAGE.fetchListed.opposite(numbers),
    rng,
    answer: false,
    why: SLIPPAGE.fetchListed.why(numbers),
    fact: { rule: 'fetchesListed', mint: pet.address },
    pet
  })
}

const fetchGuessMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isSellable, rng)
  if (!pet) return null

  const { listed, bag, fetch: fetched } = slipSumsOf(pet)

  // The listed value in full, and the bag's share of the pools taken off it once and twice.
  const lessBag = (times) => aboutDollarsOf(listed * (1 - times * bag / 100))

  return sumChoiceQuestion({
    prompt: SLIPPAGE.fetchGuess.prompt(slipNumbers(pet)),
    right: fetched,
    mistakes: [listed, lessBag(1), lessBag(2)],
    format: dollarsFor([fetched]),
    why: SLIPPAGE.fetchGuess.why(slipNumbers(pet)),
    fact: { rule: 'fetches', mint: pet.address },
    pet
  }, rng)
}

const shareOfPoolsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, isSellable, rng)
  if (!pet) return null

  const { bag } = slipSumsOf(pet)
  const options = numberChoice({ right: bag, wrong: [bag / 2, bag * 2], format: percent })
  if (!options) return null

  const numbers = slipNumbers(pet)

  return choiceQuestion({
    prompt: SLIPPAGE.shareOfPools.prompt(numbers),
    options,
    answer: 'right',
    why: SLIPPAGE.shareOfPools.why(numbers),
    fact: { rule: 'value', metric: 'bag', mint: pet.address },
    pet
  }, rng)
}

const SALE_SIZES = [1, 10, 25, 50]

const hasLiquidity = (pet) => numberOf(pet, 'liquidity') >= 1000

const slipShareMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('liquidity'), hasLiquidity), rng)
  if (!pet) return null

  const share = rng.pick(SALE_SIZES)
  const liquidity = shownUsd(numberOf(pet, 'liquidity'))
  const less = (1 - fetchShareOf(share / 100)) * 100
  const wrong = [less / 4, Math.min(less * 2.5, 90)]
  const options = numberChoice({ right: less, wrong, format: percent })
  if (!options) return null

  const numbers = {
    name: nameOf(pet),
    usd: usd(liquidity),
    sale: usd(liquidity * share / 100),
    share: percent(share),
    less: percent(less)
  }

  return choiceQuestion({
    prompt: SLIPPAGE.slipShare.prompt(numbers),
    options,
    answer: 'right',
    why: SLIPPAGE.slipShare.why(numbers),
    fact: { rule: 'slip', share },
    pet
  }, rng)
}

const bigSaleMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('liquidity'), hasLiquidity), rng)
  if (!pet) return null

  const liquidity = shownUsd(numberOf(pet, 'liquidity'))

  const numbers = {
    name: nameOf(pet),
    usd: usd(liquidity),
    big: usd(liquidity / 10),
    small: usd(liquidity / 100)
  }

  return truthQuestion({
    prompt: SLIPPAGE.sameSale.prompt(numbers),
    opposite: SLIPPAGE.sameSale.opposite(numbers),
    rng,
    answer: true,
    why: SLIPPAGE.sameSale.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// The first coin of this kind in the wallet's pen ('copycat' or 'stuck'), or null. A copycat
// needs the real coin's ticker (`of`) to say what it copies.
const penEntryIn = (pen = [], kind) => {
  const isKind = (entry) => entry.kind === kind && (kind !== 'copycat' || Boolean(entry.of))

  return pen.find(isKind) ?? null
}

const SLIPPAGE_LESSON = {
  key: 'slippage',
  unit: 6,
  words: SLIPPAGE,
  card: ['bag'],
  teacher: teacherBy('bag', 'most', isSellable),
  idea: (pet, pets, { pen }) => {
    return SLIPPAGE.idea({ ...slipNumbers(pet), stuck: penEntryIn(pen, 'stuck') })
  },
  makers: {
    splitSale: conceptMaker({ words: SLIPPAGE.splitSale, answer: 'both' }),
    fetchListed: fetchListedMaker,
    fetchGuess: fetchGuessMaker,
    biggerSale: pickMaker({
      metric: 'bag',
      best: 'most',
      words: SLIPPAGE.biggerSale,
      isUsable: isSellable,
      noteOf: (pet) => SLIPPAGE.biggerSale.note(slipNumbers(pet)),
      lineOf: (pet) => SLIPPAGE.biggerSale.line(slipNumbers(pet))
    }),
    shareOfPools: shareOfPoolsMaker,
    slipShare: slipShareMaker,
    sameSale: bigSaleMaker,
    closest: pickMaker({
      metric: 'liquidity',
      best: 'most',
      words: SLIPPAGE.closest,
      noteOf: (pet) => SLIPPAGE.closest.note({ usd: usd(numberOf(pet, 'liquidity')) }),
      lineOf: (pet) => {
        return SLIPPAGE.closest.line({ name: nameOf(pet), usd: usd(numberOf(pet, 'liquidity')) })
      }
    })
  }
}

// Example fee rates, said in every question, so nothing is claimed about a real pool. Each one
// reads exactly as a percent.
const FEE_RATES = [0.3, 0.5, 1]

// Bags big enough that the fees read clearly in cents.
const isFeeSized = (pet) => numberOf(pet, 'value') >= 20

// One fee on the bag as shown, to the cent, and the two fees of a round trip as twice that.
const feeSumsOf = (pet, rate) => {
  const value = bagDollarsOf(pet)
  const fee = shownCents(value * rate / 100)

  return { value, fee, fees: fee * 2 }
}

const feeNumbers = (pet, rate) => {
  const { value, fee, fees } = feeSumsOf(pet, rate)

  return {
    name: nameOf(pet),
    value: dollarsFor([value])(value),
    rate: percent(rate),
    fee: cents(fee),
    fees: cents(fees)
  }
}

// A bag whose two fees come to the same cents either way a player works them out: one fee
// doubled, or the two rates at once. A fee on half a cent would round apart.
const isCleanTrip = (rate) => (pet) => {
  const { value, fees } = feeSumsOf(pet, rate)

  return Math.abs(fees - shownCents(value * rate * 2 / 100)) < 0.001
}

const roundTripMaker = (pets, day, { rng }) => {
  const rate = rng.pick(FEE_RATES)
  const pet = onePet(pets, both(isHeld, isFeeSized, isCleanTrip(rate)), rng)
  if (!pet) return null

  const { value, fee, fees } = feeSumsOf(pet, rate)
  const options = numberChoice({ right: fees, wrong: [fee, fee * 20], format: cents })
  if (!options) return null

  const numbers = feeNumbers(pet, rate)

  return choiceQuestion({
    prompt: FEES.roundTrip.prompt(numbers),
    options,
    answer: 'right',
    why: FEES.roundTrip.why(numbers),
    fact: { rule: 'fees', mint: pet.address, rate, swaps: 2, shown: value },
    pet
  }, rng)
}

const TRIPS = [5, 10, 20]

const feeShareOf = ({ rate, swaps }) => (1 - (1 - rate / 100) ** swaps) * 100

// The fee share's slider runs from 0 to a little past the plain sum of the fees (rate times
// swaps, the usual slip), to the next 5: a true 4.9% on a slider to 50% started at 50.
const feeRangeOf = ({ rate, swaps }) => {
  const max = Math.min(100, Math.max(10, Math.ceil(rate * swaps * 1.5 / 5) * 5))

  return { min: 0, max, step: 1, unit: '%' }
}

const tenTripsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const rate = rng.pick(FEE_RATES)
  const trips = rng.pick(TRIPS)

  // A whole percent, as the slider shows them: "about 10%", never a 9.5% no stop can reach.
  const share = Math.round(feeShareOf({ rate, swaps: trips * 2 }))

  const numbers = {
    name: nameOf(pet),
    trips: count(trips),
    swaps: count(trips * 2),
    rate: percent(rate),
    share: percent(share)
  }

  return guessQuestion({
    prompt: FEES.tenTrips.prompt(numbers),
    range: feeRangeOf({ rate, swaps: trips * 2 }),
    answer: share,
    within: Math.max(1, share / 10),
    why: FEES.tenTrips.why(numbers),
    fact: { rule: 'feeShare', rate, swaps: trips * 2 },
    pet
  })
}

const freeTradeMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasNumber('price')), rng)
  if (!pet) return null

  const numbers = { name: nameOf(pet), rate: percent(rng.pick(FEE_RATES)) }

  return truthQuestion({
    prompt: FEES.freeTrade.prompt(numbers),
    opposite: FEES.freeTrade.opposite(numbers),
    rng,
    answer: false,
    why: FEES.freeTrade.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// Sets of trades whose fees are clearly apart, so one costs the most.
const TRADE_SETS = [
  [{ trades: 1, usd: 1000 }, { trades: 20, usd: 100 }, { trades: 5, usd: 50 }],
  [{ trades: 2, usd: 500 }, { trades: 50, usd: 10 }, { trades: 10, usd: 20 }],
  [{ trades: 30, usd: 50 }, { trades: 1, usd: 1000 }, { trades: 4, usd: 100 }]
]

const mostFeesMaker = (pets, day, { rng }) => {
  const rate = rng.pick(FEE_RATES)
  const set = TRADE_SETS[Math.floor(rng.next() * TRADE_SETS.length)]

  const rows = set.map((row, index) => ({
    key: `trades${ index + 1 }`,
    ...row,
    text: FEES.mostFees.option({ trades: count(row.trades), usd: usd(row.usd) })
  }))

  const feesOf = (row) => row.trades * row.usd * rate / 100
  const most = [...rows].sort((a, b) => feesOf(b) - feesOf(a))[0]

  const lines = rows.map((row) => {
    const numbers = { trades: count(row.trades), usd: usd(row.usd), fees: usd(feesOf(row)) }

    return FEES.mostFees.line(numbers)
  })

  return choiceQuestion({
    prompt: FEES.mostFees.prompt({ rate: percent(rate) }),
    options: rows.map(({ key, text }) => ({ key, text })),
    answer: most.key,
    why: FEES.mostFees.why({ lines }),
    fact: {
      rule: 'mostFees',
      rate,
      rows: rows.map(({ key, trades, usd }) => ({ key, trades, usd }))
    }
  }, rng)
}

const feeDollarsMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isHeld, isFeeSized), rng)
  if (!pet) return null

  const rate = rng.pick(FEE_RATES)
  const { value, fee } = feeSumsOf(pet, rate)

  // A decimal off either way, and the fee for both ways of a round trip.
  return sumChoiceQuestion({
    prompt: FEES.feeDollars.prompt(feeNumbers(pet, rate)),
    right: fee,
    mistakes: [shownCents(fee * 10), shownCents(fee / 10), fee * 2],
    format: cents,
    why: FEES.feeDollars.why(feeNumbers(pet, rate)),
    fact: { rule: 'fees', mint: pet.address, rate, swaps: 1, shown: value },
    pet
  }, rng)
}

const shareNotDollarsMaker = (pets, day, { rng }) => {
  const rate = rng.pick(FEE_RATES)
  const numbers = {
    rate: percent(rate),
    small: cents(10 * rate / 100),
    big: cents(1000 * rate / 100)
  }

  const options = FEES.shareNotDollars.options(numbers)

  return choiceQuestion({
    prompt: FEES.shareNotDollars.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'share',
    why: FEES.shareNotDollars.why(numbers),
    fact: { rule: 'constant' }
  }, rng)
}

// The idea card's fee, on both swaps of the round trip at once: the bag times 0.6%.
const IDEA_FEE_RATE = 0.3

const FEES_LESSON = {
  key: 'fees',
  unit: 6,
  words: FEES,
  card: ['value'],
  teacher: teacherBy('value', 'most', both(isHeld, isFeeSized)),
  idea: (pet) => {
    const value = bagDollarsOf(pet)
    const fees = shownCents(value * IDEA_FEE_RATE * 2 / 100)
    const say = dollarsFor([value, fees])

    return FEES.idea({ name: nameOf(pet), value: say(value), fees: say(fees) })
  },
  makers: {
    tradeOften: conceptMaker({ words: FEES.tradeOften, answer: 'every' }),
    roundTrip: roundTripMaker,
    tenTrips: tenTripsMaker,
    freeTrade: freeTradeMaker,
    mostFees: mostFeesMaker,
    feeDollars: feeDollarsMaker,
    shareNotDollars: shareNotDollarsMaker
  }
}

// The checks a new coin has from its first day.
const hasFirstDayChecks = both(
  isLive,
  hasNumber('liquidity'),
  hasNumber('topHolders'),
  hasNumber('mintAuthority')
)

const checkNumbers = (pet) => ({
  name: nameOf(pet),
  usd: usd(numberOf(pet, 'liquidity')),
  share: percent(numberOf(pet, 'topHolders')),
  mint: numberOf(pet, 'mintAuthority')
})

// The youngest pet in the wallet teaches it: held the shortest time.
const STAGES_YOUNG_FIRST = ['baby', 'kid', 'adult', 'elder']

const newCoinsTeacher = (pets, examples = EXAMPLE_PETS) => {
  const usable = both(hasFirstDayChecks, isHatched)
  const byAge = (a, b) => STAGES_YOUNG_FIRST.indexOf(a.stage) - STAGES_YOUNG_FIRST.indexOf(b.stage)

  return pets.filter(usable).sort(byAge)[0] ?? examples.filter(usable).sort(byAge)[0] ?? null
}

const isEgg = (pet) => pet.stage === 'egg'

// Only the habitat's own pets: an egg is how long this wallet has held a coin.
const newestMaker = (pets, day, { rng }) => {
  const isPriced = hasNumber('price')
  const egg = rng.shuffle(pets.filter(both(isLive, isEgg, isPriced)))[0]
  const others = rng.shuffle(pets.filter(both(isDrawnLive, isPriced)))
  if (!egg || others.length === 0) return null

  const options = rng.shuffle([egg, ...others.slice(0, rng.next() < 0.5 ? 1 : 2)])
  const lineOf = (pet) => NEW_COINS.newest.line({ name: nameOf(pet), isEgg: isEgg(pet) })

  return pickQuestion({
    prompt: NEW_COINS.newest.prompt,
    pets: options,
    answer: egg,
    why: NEW_COINS.newest.why({ lines: options.map(lineOf) }),
    fact: { rule: 'onlyEgg' }
  })
}

const noChartMaker = (pets, day, { rng }) => truthQuestion({
  prompt: NEW_COINS.noChart.prompt,
  opposite: NEW_COINS.noChart.opposite,
  rng,
  answer: false,
  why: NEW_COINS.noChart.why(),
  fact: { rule: 'constant' }
})

const priceSaysLittleMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(hasFirstDayChecks, hasRisen, hasMoved), rng)
  if (!pet) return null

  const numbers = { ...checkNumbers(pet), change: change(numberOf(pet, 'change24h')) }

  return truthQuestion({
    prompt: NEW_COINS.priceSaysLittle.prompt(numbers),
    opposite: NEW_COINS.priceSaysLittle.opposite(numbers),
    rng,
    answer: false,
    why: NEW_COINS.priceSaysLittle.why(numbers),
    fact: { rule: 'constant', mint: pet.address },
    pet
  })
}

// A made-up copycat's pools, when the wallet has no two coins with one ticker.
const COPYCAT_POOLS_USD = 3000

const hasPools = both(isAlive, hasNumber('liquidity'))

// Two coins of the wallet with the same ticker, the richer pools first, or null.
const twinsIn = (pets) => {
  const bySymbol = Map.groupBy(pets.filter(hasPools), (pet) => pet.symbol)
  const twins = [...bySymbol.values()].find((group) => group.length >= 2)
  const byPools = (a, b) => numberOf(b, 'liquidity') - numberOf(a, 'liquidity')

  return twins ? [...twins].sort(byPools).slice(0, 2) : null
}

const sameTickerNumbers = (pets, rng) => {
  const twins = twinsIn(pets)
  if (twins) {
    const [one, other] = twins.map((pet) => usd(numberOf(pet, 'liquidity')))

    return { pet: null, twins: true, name: nameOf(twins[0]), one, other }
  }

  const isRich = (pet) => numberOf(pet, 'liquidity') > COPYCAT_POOLS_USD * 10
  const pet = poolOf(pets, both(hasPools, isRich), rng)[0]
  if (!pet) return null

  const one = usd(numberOf(pet, 'liquidity'))

  const other = usd(COPYCAT_POOLS_USD)

  return { pet, twins: false, name: nameOf(pet), one, other, isOwn: pet.example !== true }
}

// The ticker is not the coin: the address and the pools are.
const sameTickerMaker = (pets, day, { rng }) => {
  const numbers = sameTickerNumbers(pets, rng)
  if (!numbers) return null

  const words = NEW_COINS.sameTicker
  const prompt = numbers.twins ? words.prompt(numbers) : words.copyPrompt(numbers)

  return choiceQuestion({
    prompt,
    options: Object.entries(words.options).map(([key, text]) => ({ key, text })),
    answer: 'address',
    why: words.why(numbers),
    fact: { rule: 'constant' },
    pet: numbers.pet
  }, rng)
}

const mintMeansMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isAlive, hasNumber('mintAuthority')), rng)
  if (!pet) return null

  const isSet = numberOf(pet, 'mintAuthority')
  const numbers = { name: nameOf(pet), isSet }
  const { options } = NEW_COINS.mintMeans

  return choiceQuestion({
    prompt: NEW_COINS.mintMeans.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: isSet ? 'more' : 'none',
    why: NEW_COINS.mintMeans.why(numbers),
    fact: { rule: 'flagMeaning', metric: 'mintAuthority', mint: pet.address },
    pet
  }, rng)
}

const NEW_COINS_LESSON = {
  key: 'newCoins',
  unit: 6,
  words: NEW_COINS,
  card: ['liquidity', 'topHolders', 'mintAuthority'],
  teacher: newCoinsTeacher,
  idea: (pet, pets, { pen }) => {
    return NEW_COINS.idea({ ...checkNumbers(pet), copycat: penEntryIn(pen, 'copycat') })
  },
  makers: {
    warningSign: conceptMaker({ words: NEW_COINS.warningSign, answer: 'mint' }),
    whatTells: conceptMaker({ words: NEW_COINS.whatTells, answer: 'checks' }),
    newest: newestMaker,
    noChart: noChartMaker,
    guessTop: topShareMaker(NEW_COINS.guessTop),
    priceSaysLittle: priceSaysLittleMaker,
    sameTicker: sameTickerMaker,
    mintMeans: mintMeansMaker
  }
}

// Unit 7: The long game

// Which way a coin's day went as the screen prints it: 1 up, -1 down, 0 flat or unknown.
const wayOf = (pet) => {
  const change24h = numberOf(pet, 'change24h')

  return change24h === null ? 0 : Math.sign(shownChange(change24h))
}

const WAY_WORDS = { 1: 'rose', [-1]: 'fell' }

// A coin that moved today on its own, as printed: its day shows more than 0% either way.
const hasDayMove = (pet) => isLive(pet) && wayOf(pet) !== 0

// The way most of these coins went, falls first on a tie.
const crowdWayOf = (movers) => {
  const downs = movers.filter((pet) => wayOf(pet) < 0).length

  return downs >= movers.length - downs ? -1 : 1
}

// A Together idea needs at least this many coins that moved, the wallet's own or the samples.
const CROWD_AT_LEAST = 3

const crowdOf = (group) => {
  const movers = group.filter(hasDayMove)

  return movers.length >= CROWD_AT_LEAST ? movers : null
}

// The coin that moved most with the crowd of its own side: the wallet's, else the samples'.
const togetherTeacher = (pets, examples = EXAMPLE_PETS) => {
  const teacherIn = (group) => {
    const movers = crowdOf(group)
    if (!movers) return null

    const way = crowdWayOf(movers)
    const isWithCrowd = (pet) => wayOf(pet) === way
    const usable = both(isLive, isHatched, canSell, hasMove, isWithCrowd)
    const byMove = (a, b) => numberOf(b, 'move24h') - numberOf(a, 'move24h')

    return movers.filter(usable).sort(byMove)[0] ?? null
  }

  return teacherIn(pets) ?? teacherIn(examples)
}

// The idea counts the coins that went the teacher's way, so "GRIFT among them" is always true.
const togetherIdea = (pet, pets) => {
  const isOwn = pet.example !== true
  const movers = (isOwn ? pets : EXAMPLE_PETS).filter(hasDayMove)
  const way = wayOf(pet)
  const went = movers.filter((other) => wayOf(other) === way).length

  return TOGETHER.idea({
    name: nameOf(pet),
    change: change(numberOf(pet, 'change24h')),
    went,
    moved: movers.length,
    way: WAY_WORDS[way],
    isOwn
  })
}

const isClearMover = both(isLive, hasMove)

// "Which one went the other way?" is read off faces that show the way the day went.
const isFaceMover = both(isClearMover, showsItsFace, isFaceOfTheSign)

// The wallet's own coins only: a list of sample coins (BEAM, MRKT, OAK) on a real wallet looks
// like the wallet's own. When its own coins can't make the question, another maker asks.
const ownPoolOf = (pets, isUsable, rng) => poolsOf(pets, isUsable, rng)[0]

const moveLineOf = (pet) => {
  return TOGETHER.otherWay.line({ name: nameOf(pet), change: change(numberOf(pet, 'change24h')) })
}

// "SOL -1.8%, JUP -4.2% and GRIFT -12%".
const moveListOf = (pets) => {
  const items = pets.map((pet) => `${ nameOf(pet) } ${ change(numberOf(pet, 'change24h')) }`)

  return `${ items.slice(0, -1).join(', ') } and ${ items.at(-1) }`
}

// Most of the coins shown went one way and one went the other: which one? Read off their faces,
// with no numbers on the options: the why gives each coin's day.
const otherWayMaker = (pets, day, { rng }) => {
  const count = rng.next() < 0.5 ? 2 : 3

  const sideOf = (pool) => {
    const downs = pool.filter((pet) => wayOf(pet) < 0)
    const ups = pool.filter((pet) => wayOf(pet) > 0)
    const [crowd, odd] = downs.length >= ups.length ? [downs, ups] : [ups, downs]

    const isTwoWays = crowd.length >= 2 && odd.length > 0

    return isTwoWays ? { crowd: crowd.slice(0, count), odd: odd[0] } : null
  }

  const side = sideOf(ownPoolOf(pets, isFaceMover, rng))
  if (!side) return null

  const { crowd, odd } = side
  const options = rng.shuffle([...crowd, odd])
  const numbers = { crowd: crowd.length, shown: options.length, way: WAY_WORDS[wayOf(crowd[0])] }

  return pickQuestion({
    prompt: TOGETHER.otherWay.prompt(numbers),
    pets: options,
    answer: odd,
    why: TOGETHER.otherWay.why({
      lines: options.map(moveLineOf),
      name: nameOf(odd),
      odd: WAY_WORDS[wayOf(odd)]
    }),
    fact: { rule: 'otherWay', metric: 'change24h' }
  })
}

// A count of the coins listed: 4 to 6 of them.
const COUNT_LIST = { least: 4, most: 6 }

const countListIn = (pool, rng) => {
  if (pool.length < COUNT_LIST.least) return null

  const most = Math.min(pool.length, COUNT_LIST.most)
  const size = COUNT_LIST.least + Math.floor(rng.next() * (most - COUNT_LIST.least + 1))

  return pool.slice(0, size)
}

const howManyFellMaker = (pets, day, { rng }) => {
  const shown = countListIn(ownPoolOf(pets, isClearMover, rng), rng)
  if (!shown) return null

  const fell = shown.filter((pet) => wayOf(pet) < 0)
  const right = fell.length
  const isWrongCount = (value) => value >= 0 && value <= shown.length && value !== right
  const candidates = [...new Set([shown.length - right, right + 1, right - 1, shown.length])]
  const wrong = rng.shuffle(candidates.filter(isWrongCount)).slice(0, 2)
  const options = wrong.length === 2 ? numberChoice({ right, wrong, format: count }) : null
  if (!options) return null

  return choiceQuestion({
    prompt: TOGETHER.howManyFell.prompt({ list: moveListOf(shown) }),
    options,
    answer: 'right',
    why: TOGETHER.howManyFell.why({ fell: fell.map(nameOf), shown: shown.length }),
    fact: { rule: 'countFell', metric: 'change24h', shows: shown.map((pet) => pet.address) }
  }, rng)
}

// Made-up coins, marked as such: 5 coins of $100 that all fall the same share on one day.
// From 20%: at 10% the one-coin option ($490) sits within 3% of $500, so it was never built.
const ALL_FALL_RATES = [20, 30, 40]
const ALL_FALL = { coins: 5, usd: 100 }

const allFallMaker = (pets, day, { rng }) => {
  const fall = rng.pick(ALL_FALL_RATES)
  const total = ALL_FALL.coins * ALL_FALL.usd
  const left = clean(total * (1 - fall / 100))
  const one = clean(total - ALL_FALL.usd * fall / 100)
  const options = numberChoice({ right: left, wrong: [one, total], format: cents })
  if (!options) return null

  return choiceQuestion({
    prompt: TOGETHER.allFall.prompt({ fall: percent(fall) }),
    options,
    answer: 'right',
    why: TOGETHER.allFall.why({ fall: percent(fall), left: cents(left), one: cents(one) }),
    fact: { rule: 'allFall', usd: ALL_FALL.usd, coins: ALL_FALL.coins, fall }
  }, rng)
}

// Made-up coins, marked as such: 3 of 4 coins fall and the other rises, never enough to undo
// the fall. It fills Together's round when the wallet's own coins can't make a day question.
// Every pair keeps its options 3% apart (numberChoice): -10% and +20% gives $195 next to $200.
const MIXED_DAY_MOVES = [[10, 10], [20, 10], [20, 20], [30, 10], [30, 20]]
const MIXED_DAY = { coins: 4, fallen: 3, usd: 50 }

const mixedDayMaker = (pets, day, { rng }) => {
  const [fall, rise] = rng.pick(MIXED_DAY_MOVES)
  const { coins, fallen, usd } = MIXED_DAY
  const total = coins * usd
  const down = clean(fallen * usd * (1 - fall / 100))
  const up = clean((coins - fallen) * usd * (1 + rise / 100))
  const left = clean(down + up)
  const allDown = clean(total * (1 - fall / 100))
  const options = numberChoice({ right: left, wrong: [allDown, total], format: cents })
  if (!options) return null

  const moves = { fall: percent(fall), rise: percent(rise) }

  return choiceQuestion({
    prompt: TOGETHER.mixedDay.prompt(moves),
    options,
    answer: 'right',
    why: TOGETHER.mixedDay.why({
      ...moves,
      fallen: cents(down),
      risen: cents(up),
      left: cents(left)
    }),
    fact: { rule: 'mixedDay', usd, coins, fallen, fall, rise }
  }, rng)
}

const oftenNotAlwaysMaker = (pets, day, { rng }) => truthQuestion({
  prompt: TOGETHER.oftenNotAlways.prompt,
  opposite: TOGETHER.oftenNotAlways.opposite,
  rng,
  answer: true,
  why: TOGETHER.oftenNotAlways.why(),
  fact: { rule: 'constant' }
})

const TOGETHER_LESSON = {
  key: 'together',
  unit: 7,
  words: TOGETHER,
  card: ['change24h', 'move24h'],
  teacher: togetherTeacher,
  idea: togetherIdea,
  makers: {
    sameDayBets: conceptMaker({ words: TOGETHER.sameDayBets, answer: 'fewer' }),
    tradeOff: conceptMaker({ words: TOGETHER.tradeOff, answer: 'both' }),
    oftenNotAlways: oftenNotAlwaysMaker,
    otherWay: otherWayMaker,
    howManyFell: howManyFellMaker,
    allFall: allFallMaker,
    mixedDay: mixedDayMaker
  }
}

// A stablecoin's price as its check-up row shows it, next to the $1 it is meant to stay at.
const isStable = (pet) => pet.isStablecoin === true

const isPegged = both(isAlive, isStable, hasNumber('peg'))

const pegPriceOf = (pet) => shownPrice(numberOf(pet, 'peg'))

// How far off $1, in %, from the price as shown: $0.962 is 3.8% under.
const pegGapOf = (pet) => clean(Math.abs(1 - pegPriceOf(pet)) * 100)

// A slip from this far off $1 is a warning sign.
const PEG_SLIP_FROM = 1

const isOffPeg = (pet) => pegGapOf(pet) >= PEG_SLIP_FROM

const pegNumbers = (pet) => ({
  name: nameOf(pet),
  price: price(pegPriceOf(pet)),
  gap: percent(pegGapOf(pet)),
  isUnder: pegPriceOf(pet) < 1,
  isOff: isOffPeg(pet),
  isOn: pegGapOf(pet) === 0,
  isOwn: pet.example !== true
})

// The stablecoin furthest from $1 teaches: a slip shows the idea best.
const stablecoinsTeacher = (pets, examples = EXAMPLE_PETS) => {
  const usable = both(isPegged, isHatched, canSell)
  const byGap = (a, b) => pegGapOf(b) - pegGapOf(a)

  return pets.filter(usable).sort(byGap)[0] ?? examples.filter(usable).sort(byGap)[0] ?? null
}

// A stablecoin off $1 to ask about: the wallet's own, else a sample one, else a made-up one,
// said as such ("Say a stablecoin..."). The teacher's slip is on the idea card, so a wallet
// with one slipped stablecoin still gets the sums.
const MADE_UP_PEGS = [0.9, 0.93, 0.95, 0.96]

const pegGapAt = (each) => clean(Math.abs(1 - each) * 100)

const slipOf = (pets, rng, isUsable = () => true) => {
  const pet = onePet(pets, both(isPegged, isOffPeg, isUsable), rng)
  if (pet) return { pet, each: pegPriceOf(pet), name: nameOf(pet), isOwn: pet.example !== true }

  return { pet: null, each: rng.pick(MADE_UP_PEGS), name: null, isOwn: false }
}

const slipNumbersOf = ({ each, name, isOwn }) => ({
  name,
  isOwn,
  price: price(each),
  gap: percent(pegGapAt(each)),
  isUnder: each < 1
})

// A slip's fact: its price as shown, and its pet's peg row when it has one.
const slipFactOf = ({ pet, each }, fact) => {
  const own = pet ? { metric: 'peg', mint: pet.address } : {}

  return { ...fact, ...own, price: each }
}

const slipSignMaker = (pets, day, { rng }) => {
  const slip = slipOf(pets, rng)
  const numbers = slipNumbersOf(slip)
  const { options } = STABLECOINS.slipSign

  return choiceQuestion({
    prompt: STABLECOINS.slipSign.prompt(numbers),
    options: Object.entries(options).map(([key, text]) => ({ key, text })),
    answer: 'warning',
    why: STABLECOINS.slipSign.why(numbers),
    fact: slipFactOf(slip, { rule: 'offPeg' }),
    pet: slip.pet
  }, rng)
}

// 100 coins meant to be worth $1 each, at the price shown.
const PEG_COINS = 100

const worthOptionsAt = (each) => {
  const worth = clean(PEG_COINS * each)
  const mirrored = clean(2 * PEG_COINS - worth)

  return numberChoice({ right: worth, wrong: [PEG_COINS, mirrored], format: cents })
}

const hasWorthOptions = (pet) => worthOptionsAt(pegPriceOf(pet)) !== null

const worthAtMaker = (pets, day, { rng }) => {
  const slip = slipOf(pets, rng, hasWorthOptions)
  const numbers = { ...slipNumbersOf(slip), worth: cents(PEG_COINS * slip.each) }

  return choiceQuestion({
    prompt: STABLECOINS.worthAt.prompt(numbers),
    options: worthOptionsAt(slip.each),
    answer: 'right',
    why: STABLECOINS.worthAt.why(numbers),
    fact: slipFactOf(slip, { rule: 'pegWorth', coins: PEG_COINS }),
    pet: slip.pet
  }, rng)
}

const pegGapMaker = (pets, day, { rng }) => {
  const slip = slipOf(pets, rng)
  const gap = pegGapAt(slip.each)
  const options = numberChoice({ right: gap, wrong: [gap * 10, gap / 10], format: percent })
  if (!options) return null

  const numbers = { ...slipNumbersOf(slip), diff: price(clean(Math.abs(1 - slip.each))) }

  return choiceQuestion({
    prompt: STABLECOINS.slipShare.prompt(numbers),
    options,
    answer: 'right',
    why: STABLECOINS.slipShare.why(numbers),
    fact: slipFactOf(slip, { rule: 'pegGap' }),
    pet: slip.pet
  }, rng)
}

// Not the same idea as whatFor: a stablecoin holds its own money still, and only that.
const othersStillMoveMaker = (pets, day, { rng }) => truthQuestion({
  prompt: STABLECOINS.othersStillMove.prompt,
  opposite: STABLECOINS.othersStillMove.opposite,
  rng,
  answer: true,
  why: STABLECOINS.othersStillMove.why(),
  fact: { rule: 'constant' }
})

// Clearly apart from $1: the one furthest off is off by a point more, and a fifth more, than
// the next.
const isClearlyFurther = (far, near) => {
  const gap = pegGapOf(far) - pegGapOf(near)

  return gap >= 1 && gap >= 0.2 * pegGapOf(far)
}

const isOwnSide = (pool) => pool.every((pet) => pet.example !== true)

const whichSlippedMaker = (pets, day, { rng }) => {
  const count = rng.next() < 0.5 ? 2 : 3

  const sideOf = (pool) => {
    const [far, ...rest] = [...pool].sort((a, b) => pegGapOf(b) - pegGapOf(a))
    const near = rest.filter((pet) => isClearlyFurther(far, pet)).slice(0, count - 1)

    return far && near.length > 0 ? [far, ...near] : null
  }

  const chosen = fromOneSide(poolsOf(pets, isPegged, rng), sideOf)
  if (!chosen) return null

  const [far] = chosen
  const options = rng.shuffle(chosen)
  const lineOf = (pet) => STABLECOINS.whichSlipped.line(pegNumbers(pet))

  return pickQuestion({
    prompt: STABLECOINS.whichSlipped.prompt({ isOwn: isOwnSide(options) }),
    pets: options,
    answer: far,
    why: STABLECOINS.whichSlipped.why({ lines: options.map(lineOf), name: nameOf(far) }),
    fact: { rule: 'furthestFromPeg', metric: 'peg' },
    noteOf: (pet) => price(pegPriceOf(pet))
  })
}

const STABLECOINS_LESSON = {
  key: 'stablecoins',
  unit: 7,
  words: STABLECOINS,
  card: ['peg'],
  teacher: stablecoinsTeacher,
  idea: (pet) => STABLECOINS.idea(pegNumbers(pet)),
  makers: {
    whatFor: conceptMaker({ words: STABLECOINS.whatFor, answer: 'still' }),
    pegMeans: conceptMaker({ words: STABLECOINS.pegMeans, answer: 'aims' }),
    stockToken: conceptMaker({ words: STABLECOINS.stockToken, answer: 'drifts' }),
    othersStillMove: othersStillMoveMaker,
    slipSign: slipSignMaker,
    worthAt: worthAtMaker,
    slipShare: pegGapMaker,
    whichSlipped: whichSlippedMaker
  }
}

// $100 after each move in turn, to the cent, each step from the one printed before it: $100,
// +10% is $110.00, then $121.00, then $133.10.
const TIME_USD = 100
const TIME_DAYS = 3

const stepsOf = (moves) => moves.reduce((amounts, move) => {
  const last = amounts.at(-1) ?? TIME_USD

  return [...amounts, shownCents(last * (1 + move / 100))]
}, [])

const repeatedOf = (move) => Array.from({ length: TIME_DAYS }, () => move)

// The sum Time compares with: the moves added up, as if they did not multiply.
const addedOf = (move) => clean(TIME_USD + TIME_DAYS * move)

// A day move Time repeats: from a clear move up to 30%, so three of them added stay above $0.
const REPEAT_MOVE_MOST = 30

const isRepeatable = (pet) => Math.abs(shownChange(numberOf(pet, 'change24h'))) <= REPEAT_MOVE_MOST

const timeTeacher = teacherBy('move24h', 'most', both(isLive, hasMove, isRepeatable))

const timeIdea = (pet) => {
  const move = shownChange(numberOf(pet, 'change24h'))

  return TIME.idea({
    name: nameOf(pet),
    change: change(move),
    after: cents(stepsOf(repeatedOf(move)).at(-1)),
    added: cents(addedOf(move))
  })
}

// The same move three days in a row, its options the real end, the moves added and one day.
const repeatOptionsOf = (move) => {
  const right = stepsOf(repeatedOf(move)).at(-1)
  const wrong = [addedOf(move), clean(TIME_USD + move)]

  return numberChoice({ right, wrong, format: cents })
}

const THREE_DOWN_RATES = [10, 20, 30]

const threeDownsMaker = (pets, day, { rng }) => {
  const rate = rng.pick(THREE_DOWN_RATES)
  const options = repeatOptionsOf(-rate)
  if (!options) return null

  const steps = stepsOf(repeatedOf(-rate))

  return choiceQuestion({
    prompt: TIME.threeDowns.prompt({ rate: percent(rate) }),
    options,
    answer: 'right',
    why: TIME.threeDowns.why({ steps: steps.map(cents) }),
    fact: { rule: 'compound', usd: TIME_USD, steps: repeatedOf(-rate) }
  }, rng)
}

// Three rises in a row on a slider, to the whole dollar: a slider 150 dollars wide stops on
// each one. Three rises never end under the $100 they start from.
const THREE_UP_RATES = [20, 25, 30]
const THREE_UPS_RANGE = { min: TIME_USD, max: 250, step: 1, unit: '$' }
const THREE_UPS_WITHIN = 0.03

const threeUpsMaker = (pets, day, { rng }) => {
  const rate = rng.pick(THREE_UP_RATES)
  const steps = stepsOf(repeatedOf(rate))
  const right = steps.at(-1)

  return guessQuestion({
    prompt: TIME.threeUps.prompt({ rate: percent(rate) }),
    range: THREE_UPS_RANGE,
    answer: Math.round(right),
    within: right * THREE_UPS_WITHIN,
    why: TIME.threeUps.why({ steps: steps.map(cents), about: usd(Math.round(right)) }),
    fact: { rule: 'compound', usd: TIME_USD, steps: repeatedOf(rate) }
  })
}

const hasRepeatOptions = (pet) => {
  return repeatOptionsOf(shownChange(numberOf(pet, 'change24h'))) !== null
}

const liveThreeMaker = (pets, day, { rng }) => {
  const pet = onePet(pets, both(isLive, hasMove, isRepeatable, hasRepeatOptions), rng)
  if (!pet) return null

  const move = shownChange(numberOf(pet, 'change24h'))
  const numbers = { name: nameOf(pet), change: change(move), isOwn: pet.example !== true }
  const steps = stepsOf(repeatedOf(move)).map(cents)

  return choiceQuestion({
    prompt: TIME.liveThree.prompt(numbers),
    voice: TIME.liveThree.voice(numbers),
    options: repeatOptionsOf(move),
    answer: 'right',
    why: TIME.liveThree.why({ steps, way: move < 0 ? 'falls' : 'rises' }),
    fact: {
      rule: 'compoundMove',
      metric: 'change24h',
      mint: pet.address,
      usd: TIME_USD,
      days: TIME_DAYS,
      shown: move
    },
    pet
  }, rng)
}

// A rise, then a fall: some pairs land back on $100, most do not.
const RISE_FALL = [[50, 50], [20, 20], [10, 10], [25, 20], [100, 50]]

const upDownMaker = (pets, day, { rng }) => {
  const [rise, fall] = rng.pick(RISE_FALL)
  const [high, end] = stepsOf([rise, -fall])

  return truthQuestion({
    prompt: TIME.upDown.prompt({ rise: percent(rise), fall: percent(fall) }),
    answer: end === TIME_USD,
    why: TIME.upDown.why({
      rise: percent(rise),
      fall: percent(fall),
      high: cents(high),
      end: cents(end)
    }),
    fact: { rule: 'downUp', fall, rise }
  })
}

// The idea as true or false, with no sum, so a round that has asked its sums still has a second
// kind of question to fill with.
const multiplyMaker = (pets, day, { rng }) => truthQuestion({
  prompt: TIME.multiply.prompt,
  opposite: TIME.multiply.opposite,
  rng,
  answer: true,
  why: TIME.multiply.why(),
  fact: { rule: 'constant' }
})

const TIME_LESSON = {
  key: 'time',
  unit: 7,
  words: TIME,
  card: ['change24h', 'move24h'],
  teacher: timeTeacher,
  idea: timeIdea,
  makers: {
    needNextMonth: conceptMaker({ words: TIME.needNextMonth, answer: 'no' }),
    whyNotAdd: conceptMaker({ words: TIME.whyNotAdd, answer: 'base' }),
    timeTradeOff: conceptMaker({ words: TIME.timeTradeOff, answer: 'both' }),
    multiply: multiplyMaker,
    threeUps: threeUpsMaker,
    threeDowns: threeDownsMaker,
    liveThree: liveThreeMaker,
    upDown: upDownMaker
  }
}

// The path, in order. Reading a pet comes first: it is what a new player looks at.
export const LESSONS = [
  MOOD_LESSON,
  ENERGY_LESSON,
  SIZE_LESSON,
  AVERAGE_LESSON,
  PLANS_LESSON,
  DIPS_LESSON,
  POOLS_LESSON,
  HOLDERS_LESSON,
  KEYS_LESSON,
  TRIMS_LESSON,
  TOO_BIG_LESSON,
  GHOSTS_LESSON,
  COMEBACKS_LESSON,
  SWINGS_LESSON,
  CHASING_LESSON,
  SLIPPAGE_LESSON,
  FEES_LESSON,
  NEW_COINS_LESSON,
  TOGETHER_LESSON,
  STABLECOINS_LESSON,
  TIME_LESSON
]

export const LESSON_KEYS = LESSONS.map((lesson) => lesson.key)

export const lessonByKey = (key) => LESSONS.find((lesson) => lesson.key === key) ?? null

const seedOf = (parts, pets) => [...parts, pets.map((pet) => pet.address).join(',')].join('|')

// The pets in mint order, so the order they come in does not change the lesson.
const inOrder = (pets) => {
  return [...(pets ?? [])].sort((a, b) => (a.address < b.address ? -1 : 1))
}

// Reading the pet is a skill, so questions show their pets. These hide them until the answer:
// the prompt already gives the number and asks for what the look shows (a face, a bowl, a
// ghost), or the look alone would say what kind of day it is.
const HIDES_PET = [
  'mood.face',
  'dips.dayKind',
  'ghosts.canSell',
  'ghosts.canYouSell'
]

// After this many wrong tries on one question the screen shows the answer and lets the player
// go on. It counts as a mistake, so no question can block a lesson.
export const REVEAL_AFTER_TRIES = 2

// The sum each maker asks a player to do. Two makers of one kind are the same sum with other
// numbers, so a round asks at most SUMS_AT_MOST, never two of one kind. Makers not listed ask no
// sum: an idea or a pick read off the pets. A comparison counts when each side needs a sum first:
// trades times size, or money over trades.
export const SUM_KINDS = {
  'average.twoBuys': 'average',
  'average.halfPrice': 'average',
  'average.threeBuys': 'average',
  'average.coinsGot': 'coinsBought',
  'dips.moreCoins': 'coinsBought',
  'plans.planAverage': 'average',
  'plans.planCost': 'times',
  'mood.guessMove': 'change',
  'energy.moreMoney': 'volume',
  'energy.biggerTrades': 'tradeSize',
  'energy.perTrade': 'tradeSize',
  'energy.poolTurns': 'turns',
  'energy.howMuch': 'volume',
  'size.bigger': 'cap',
  'size.smaller': 'cap',
  'size.cheapButBig': 'cap',
  'size.overBillion': 'cap',
  'size.worthMore': 'cap',
  'size.million': 'cap',
  'size.howBig': 'cap',
  'size.capTimes': 'capMove',
  'pools.saleShare': 'share',
  'pools.sheetSale': 'shareOf',
  'holders.guessTop': 'share',
  'holders.restHold': 'rest',
  'keys.doubled': 'split',
  'trims.quarter': 'keepShare',
  'trims.keep': 'keepShare',
  'trims.whatsLeft': 'keepShare',
  'trims.doubles': 'trim',
  'trims.halves': 'trim',
  'trims.doublesCost': 'trim',
  'tooBig.guessShare': 'share',
  'tooBig.smallest': 'share',
  'tooBig.falls': 'walletMove',
  'tooBig.doubles': 'walletAdd',
  'ghosts.restAll': 'times',
  'comebacks.backUp': 'riseBack',
  'comebacks.halfBack': 'riseBack',
  'comebacks.downUp': 'downUp',
  'comebacks.shortBy': 'downUp',
  'comebacks.twoDays': 'twoFalls',
  'swings.afterSwing': 'swingDollars',
  'swings.guessDollars': 'swingDollars',
  'swings.walletMove': 'walletMove',
  'chasing.fewerCoins': 'coinsBought',
  'chasing.doubled': 'coinsBought',
  'chasing.coinsNow': 'coinsBought',
  'slippage.fetchGuess': 'fetch',
  'slippage.slipShare': 'fetch',
  'slippage.shareOfPools': 'share',
  'fees.roundTrip': 'fee',
  'fees.mostFees': 'fee',
  'fees.feeDollars': 'fee',
  'fees.shareNotDollars': 'fee',
  'fees.tenTrips': 'feeTrips',
  'newCoins.guessTop': 'share',
  'together.allFall': 'allFall',
  'together.mixedDay': 'mixedDay',
  'stablecoins.worthAt': 'pegWorth',
  'stablecoins.slipShare': 'pegGap',
  'time.threeUps': 'growth',
  'time.threeDowns': 'shrink',
  'time.liveThree': 'repeatMove',
  'time.upDown': 'upDown'
}

// Prices under $1 in one question print with the same decimals, so they line up for a sum:
// "$0.0420 and $0.0189", never "$0.042 and $0.0189". A price only gains zeros up to 4
// significant digits, the most a price is printed with, so no zero claims a digit it lacks.
const PRICE_TEXT = /\$0\.\d+/g
const PRICE_DIGITS_AT_MOST = 4

const priceDecimalsOf = (text) => text.length - '$0.'.length

const paddedPrice = (decimals) => (text) => {
  const digits = text.slice('$0.'.length)
  const leading = digits.match(/^0*/)[0].length
  const most = Math.max(digits.length, leading + PRICE_DIGITS_AT_MOST)

  return `$0.${ digits.padEnd(Math.min(decimals, most), '0') }`
}

const withSamePriceDecimals = (made) => {
  const prices = [...textsOf(made), made.why ?? ''].flatMap((text) => text.match(PRICE_TEXT) ?? [])
  const decimals = Math.max(0, ...prices.map(priceDecimalsOf))
  const isMixed = prices.some((price) => priceDecimalsOf(price) !== decimals)
  if (!isMixed) return made

  const pad = (text) => {
    return typeof text === 'string' ? text.replace(PRICE_TEXT, paddedPrice(decimals)) : text
  }

  const padOption = (option) => ({ ...option, text: pad(option.text), note: pad(option.note) })

  return {
    ...made,
    prompt: pad(made.prompt),
    clue: pad(made.clue),
    voice: pad(made.voice),
    why: pad(made.why),
    ...(made.options ? { options: made.options.map(padOption) } : {})
  }
}

// A question as the screens get it: its id, its lesson and the screen fields around what a
// maker made. A guess gets its slider placed. `seed` tells a retry's slider from the first one.
const decorated = (built, { lesson, name, day, seed = '' }) => {
  const id = `${ lesson.key }.${ name }`
  const made = withSamePriceDecimals(built)

  const question = made.type === 'guess'
    ? placedGuess(made, rngOf(`slider|${ id }|${ day }${ seed }`))
    : made

  return {
    ...question,
    reveal: { after: REVEAL_AFTER_TRIES },
    voice: question.voice ?? null,
    clue: question.clue ?? null,
    id,
    lesson: lesson.key,
    sum: SUM_KINDS[id] ?? null,
    hidePet: HIDES_PET.includes(id)
  }
}

// A dollar amount with more decimals than this is hard to read and to redo by hand: $0.00004812.
const DECIMALS_AT_MOST = 6

const DOLLARS = /\$\d[\d,]*\.(\d+)/g

const isHardText = (text) => {
  return [...String(text).matchAll(DOLLARS)].some((match) => match[1].length > DECIMALS_AT_MOST)
}

// A dollar slider with stops under a millionth of a dollar apart prints 7 decimals or more.
const isFineSlider = (made) => made.range?.unit === '$' && made.range.step < 10 ** -DECIMALS_AT_MOST

const isEasyToRead = (made) => {
  const isHard = [...textsOf(made), made.why ?? ''].some(isHardText)

  return !isHard && !isFineSlider(made)
}

// Coins under this price make sums with too many decimals ($1 buys 20,000 of them), so a
// question that came out hard is made again with them resting: about other pets, else examples.
const EASY_PRICE_FROM = 0.002

const isTinyPriced = (pet) => {
  const price = numberOf(pet, 'price')

  return price !== null && price < EASY_PRICE_FROM
}

const EASY_TRIES = 3

const easyMadeOf = ({ make, pets, day, rng }, tries = EASY_TRIES) => {
  const made = make(pets, day, { rng })
  if (!made || isEasyToRead(made)) return made
  if (tries <= 1) return null

  const tiny = pets.filter(isTinyPriced).map((pet) => pet.address)
  const resting = new Set([...tiny, ...mintsOf(made)])

  return easyMadeOf({ make, pets: withResting(pets, resting), day, rng }, tries - 1)
}

const builtQuestions = (lesson, pets, day, rng) => {
  const makers = rng.shuffle(Object.entries(lesson.makers))

  return makers
    .map(([name, make]) => {
      const made = easyMadeOf({ make, pets, day, rng })

      return made ? decorated(made, { lesson, name, day }) : null
    })
    .filter(Boolean)
}

// The pets a question shows numbers of: the one it is about, the other one of a comparison, the
// pets it lists (`fact.shows`) and the pets of a pick.
const mintsOf = (question) => {
  const { pet, fact = {}, options = [] } = question
  const picked = options.map((option) => option.mint)

  return [pet?.mint, fact.mint, fact.other, ...(fact.shows ?? []), ...picked].filter(Boolean)
}

// The numbers a player reads in a question, its why included, without their sign.
const shownValuesOf = (question) => {
  const texts = [...textsOf(question), question.why ?? '']

  return texts.flatMap(numbersIn).map((text) => Math.abs(shownNumberOf(text)))
}

// The number a question's answer is, when it is one: a guess's answer, or the right option's.
const answerNumberOf = (question) => {
  if (isGuess(question)) return question.answer

  const right = question.options?.find((option) => option.key === question.answer)

  return Number.isFinite(right?.value) ? right.value : null
}

const isCloseTo = (a, b) => Math.abs(a - b) <= 0.02 * Math.max(Math.abs(a), Math.abs(b))

// Whether `a` shows the number that answers `b`.
const answersOf = (a, b) => {
  const answer = answerNumberOf(b)
  if (answer === null) return false

  return shownValuesOf(a).some((value) => isCloseTo(value, Math.abs(answer)))
}

// Two questions leak when they are about the same pet and one answers the other: they ask the
// same metric, or one shows the number the other asks for ("about $221 a trade", then "1,900
// trades of about $221, how much in all?").
const isLeak = (a, b) => {
  const shared = mintsOf(a).some((mint) => mintsOf(b).includes(mint))
  if (!shared) return false

  const sameMetric = a.fact?.metric !== undefined && a.fact.metric === b.fact?.metric

  return sameMetric || answersOf(a, b) || answersOf(b, a)
}

const leaksInto = (chosen) => (question) => chosen.some((other) => isLeak(question, other))

// The pets with these mints rest: held, so no example stands in for them, but never asked about.
// A resting example pet the habitat does not hold is added as a plain stand-in.
const withResting = (pets, mints) => {
  const held = new Set(pets.map((pet) => pet.address))
  const rest = (pet) => (mints.has(pet.address) ? { ...pet, resting: true } : pet)
  const missing = [...mints].filter((mint) => !held.has(mint))

  return [...pets.map(rest), ...missing.map((address) => ({ address, resting: true }))]
}

const isAbout = (mints) => (question) => mintsOf(question).some((mint) => mints.has(mint))

// While a pet's check-up is open its answer stays a puzzle: no question about the pet reads one
// of its flagged check-up rows (bad or watch: the problem, or a row the question sets next to
// it), and the idea card leaves its health number out. The row a question reads is its fact's
// metric, or one of these for the makers whose fact has none.
const FLAGGED_VERDICTS = ['bad', 'watch']

const ROW_OF_MAKER = {
  'pools.yourBag': 'bag',
  'holders.fewSellers': 'topHolders',
  'plans.protects': 'liquidityChange',
  'slippage.fetchGuess': 'bag',
  'slippage.fetchListed': 'bag',
  'slippage.shareOfPools': 'bag'
}

const rowOfQuestion = (question) => question.fact?.metric ?? ROW_OF_MAKER[question.id] ?? null

const isFlaggedRow = (vital) => FLAGGED_VERDICTS.includes(vital.verdict)

const flaggedRowsOf = (pet) => (pet?.vitals ?? []).filter(isFlaggedRow).map((vital) => vital.key)

/**
 * The mints a question gives a check-up away on: pets in `open` (an open check-up) whose
 * flagged rows include the row the question reads.
 * @param {Set<string>} open
 * @param {Object[]} pets
 */
const givenAwayOn = (open, pets) => (question) => {
  const row = rowOfQuestion(question)
  if (row === null || open.size === 0) return []

  const isGiven = (mint) => {
    const pet = pets.find((candidate) => candidate.address === mint)

    return open.has(mint) && flaggedRowsOf(pet).includes(row)
  }

  return mintsOf(question).filter(isGiven)
}

// A maker built again with some pets resting, so it asks about another pet. Null when it can't,
// or when it still lands on a resting pet (a maker that reads the pets directly).
const remadeOf = ({ lesson, list, day }) => (question, resting, seed) => {
  const name = question.id.slice(lesson.key.length + 1)
  const make = lesson.makers[name]
  const rng = rngOf(`${ seed }|${ question.id }`)
  const made = make ? easyMadeOf({ make, pets: withResting(list, resting), day, rng }) : null
  if (!made) return null

  const remade = decorated(made, { lesson, name, day, seed })

  return isAbout(resting)(remade) ? null : remade
}

// True or false can be right by luck half the time and teaches the least, so a lesson or quiz
// asks at most one.
const TRUTHS_AT_MOST = 1

const isTruth = (question) => question.type === 'truth'

const isTruthTooMany = (chosen) => (question) => {
  return isTruth(question) && chosen.filter(isTruth).length >= TRUTHS_AT_MOST
}

const isGuess = (question) => question.type === 'guess'

const isChart = (question) => question.type === 'chart'

const isOrder = (question) => question.type === 'order'

// A round asks at most this many sums, never two of one kind (SUM_KINDS).
const SUMS_AT_MOST = 2

const isSum = (question) => typeof question.sum === 'string'

const isSumTooMany = (chosen) => (question) => {
  if (!isSum(question)) return false

  const sums = chosen.filter(isSum)

  return sums.length >= SUMS_AT_MOST || sums.some((other) => other.sum === question.sum)
}

// Questions that ask one idea in other words: a round or quiz asks at most one of each group.
export const SAME_IDEAS = {
  'together.sameDayBets': 'alikeBets',
  'together.tradeOff': 'alikeBets',
  'time.whyNotAdd': 'multiply',
  'time.multiply': 'multiply',
  'time.threeUps': 'threeUps',
  'time.threeDowns': 'threeDowns'
}

// Three days of a coin's own move is three ups or three downs, by its sign.
const ideaOf = (question) => {
  if (question.id === 'time.liveThree') return question.fact.shown < 0 ? 'threeDowns' : 'threeUps'

  return SAME_IDEAS[question.id] ?? null
}

const isSameIdea = (chosen) => (question) => {
  const idea = ideaOf(question)

  return idea !== null && chosen.some((other) => ideaOf(other) === idea)
}

// An idea question: about the idea itself, with no sum and no slider.
const isIdea = (question) => {
  return question.fact?.rule === 'constant' && !isSum(question) && !isGuess(question)
}

// No sum and no slider, for a round that has no idea question to open with.
const isPlain = (question) => !isSum(question) && !isGuess(question)

// The round opens on an idea question, so the first thing asked is the idea the card just
// showed, not arithmetic.
const ideaFirst = (questions) => {
  const first = questions.find(isIdea) ?? questions.find(isPlain)

  return first ? [first, ...questions.filter((question) => question !== first)] : questions
}

/**
 * The kind of a question in a round's mix: its type, but a sum worked out as a choice
 * (sumChoiceQuestion) is a kind of its own, the part a slider played.
 */
export const questionKindOf = (question) => (question.worked ? 'worked' : question.type)

// The kinds whose miss already shows the whole answer on the same pets or the same chart:
// asked again as they were, they would only be copied.
const SHOWN_ON_A_MISS = ['pick', 'order', 'chart']

const typeCount = (questions) => new Set(questions.map(questionKindOf)).size

// A slider, or the worked sum that took a slider's place.
const isGuessLike = (question) => isGuess(question) || question.worked === true

/**
 * The questions of one round: an idea question first, then the lesson's `always` makers, then a
 * chart, an order and a guess the day's rounds have not asked (seeing the real mark teaches
 * most), then one more sum, then new types, then any. At most one true or false, at most
 * SUMS_AT_MOST sums and never two of one kind, never two of one idea (SAME_IDEAS), at least
 * two types, and no question that leaks into another (isLeak): such a maker is built again
 * about other pets (`remake`), else left out. Makers in `seen` (asked earlier the same day, or
 * right the day before) come after all the others, and makers in `last` (they would repeat the
 * round before) after those.
 */
const mixOf = ({ questions, count, seen, always, remake, last = new Set() }) => {
  const chosen = []
  const isFresh = (question) => !seen.has(question.id)
  const isNotLast = (question) => !last.has(question.id)
  const isNewType = (question) => {
    return !chosen.some((other) => questionKindOf(other) === questionKindOf(question))
  }

  const isAlways = (question) => always.includes(question.id)

  const fits = (question) => {
    const hasRoom = chosen.length < count && !chosen.some((other) => other.id === question.id)
    const isLastSlot = chosen.length === count - 1
    const needsNewType = isLastSlot && typeCount(chosen) < 2 && !isNewType(question)

    const isCapped = isTruthTooMany(chosen)(question) || isSumTooMany(chosen)(question) ||
      isSameIdea(chosen)(question)

    return hasRoom && !isCapped && !needsNewType
  }

  // Remade about other pets: first resting only the pets it leaked on, then every pet chosen.
  const remadeApart = (question) => {
    const leaked = chosen.filter((other) => isLeak(question, other))
    const isSound = (made) => made !== null && !leaksInto(chosen)(made)
    const avoiding = (others) => remake(question, new Set(others.flatMap(mintsOf)))

    const apart = avoiding(leaked)
    if (isSound(apart)) return apart

    const apartFromAll = avoiding(chosen)

    return isSound(apartFromAll) ? apartFromAll : null
  }

  const take = (question) => {
    if (!fits(question)) return false

    const kept = leaksInto(chosen)(question) ? remadeApart(question) : question

    if (!kept || !fits(kept) || leaksInto(chosen)(kept)) return false

    chosen.push(kept)

    return true
  }

  const takeAll = (isWanted) => {
    for (const question of questions) {
      if (isWanted(question)) take(question)
    }
  }

  // The opener: a new idea question, else a new one with no sum, else an idea asked before.
  const openers = [
    ...questions.filter(both(isIdea, isFresh)),
    ...questions.filter(both(isPlain, isFresh)),
    ...questions.filter(both(isIdea, isNotLast)),
    ...questions.filter(both(isPlain, isNotLast)),
    ...questions.filter(isIdea)
  ]

  openers.find(take)
  takeAll(isAlways)

  // A chart and an order the day has not asked: reading a line and putting pets in order are
  // the kinds a round has least of, and only a few lessons can ask one.
  questions.filter(both(isChart, isFresh)).find(take)
  questions.filter(both(isOrder, isFresh)).find(take)

  // A guess the round asked before is no surer a pick than any other question: it would take a
  // sum's place every replay.
  questions.filter(both(isGuessLike, isFresh)).find(take)

  // One more sum the day has not asked, in the round's own order, so every kind of sum takes its
  // turn whatever its question type. A new type first while the round has only one.
  const sums = questions.filter(both(isSum, isFresh))
  const sumsInTurn = typeCount(chosen) < 2 ? [...sums.filter(isNewType), ...sums] : sums

  sumsInTurn.find(take)
  takeAll(both(isFresh, isNewType))
  takeAll(isFresh)
  takeAll(both(isNewType, isNotLast))
  takeAll(isNotLast)
  takeAll(isNewType)
  takeAll(() => true)

  // Still one type: the last sum makes way for a sum of another type, when one fits. Energy's
  // only picks are sums, and two other sums leave no room for one.
  const lastSum = chosen.findLast(isSum)

  if (typeCount(chosen) < 2 && lastSum) {
    const at = chosen.indexOf(lastSum)

    chosen.splice(at, 1)

    const isSwapped = questions.filter(both(isSum, isNewType)).some(take)

    if (!isSwapped) chosen.splice(at, 0, lastSum)
  }

  return chosen
}

// The pets a question shows are all example pets, none of the player's.
const isOnExamples = (question) => {
  const options = (question.options ?? []).filter((option) => option.mint)
  const pets = [question.pet, ...options].filter(Boolean)

  return pets.length > 0 && pets.every((pet) => pet.example === true)
}

// The same question again after a miss, as a variant: the same maker about other pets (or other
// numbers), else the same question with its options in another order, flagged `same` with
// `sameLine` (RETRY_SAME_LINE). Never itself. Pets the round does not show come first, but
// another of the player's own coins beats an example pet.
const retryOf = ({ remake, chosen, resting, rng }) => (question) => {
  const others = new Set([...resting, ...chosen.flatMap(mintsOf)])
  const own = new Set([...resting, ...mintsOf(question)])

  const isNewPrompt = (made) => made !== null && made.prompt !== question.prompt
  const isOwnVariant = (made) => isNewPrompt(made) && !isOnExamples(made)

  const variants = [others, own].map((avoid) => remake(question, avoid, 'retry'))
  const variant = variants.find(isOwnVariant) ?? variants.find(isNewPrompt)

  if (variant) return variant

  const same = { same: true, sameLine: RETRY_SAME_LINE }
  const placed = () => placedGuess(question, rngOf(`retry|${ question.id }`))

  if (isGuess(question)) return { ...placed(), ...same }
  if (!question.options) return { ...question, ...same }

  return { ...question, options: rng.shuffle([...question.options].reverse()), ...same }
}

// A number as written in a sentence: "$1.9M", "+12%", "50".
const NUMBER_TEXT = /[-+]?\$?\d[\d,.]*[KMBT%]?/g

const numbersIn = (text) => text.match(NUMBER_TEXT) ?? []

// The numbers the idea card shows: its second sentence, after the idea itself.
const cardNumbersOf = (idea) => new Set(numbersIn(idea?.slice(idea.indexOf('. ') + 2) ?? ''))

const textsOf = (question) => [
  question.prompt,
  question.clue,
  question.voice,
  ...(question.options ?? []).flatMap((option) => [option.text, option.note])
].filter(Boolean)

// A question about the teacher that does not ask the card's number back: not one of the
// lesson's card numbers, and none of the numbers the card shows anywhere in it.
const isSafeAboutTeacher = (lesson, cardNumbers) => (question) => {
  const isCardMetric = (lesson.card ?? []).includes(question.fact?.metric)
  const numbers = textsOf(question).flatMap(numbersIn)

  return !isCardMetric && !numbers.some((number) => cardNumbers.has(number))
}

// One round of a lesson. The teacher rests first: the idea card just showed its number, so no
// question asks it back. When that leaves too few, a question about the teacher can fill in if
// it shows none of the card's numbers. Once every maker that can be built was asked, the next
// round starts over. Each question carries its `retry`.
// Practice asks the harder kinds first: a guess or a sum before a pick, a pick before true or
// false.
const HARDNESS = { guess: 3, worked: 3, chart: 2, order: 2, choice: 2, pick: 1, truth: 0 }

const hardnessOf = (question) => HARDNESS[questionKindOf(question)] ?? 0

const byHardness = (a, b) => hardnessOf(b) - hardnessOf(a)

// What a question with numbers shows: its words, options and notes. Null when it shows no
// number, so asking it again reads no differently.
const shownNumbersTextOf = (question) => {
  const texts = textsOf(question).join(' | ')

  return /\d/.test(texts) ? texts : null
}

// After the idea question, the first question about the news pet, when the round has one.
const newsSecond = (questions, about) => {
  const news = about ? questions.slice(1).find(isAbout(new Set([about]))) : null
  if (!news) return questions

  const [first, ...rest] = questions

  return [first, news, ...rest.filter((question) => question !== news)]
}

const roundOf = (settings) => (earlier, round) => {
  const { lesson, list, day, teacher, idea, practice, about = null, open = new Set() } = settings
  const { yesterday = [] } = settings
  const resting = new Set(teacher ? [teacher.address] : [])
  const rng = rngOf(seedOf([lesson.key, day, practice ? 'practice' : '', round], list))
  const isOffCard = (question) => !isAbout(resting)(question)
  const offCard = builtQuestions(lesson, withResting(list, resting), day, rng).filter(isOffCard)
  const isSafe = isSafeAboutTeacher(lesson, cardNumbersOf(idea))
  const onCard = builtQuestions(lesson, list, day, rng).filter(both(isAbout(resting), isSafe))
  const remakeFor = remadeOf({ lesson, list, day })
  const givenAway = givenAwayOn(open, list)
  const keepsCheckups = (made) => made !== null && givenAway(made).length === 0

  // A remade question that gives a check-up away is no remake.
  const remake = (question, avoid, seed = `remake|${ round }`) => {
    const made = remakeFor(question, new Set([...resting, ...avoid]), seed)

    return keepsCheckups(made) ? made : null
  }

  // A question that gives a check-up away is asked about other pets, else left out.
  const apartFromCheckups = (question) => {
    const given = givenAway(question)

    return given.length === 0 ? question : remake(question, given, `checkup|${ round }`)
  }

  // A round after another shows no question with the same numbers as the round before, so "Try
  // again" after a stopped round has new numbers: asked about other pets where it can, else
  // asked only when nothing else is left, flagged `repeat` with `repeatLine` (REPEAT_LINE).
  const earlierTexts = new Set(earlier.questions.map(shownNumbersTextOf).filter(Boolean))
  const isRepeat = (question) => earlierTexts.has(shownNumbersTextOf(question))

  const apartFromEarlier = (question) => {
    if (!isRepeat(question)) return question

    const made = remake(question, new Set(mintsOf(question)), `again|${ round }`)

    return made && !isRepeat(made) ? made : { ...question, repeat: true, repeatLine: REPEAT_LINE }
  }

  // A practice shows no maker about the same pet as the day before: asked about other pets
  // where it can, else asked only when nothing else is left.
  const isShownYesterday = isShownIn(practice ? yesterday : [])

  const apartFromYesterday = (question) => {
    if (!isShownYesterday(question)) return question

    const made = remake(question, new Set(mintsOf(question)), `yesterday|${ round }`)

    return made && !isShownYesterday(made) ? made : question
  }

  const all = [...offCard, ...onCard]
    .map(apartFromCheckups)
    .filter(Boolean)
    .map(apartFromYesterday)
    .map(apartFromEarlier)

  const built = practice ? [...all].sort(byHardness) : all
  const isAllSeen = built.every((question) => earlier.seen.has(question.id))
  const repeats = built.filter(isRepeat).map((question) => question.id)
  const shownYesterday = built.filter(isShownYesterday).map((question) => question.id)
  const seen = new Set([...(isAllSeen ? [] : earlier.seen), ...repeats, ...shownYesterday])

  const always = (lesson.always ?? []).map((name) => `${ lesson.key }.${ name }`)
  const last = new Set([...repeats, ...shownYesterday])
  const mixed = mixOf({ questions: built, count: QUESTIONS_PER_LESSON, seen, always, remake, last })
  const withRetry = retryOf({ remake, chosen: mixed, resting, rng })

  // A pick with no other pets to ask about would come back as the same pets in another order
  // (a tester): it shows its answer on the first miss instead (`reveal`). The same for an order,
  // and for a chart when no other coin has a clear week.
  const withItsRetry = (question) => {
    const retry = withRetry(question)
    const isSamePick = retry.same === true && SHOWN_ON_A_MISS.includes(questionKindOf(question))

    return isSamePick
      ? { ...question, retry: null, reveal: true }
      : { ...question, retry }
  }

  const questions = newsSecond(ideaFirst(rng.shuffle(mixed)), about).map(withItsRetry)
  const ids = questions.map((question) => question.id)

  return { seen: new Set([...seen, ...ids]), questions }
}

// A maker answered right in the last ASKED_REST_DAYS days (asked and not missed since): a
// lesson asks it again only when nothing else is left.
const rightLatelyOf = ({ asked = {}, missed = {} } = {}, day) => {
  const isRightLately = ([id, askedOn]) => isAskedLately(askedOn, day) && !Object.hasOwn(missed, id)

  return new Set(Object.entries(asked).filter(isRightLately).map(([id]) => id))
}

// The keys (seenKeyOf) of what the rounds showed the day before, from school.seenLately.
const yesterdayKeysOf = (seenLately = {}, day) => {
  const isYesterday = ([, seenOn]) => daysFrom(seenOn, day) === 1

  return Object.entries(seenLately).filter(isYesterday).map(([key]) => key)
}

const KEY_BREAKS = /[\s|,.:;!?()"'\u2019]+/

// The same maker about the same pets as one of `keys`: the key has the question's id, and its
// words name the question's pet and every pet it offers.
const isShownIn = (keys) => (question) => {
  const offered = (question.options ?? []).map((option) => option.mint)
  const names = [question.pet?.name, ...offered].filter(Boolean)
  if (names.length === 0) return false

  const isSame = (key) => {
    const words = new Set(key.split(KEY_BREAKS))

    return key.startsWith(`${ question.id }|`) && names.every((name) => words.has(name))
  }

  return keys.some(isSame)
}

// Round 2 is played after rounds 0 and 1, so it knows what they asked.
const roundsUpTo = (round) => {
  const isCount = Number.isInteger(round) && round >= 0

  return isCount ? Array.from({ length: round + 1 }, (_, index) => index) : [round]
}

/**
 * One lesson for these pets on this UTC day: { key, unit, title, teacher, idea, questions }.
 * The same pets on the same day give the same lesson. `round` is the replay that day (0, 1,
 * 2...): a replay asks the makers the earlier rounds did not before it repeats any. No question
 * is about the teacher, whose number the idea card shows, and no two questions show the same
 * pet and number. Each question has a `retry`: the variant to ask after a miss.
 * @param {string} key
 * @param {Object[]} pets The habitat's live PetStates
 * @param {string} day 'YYYY-MM-DD'
 * @param {number} [round]
 * @param {{ ghosts?: number, coins?: number, pen?: Object[] }} [wallet] For the Ghosts idea:
 *   `ghosts` every ghost the wallet holds (the habitat's ghostsTotal), by default the ghosts
 *   among `pets`, and `coins` every coin it holds ("86 of this wallet's 106 coins are ghosts"),
 *   when known. `pen` the habitat's pen ({ mint, symbol, why, kind, of }): its first copycat
 *   joins the New coins idea, its first bag bigger than its pools the Slippage idea.
 * @param {{ asked?: Object, missed?: Object, seenLately?: Object, about?: string|null,
 *   checkupOpen?: string[] }} [history] school.asked ({ [id]: day last asked }) and
 *   school.missed ({ [id]: day }): a maker answered right in the last ASKED_REST_DAYS days waits
 *   while others are left (rightLatelyOf). `seenLately` (school.seenLately): a practice asks no
 *   maker about the same pet as the day before while others are left.
 *   `about`: the mint of the pet in the day's news (Next's news step). It teaches the idea card
 *   when the lesson's teacher rule takes it (teachesWith), else the first question after the
 *   idea one is about it when one fits. `checkupOpen`: the mints whose check-up question is
 *   open today. No question about one of them reads one of its flagged check-up rows, and the
 *   idea card leaves its health number out.
 */
// The news pet as the teacher, when the lesson's own teacher rule takes it on its own, with no
// example pet to fall back on.
const newsTeacherOf = (lesson, list, about) => {
  const pet = about ? list.find((row) => row.address === about) : null
  if (!pet) return null

  const candidate = lesson.teacher([pet], [])

  return candidate?.address === about ? candidate : null
}

/**
 * Whether a lesson opened about this pet (lessonOf's `about`) has it as its teacher, so a line
 * that leads to the lesson can name it: "FALL fell 55% in a day. Today: Dips."
 * @param {string} key
 * @param {Object[]} pets The habitat's live PetStates
 * @param {string} mint
 */
export const teachesWith = (key, pets, mint) => {
  const lesson = lessonByKey(key)
  if (!lesson) return false

  // Together's teacher moves with a crowd, so it is never found among one pet alone.
  const list = inOrder(pets)

  return newsTeacherOf(lesson, list, mint) !== null || lesson.teacher(list)?.address === mint
}

const builtLessonOf = ({ key, pets, day, round, wallet, practice, history }) => {
  const lesson = lessonByKey(key)
  if (!lesson) return null

  const list = inOrder(pets)
  const ghosts = wallet.ghosts ?? list.filter(isGhost).length
  const coins = wallet.coins ?? 0
  const pen = wallet.pen ?? []
  const open = new Set(history.checkupOpen ?? [])

  // A pet whose check-up is open does not teach a card that shows one of its flagged rows,
  // unless it is the day's news (Next holds back draining pools while the check-up waits). Its
  // health stays off the card.
  const showsCheckup = (pet) => {
    const flagged = flaggedRowsOf(pet)

    return open.has(pet.address) && lesson.card.some((row) => flagged.includes(row))
  }

  const isHidingNothing = (pet) => !showsCheckup(pet)
  const usual = lesson.teacher(list)
  const apart = () => {
    return lesson.teacher(list.filter(isHidingNothing), EXAMPLE_PETS.filter(isHidingNothing))
  }

  const ownTeacher = usual !== null && showsCheckup(usual) ? apart() : usual
  const teacher = newsTeacherOf(lesson, list, history.about) ?? ownTeacher
  const about = teacher?.address === history.about ? null : history.about ?? null
  const start = { seen: rightLatelyOf(history, day), questions: [] }
  const hidesHealth = teacher !== null && open.has(teacher.address)
  const idea = teacher ? lesson.idea(teacher, list, { ghosts, coins, pen, hidesHealth }) : null
  const yesterday = yesterdayKeysOf(history.seenLately, day)
  const rounds = roundOf({ lesson, list, day, teacher, idea, practice, about, open, yesterday })
  const { questions } = roundsUpTo(round).reduce(rounds, start)

  return {
    key,
    unit: lesson.unit,
    title: lesson.words.title,
    teacher: teacher ? optionOf(teacher) : null,
    idea,
    questions
  }
}

export const lessonOf = (key, pets, day, round = 0, wallet = {}, history = {}) => {
  return builtLessonOf({ key, pets, day, round, wallet, practice: false, history })
}

/**
 * A practice round of a finished lesson, in the shape of lessonOf: drawn apart from the day's
 * lesson (other numbers and pets where it can), the harder kinds first (a guess or a sum, then
 * a pick, then true or false). `round` is the practice replay that day.
 * @param {string} key
 * @param {Object[]} pets
 * @param {string} day
 * @param {number} [round]
 * @param {{ ghosts?: number, coins?: number, pen?: Object[] }} [wallet]
 * @param {{ asked?: Object, missed?: Object, about?: string|null, checkupOpen?: string[] }}
 *   [history] As for lessonOf
 */
export const practiceLessonOf = (key, pets, day, round = 0, wallet = {}, history = {}) => {
  return builtLessonOf({ key, pets, day, round, wallet, practice: true, history })
}

export const QUIZ_QUESTIONS = 3

// The days a maker answered right rests, today included: the quiz asks it only when it would
// be short otherwise, lessons and pets while others are left.
export const ASKED_REST_DAYS = 7

const dayMs = (day) => Date.parse(`${ day }T00:00:00Z`)

// Asked on one of the last ASKED_REST_DAYS days, today included.
export const isAskedLately = (askedOn, day) => {
  const daysAgo = Math.round((dayMs(day) - dayMs(askedOn)) / DAY)

  return daysAgo >= 0 && daysAgo < ASKED_REST_DAYS
}

// A maker answered wrong comes back from the next day, and leaves once it is answered right.
const daysFrom = (from, to) => Math.round((dayMs(to) - dayMs(from)) / DAY)

/**
 * Whether a maker is due again on `day`: missed on an earlier day and not answered right since.
 * @param {{ missed?: Object }} history school.missed
 * @param {string} day
 * @returns {(id: string) => boolean}
 */
export const isDueAgainFor = ({ missed = {} }, day) => (id) => {
  return Object.hasOwn(missed, id) && daysFrom(missed[id], day) >= 1
}

// Makers due again come first, marked `again`, then makers not asked lately, then the rest.
const quizGroupsOf = (questions, history, day) => {
  const { asked = {} } = history
  const isDueAgain = isDueAgainFor(history, day)
  const isMissed = (question) => isDueAgain(question.id)
  const isRested = (question) => !isMissed(question) && !isAskedLately(asked[question.id], day)
  const isRecent = (question) => !isMissed(question) && !isRested(question)

  return [
    questions.filter(isMissed).map((question) => ({ ...question, again: true })),
    questions.filter(isRested),
    questions.filter(isRecent)
  ]
}

// A quiz asks at most this many questions due again, so missed ones never fill it: the rest
// come from makers not asked lately, across every done lesson.
const QUIZ_AGAIN_AT_MOST = 1

const isAgainTooMany = (chosen) => (question) => {
  const agains = chosen.filter((other) => other.again === true).length

  return question.again === true && agains >= QUIZ_AGAIN_AT_MOST
}

// Questions from a lesson not in the quiz yet first, each group in turn, then any. A maker
// answered right lately (the last group) only fills a quiz that would be short without it. Never
// the same maker, prompt or idea twice, at most one true or false, at most one due again, and no
// question that leaks into another (isLeak).
const quizPicksOf = ([again, rested, recent]) => {
  const chosen = []
  const isNewPrompt = (question) => !chosen.some((other) => other.prompt === question.prompt)
  const isNewLesson = (question) => !chosen.some((other) => other.lesson === question.lesson)

  const fits = (question) => {
    const hasRoom = chosen.length < QUIZ_QUESTIONS
    const isNewMaker = !chosen.some((other) => other.id === question.id)
    const isCapped = isTruthTooMany(chosen)(question) || isAgainTooMany(chosen)(question) ||
      isSumTooMany(chosen)(question) || isSameIdea(chosen)(question)

    const isSound = !isCapped && !leaksInto(chosen)(question)

    return hasRoom && isNewMaker && isNewPrompt(question) && isSound
  }

  const takeFrom = (group, isWanted) => {
    for (const question of group) {
      if (isWanted(question) && fits(question)) chosen.push(question)
    }
  }

  const isAny = () => true

  const passes = [
    { groups: [again, rested], isWanted: isNewLesson },
    { groups: [again, rested], isWanted: isAny },
    { groups: [recent], isWanted: isNewLesson },
    { groups: [recent], isWanted: isAny }
  ]

  passes.forEach(({ groups, isWanted }) => groups.forEach((group) => takeFrom(group, isWanted)))

  return chosen
}

// The quiz already started today (school.quizProgress), built again in the same order, so a
// reload goes on with it. Null when none was started, or one of its makers can't be built now.
const pinnedQuizOf = (questions, progress, day) => {
  if (progress?.day !== day || !(progress.ids?.length > 0)) return null

  const byId = (id) => questions.find((question) => question.id === id)
  const pinned = progress.ids.map(byId)

  return pinned.every(Boolean) ? pinned : null
}

/**
 * A question's maker and numbers, as one key: its id, its prompt and what its options say. Two
 * questions with the same key ask the same thing word for word. The hook saves the keys of
 * today's lesson and practice rounds (`school.seenToday`), so today's quiz leaves them out.
 * @param {{ id: string, prompt: string, options?: Object[] }} question
 */
export const seenKeyOf = (question) => {
  const saysOf = (option) => option.mint ?? option.text ?? option.key ?? ''

  return [question.id, question.prompt, ...(question.options ?? []).map(saysOf)].join('|')
}

/**
 * Today's quiz: 3 questions from the finished lessons, at most one of them true or false. One
 * maker due again (isDueAgainFor) comes first, marked `again: true`, then makers not asked in
 * the last ASKED_REST_DAYS days, from different lessons where it can. A maker answered right in
 * those days only fills a quiz that would be short without it. Never a
 * question today's lessons or practice already asked word for word (`seenToday`, seenKeyOf). A
 * quiz started today (`quizProgress`) comes back the same. Empty when no lesson is done yet.
 * @param {string[]} doneKeys
 * @param {Object[]} pets
 * @param {string} day
 * @param {number} [round] The replay that day
 * @param {{ missed?: Object, asked?: Object, quizProgress?: Object,
 *   checkupOpen?: string[], seenToday?: { day: string, keys: string[] } }} [history] From the
 *   school. `checkupOpen`: the mints whose check-up is open, as in lessonOf.
 */
export const quizOf = (doneKeys, pets, day, round = 0, history = {}) => {
  const keys = LESSON_KEYS.filter((key) => doneKeys.includes(key))
  if (keys.length === 0) return { day, questions: [] }

  const list = inOrder(pets)
  const rng = rngOf(seedOf(['quiz', day, round], list))
  const givenAway = givenAwayOn(new Set(history.checkupOpen ?? []), list)
  const keepsCheckups = (question) => givenAway(question).length === 0
  const seen = new Set(history.seenToday?.day === day ? history.seenToday.keys : [])
  const isNewToday = (question) => !seen.has(seenKeyOf(question))
  const isAskable = both(keepsCheckups, isNewToday)

  const built = rng.shuffle(keys.flatMap((key) => {
    return builtQuestions(lessonByKey(key), list, day, rng).filter(isAskable)
  }))

  const groups = quizGroupsOf(built, history, day)
  const pinned = pinnedQuizOf(groups.flat(), history.quizProgress, day)
  const questions = pinned ?? quizPicksOf(groups)

  return { day, questions }
}

// A pet asks about itself, and mostly in a kind a player gets right by looking at it or by a
// small sum: a choice, then its own week as a chart, then true or false. A worked-out sum or a
// guess some days. A pick is about several pets, so a pet never asks one. Nor does it ask a
// question that hides the pet: the pet asking is on the screen. These are kinds
// (questionKindOf).
const PET_QUESTION_TYPES = ['choice', 'chart', 'truth', 'guess', 'worked']
const PET_GUESS_TYPES = ['guess', 'worked', 'chart', 'choice', 'truth']

// About 1 day in 3 a pet that can asks a guess first.
const PET_GUESS_SHARE = 1 / 3

const isAboutPet = (pet) => (question) => {
  const isOwn = question.pet?.mint === pet.address && question.pet.example === false

  return isOwn && !question.hidePet
}

const bestAbout = (about, types) => {
  const ofType = (type) => about.find((question) => questionKindOf(question) === type)

  return types.map(ofType).find(Boolean) ?? null
}

// The same question in the pet's own words, where it has them.
const inPetVoice = (question) => ({ ...question, prompt: question.voice ?? question.prompt })

// The question a new player is asked first: the pet and another pet, read off their faces.
export const OPENER_ID = 'mood.betterDay'

// Null when no other pet wears a face that tells the two apart.
const openerQuestionOf = (pet, others, day, rng) => {
  const made = betterDayMaker(pet, others, day, { rng })

  return made ? decorated(made, { lesson: MOOD_LESSON, name: 'betterDay', day }) : null
}

/**
 * One question a pet asks about itself, in its own voice where the maker has one. With `opener`
 * (OPENER_ID, a new player) it asks that when it can. Else a maker due again (isDueAgainFor)
 * that can ask about it comes first, marked `again`. Otherwise the first lesson of `keys` (best
 * first) that can ask about it with its own numbers. A guess only comes from a lesson in
 * `guessFrom` (the finished ones), so the sum was taught first. Never a question answered today:
 * not a maker in `answeredToday` (the quiz), nor one from a lesson in `lessonsToday` (finished
 * today). Never a maker in `taken` (another pet asks it today), and a maker in `asked` within
 * ASKED_REST_DAYS stays out while others are left, as in the quiz. The same pet on the same UTC
 * day asks the same question. Null when none of them can.
 * @param {string[]} keys
 * @param {Object} pet A PetState
 * @param {string} day 'YYYY-MM-DD'
 * The opener needs `others`, the habitat's other pets, to compare faces with.
 * @param {{ missed?: Object, guessFrom?: string[], opener?: string,
 *   answeredToday?: string[], lessonsToday?: string[], others?: Object[], asked?: Object,
 *   taken?: string[], checkupOpen?: string[] }} [history] `checkupOpen` as in lessonOf: with
 *   the pet's own check-up open it never asks about one of its flagged check-up rows.
 */
export const petQuestionOf = (keys, pet, day, history = {}) => {
  const { guessFrom = keys, opener = null, answeredToday = [], lessonsToday = [] } = history
  const { others = [], asked = {}, taken = [], checkupOpen = [] } = history
  const rng = rngOf(seedOf(['pet', day], [pet]))
  const givenAway = givenAwayOn(new Set(checkupOpen), [pet])
  const keepsCheckups = (question) => givenAway(question).length === 0
  const types = rng.next() < PET_GUESS_SHARE ? PET_GUESS_TYPES : PET_QUESTION_TYPES
  const isTaught = (question) => !isGuessLike(question) || guessFrom.includes(question.lesson)
  const isNewToday = (question) => {
    const isFree = !answeredToday.includes(question.id) && !taken.includes(question.id)

    return isFree && !lessonsToday.includes(question.lesson)
  }

  const isRested = (question) => !isAskedLately(asked[question.id], day)

  const first = opener === OPENER_ID ? openerQuestionOf(pet, others, day, rng) : null
  if (first) return inPetVoice(first)

  const asks = keys.map((key) => {
    const lesson = lessonByKey(key)
    const built = lesson ? builtQuestions(lesson, [pet], day, rng) : []

    return built.filter(isAboutPet(pet)).filter(isTaught).filter(isNewToday).filter(keepsCheckups)
  })

  const isDueAgain = isDueAgainFor(history, day)
  const again = asks.flat().find((question) => isDueAgain(question.id))
  if (again) return inPetVoice({ ...again, again: true })

  const bestIn = (lists) => lists.map((about) => bestAbout(about, types)).find(Boolean)
  const rested = asks.map((about) => about.filter(isRested))
  const best = bestIn(rested) ?? bestIn(asks)

  return best ? inPetVoice(best) : null
}

/**
 * Whether a response answers a question: the mint (pick), the option key (choice), true or
 * false (truth), or a number on the answer's stop or close enough to it (guess). A guess is
 * always an estimate; guessResultOf says which of the two it was, so a near miss reads "Close
 * enough", not "Right!".
 */
export const isRightAnswer = (question, response) => {
  if (question.type === 'guess') return guessResultOf(question, response) !== 'wrong'

  return response === question.answer
}

export { guessResultOf }
