import { formatDuration, formatPrice, formatUsd, plural } from '@/app/lib/format'
import { MINTS } from '@/app/lib/solana/constants'
import { isHealthKnown } from '@/app/lib/pet/engine/health'
import { APPETITE, CONDITION, MOOD, STAGE } from '@/app/lib/pet/engine/names'
import { APPETITE_LIMITS } from '@/app/lib/pet/engine/thresholds'
import {
  bagShareWords,
  moveWords,
  percentWords,
  sinceWords,
  windowWords
} from '@/app/lib/pet/engine/words'

// Whether the pet can eat, that is take a little more of the coin, bought with USDC. The rows
// are in order and the first match wins: never fed, sick, no price, a bag too big to sell
// (full), then peckish with the day's move as its reason. Sick comes before no price, so a spam
// token with a fake pool and no price still says what is wrong with it.
//
// A price move never makes a pet hungry or full: food comes from the meal plan, not from a dip
// or a jump. The move stays in the reason, with both sides. `caution` marks a sick pet and a
// crash, for a plain caution line where a meal is bought.

const { sickHealthBelow, hungryAtOrBelow, crashAtOrBelow, settledHourBelow } = APPETITE_LIMITS

// SOL pays the network fees and is never bought or sold here, and USDC is the food itself.
const NEVER_FED_MINTS = new Map([
  [MINTS.wrappedSol, 'SOL'],
  [MINTS.wrappedSol2022, 'SOL'],
  [MINTS.usdc, 'USDC']
])

const capitalized = (text) => `${ text[0].toUpperCase() }${ text.slice(1) }`

// 'Down 14% today', 'Up 3% today', or 'Flat today' when the move rounds to nothing.
const todayWords = (change) => {
  const move = moveWords(change)

  return move
    ? `${ capitalized(move) } today`
    : 'Flat today'
}

const hourWords = (change) => moveWords(change) ?? 'flat'

const has = (condition) => ({ pet }) => pet.conditions.includes(condition)

const isDip = ({ signals }) => signals.scaled24 !== null && signals.scaled24 <= hungryAtOrBelow

// The thing that makes it sick, said after the dip when there is one, so the contrast shows:
// 'Down 30% today, but its liquidity is down 45% since yesterday.'
const sickWords = (context, fact) => {
  if (!isDip(context)) return `${ capitalized(fact) }.`

  return `${ todayWords(context.signals.change24) }, but ${ fact }.`
}

const packingFact = ({ signals }) => {
  const pressure = signals.sellPressure
  const sellers = pressure.topSellersCount === null
    ? 'a few wallets'
    : plural(pressure.topSellersCount, 'wallet')

  return `${ sellers } sold ${ formatUsd(pressure.topSellersVolumeUsd) } of it in ` +
    `${ windowWords(pressure.windowMinutes) }`
}

const thinFact = ({ signals }) => {
  const trend = signals.liquidityTrend

  return `its liquidity is down ${ percentWords(trend.dropPercent) } ${ sinceWords(trend.sinceMs) }`
}

const weakFact = ({ pet }) => `its health is only ${ pet.health } out of 100`

const isGhost = ({ pet }) => pet.stage === STAGE.GHOST
const isEgg = ({ pet }) => pet.stage === STAGE.EGG
const isNeverFed = ({ pet }) => NEVER_FED_MINTS.has(pet.address)
const isStablecoin = ({ signals }) => signals.isStablecoin
const hasNoPrice = ({ signals }) => signals.priceUsd === null
const isWeak = ({ pet }) => isHealthKnown(pet) && pet.health < sickHealthBelow
const isEcstatic = ({ pet }) => pet.mood === MOOD.ECSTATIC
const isNew = ({ signals }) => signals.launchedMsAgo !== null
const hasNoDay = ({ signals }) => signals.scaled24 === null
const isNotADip = (context) => !isDip(context)
const isCrash = ({ signals }) => signals.scaled24 <= crashAtOrBelow
const isUnchecked = ({ pet }) => !isHealthKnown(pet)
const hasNoHour = ({ signals }) => signals.scaled1 === null

const isSwinging = ({ signals }) => Math.abs(signals.scaled1) >= settledHourBelow

const always = () => true

// Each reason says both sides: what the move does to a meal, and that it can go on. Never what
// to do with the money.
const fullWords = ({ signals }) => {
  return `${ todayWords(signals.change24) }, so a meal buys fewer coins. It can still rise further.`
}

const swingingWords = ({ signals }) => {
  const today = todayWords(signals.change24)
  const hour = hourWords(signals.change1)

  return `${ today } and ${ hour } in the last hour. The price is swinging.`
}

const hungryWords = ({ signals }) => {
  const today = todayWords(signals.change24)

  return `${ today }, so a meal buys more coins than yesterday. It can still fall further.`
}

const APPETITE_ROWS = [
  {
    level: APPETITE.NONE,
    isMatch: isGhost,
    reason: () => 'Ghosts don\'t eat.'
  },
  {
    level: APPETITE.NONE,
    isMatch: isEgg,
    reason: () => 'Still an egg. It eats once it\'s a day old.'
  },
  {
    level: APPETITE.NONE,
    isMatch: isNeverFed,
    reason: ({ pet }) => `${ NEVER_FED_MINTS.get(pet.address) } is never bought here.`
  },
  {
    level: APPETITE.NONE,
    isMatch: isStablecoin,
    reason: ({ pet }) => `${ pet.symbol } is pegged to $1, so its price hardly moves.`
  },
  {
    level: APPETITE.SICK,
    isMatch: has(CONDITION.PACKING),
    reason: (context) => sickWords(context, packingFact(context))
  },
  {
    level: APPETITE.SICK,
    isMatch: has(CONDITION.THIN),
    reason: (context) => sickWords(context, thinFact(context))
  },
  {
    level: APPETITE.SICK,
    isMatch: isWeak,
    reason: (context) => sickWords(context, weakFact(context))
  },
  {
    level: APPETITE.NONE,
    isMatch: hasNoPrice,
    reason: ({ pet }) => `No price for ${ pet.symbol }, so it can't be fed.`
  },
  {
    level: APPETITE.FULL,
    isMatch: has(CONDITION.STUCK),
    reason: ({ signals }) => {
      return `Your bag is already ${ bagShareWords(signals.bagShare) }. More would be harder to ` +
        'sell.'
    }
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isNew,
    reason: ({ signals }) => {
      return `Launched ${ formatDuration(signals.launchedMsAgo) } ago. Too new to ask for food.`
    }
  },
  {
    level: APPETITE.PECKISH,
    isMatch: hasNoDay,
    reason: ({ signals }) => `No 24 hour price yet. It is at ${ formatPrice(signals.priceUsd) }.`
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isEcstatic,
    reason: fullWords
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isNotADip,
    reason: ({ signals }) => `${ todayWords(signals.change24) }. It eats any day.`
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isCrash,
    reason: ({ signals }) => `${ todayWords(signals.change24) }. Nobody knows where it lands.`,
    caution: true
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isUnchecked,
    reason: ({ signals }) => `${ todayWords(signals.change24) }. Still checking its health.`
  },
  {
    level: APPETITE.PECKISH,
    isMatch: hasNoHour,
    reason: ({ signals }) => `${ todayWords(signals.change24) }. The last hour isn't known yet.`
  },
  {
    level: APPETITE.PECKISH,
    isMatch: isSwinging,
    reason: swingingWords
  },
  {
    level: APPETITE.PECKISH,
    isMatch: always,
    reason: hungryWords
  }
]

const isSickRow = (row) => row.level === APPETITE.SICK

// context: { pet, signals, mood }. The pet needs its address, symbol, stage, mood, health,
// conditions and vitals filled in.
export const appetiteRowOf = (context) => APPETITE_ROWS.find((row) => row.isMatch(context))

/**
 * @returns {import('@/app/lib/pet/contract').Appetite}
 */
export const appetiteOf = (context) => {
  const row = appetiteRowOf(context)

  const caution = isSickRow(row) || row.caution === true

  return { level: row.level, reason: row.reason(context), caution }
}
