import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import { formatCount, formatUsd, maskName, roundSignificant } from '@/app/lib/format'
import { isCantSell } from '@/app/lib/habitat/copycats'
import { isHealthKnown } from '@/app/lib/pet/engine/health'

// The numbers lessons read from a pet, and the tools to pick pets and draw questions fairly.
// Every number comes from the live PetState: its check-up rows (vitals), price, holding, energy
// and health. A number the app shows as unknown is null here and never reaches a question.

// The check-up rows a lesson can read. Each row's `value` is the number behind what it shows.
const VITAL_METRICS = [
  'change24h',
  'change1h',
  'liquidity',
  'liquidityChange',
  'trades',
  'volume',
  'marketCap',
  'gtScore',
  'topHolders',
  'mintAuthority',
  'freezeAuthority',
  'holders',
  'bag',
  'peg'
]

const finiteOrNull = (value) => (Number.isFinite(value) ? value : null)

const isKnownValue = (value) => typeof value === 'boolean' || Number.isFinite(value)

const vitalOf = (pet, key) => {
  const vital = (pet.vitals ?? []).find((row) => row.key === key)
  if (!vital || vital.verdict === 'unknown') return null

  return isKnownValue(vital.value) ? vital.value : null
}

const positiveOrNull = (value) => (Number.isFinite(value) && value > 0 ? value : null)

// CoinGecko's coin numbers cover every market the coin trades on. The trades count only its
// pools on Solana, so a whole-market volume over them is no trade size.
const isWholeMarket = (pet, key) => {
  const vital = (pet.vitals ?? []).find((row) => row.key === key)

  return vital?.source?.endpoint === ENDPOINTS.coinMarkets
}

// Energy only means something when the volume behind it is known.
const energyOf = (pet) => (vitalOf(pet, 'volume') === null ? null : finiteOrNull(pet.energy))

const OTHER_METRICS = {
  price: (pet) => positiveOrNull(pet.priceUsd),
  value: (pet) => positiveOrNull(pet.holding?.valueUsd),
  listed: (pet) => positiveOrNull(pet.holding?.listedValueUsd),
  amount: (pet) => positiveOrNull(pet.holding?.amount),
  energy: energyOf,
  move24h: (pet) => {
    const change = vitalOf(pet, 'change24h')

    return change === null ? null : Math.abs(change)
  },
  health: (pet) => (isHealthKnown(pet) ? finiteOrNull(pet.health) : null),
  tradeSize: (pet) => {
    if (isWholeMarket(pet, 'volume')) return null

    const volume = vitalOf(pet, 'volume')
    const trades = vitalOf(pet, 'trades')

    return volume !== null && trades > 0 ? volume / trades : null
  },
  coinsOut: (pet) => {
    const cap = vitalOf(pet, 'marketCap')
    const price = positiveOrNull(pet.priceUsd)

    return cap !== null && price !== null ? cap / price : null
  }
}

/**
 * One number of a pet, or null when the app does not know it.
 * @param {Object} pet A PetState
 * @param {string} metric A check-up row key, or price, value, listed (the bag at the listed
 *   price, before the cap at its pools), amount, energy, health, tradeSize
 *   (dollars a trade) or coinsOut (market cap over price)
 */
export const numberOf = (pet, metric) => {
  if (VITAL_METRICS.includes(metric)) return vitalOf(pet, metric)

  return OTHER_METRICS[metric]?.(pet) ?? null
}

export const hasNumber = (metric) => (pet) => numberOf(pet, metric) !== null

// Token names are picked by anyone, so a slur or a swear in one shows as asterisks.
export const nameOf = (pet) => maskName(pet.symbol || pet.name || 'this coin')

export const isGhost = (pet) => pet.stage === 'ghost'

export const isAlive = (pet) => !isGhost(pet)

// A big count for people, the way dollars are shortened: 1.2K, 340M.
export const formatAmount = (count) => {
  return count >= 999.5 ? formatUsd(count).slice(1) : formatCount(count)
}

// A coin count for people: whole numbers from 100 up, four significant digits below, half
// rounding up.
export const formatCoins = (coins) => {
  if (!Number.isFinite(coins)) return 'unknown'
  if (coins >= 100) return formatCount(coins)

  return String(roundSignificant(coins, 4))
}

// The sample pets, for habitats with too few pets of their own. Always marked as examples.
// Never an egg: the only egg question (which coin is newest) asks about the wallet's own pets,
// and a sample egg in a real wallet's lesson looks like a pet the wallet holds. A sample pet
// that is an egg on day 1 stands in as it is on day 2, hatched.
const HATCHED_DAY = 2

const hatchedStateOf = ([key, card]) => {
  if (card.state.stage !== 'egg') return card.state

  return demoCardsOn(HATCHED_DAY)[key]?.state ?? null
}

const isHatchedState = (state) => state !== null && state.stage !== 'egg'

export const EXAMPLE_PETS = Object.entries(DEMO_CARDS)
  .map(hatchedStateOf)
  .filter(isHatchedState)
  .map((state) => ({ ...state, example: true }))

/**
 * The state to draw for a question's pet, by mint: the habitat's own pet when it holds it, else
 * the example. Own pets win, so a sample pet is drawn as it is today, the same state its
 * question was built from, never as it was on day 1.
 * @param {Object[]} pets The PetStates the question was built from
 */
export const stateFinderOf = (pets) => {
  const states = new Map(EXAMPLE_PETS.map((pet) => [pet.address, pet]))

  for (const pet of pets) states.set(pet.address, pet)

  return (mint) => states.get(mint) ?? null
}

// A copycat or a bag bigger than its pools has a price that says little, so it never teaches.
// A `resting` pet is held but sits this question out: the lesson's teacher, whose numbers the
// idea card just showed, or a pet another question already asked about.
const isTeaching = (pet) => !isCantSell(pet) && pet.resting !== true

/**
 * The pets a question can use, as two pools: the habitat's own (shuffled) and examples it does
 * not already hold (shuffled). Both only those that pass `isUsable`, and never a coin that
 * likely can't be sold. A question about two pets or more takes them all from one pool, so it
 * never mixes the wallet's own pets with examples.
 */
export const poolsOf = (pets, isUsable, rng) => {
  const own = pets.filter(isTeaching).filter(isUsable)
  const held = new Set(pets.map((pet) => pet.address))
  const isNew = (pet) => !held.has(pet.address)
  const examples = EXAMPLE_PETS.filter(isNew).filter(isUsable)

  return [rng.shuffle(own), rng.shuffle(examples)]
}

// The own pets first, then the examples, for a question about one pet.
export const poolOf = (pets, isUsable, rng) => poolsOf(pets, isUsable, rng).flat()

// Two numbers are clearly apart when they differ by 20% of the bigger one, and percents also
// by 2 points, so a pick question never hangs on a near-tie.
export const MARGIN = { share: 0.2, points: 2 }

const PERCENT_METRICS = [
  'change24h',
  'change1h',
  'move24h',
  'liquidityChange',
  'topHolders',
  'bag',
  'energy',
  'health',
  'gtScore'
]

export const isApart = (metric, a, b) => {
  const gap = Math.abs(a - b)
  const bigger = Math.max(Math.abs(a), Math.abs(b))
  const enoughPoints = !PERCENT_METRICS.includes(metric) || gap >= MARGIN.points

  return bigger > 0 && gap >= MARGIN.share * bigger && enoughPoints
}

const firstApart = (pool, metric, count) => {
  const chosen = []

  for (const pet of pool) {
    const value = numberOf(pet, metric)
    const fits = chosen.every((other) => isApart(metric, value, numberOf(other, metric)))

    if (value !== null && fits) chosen.push(pet)
    if (chosen.length === count) break
  }

  return chosen
}

const isOwn = (pet) => pet.example !== true

/**
 * Up to `count` pets from the pool whose `metric` values are all clearly apart. When the
 * habitat's own pets alone make 2 or more, only they are used: an example never pads a
 * question its own pets can carry. Fewer than 2 means no pick question can be made.
 */
export const apartPets = (pool, metric, count) => {
  const own = firstApart(pool.filter(isOwn), metric, count)

  return own.length >= 2 ? own : firstApart(pool, metric, count)
}

// The same seeded random as the sample days, so the same pets on the same day give the same
// lesson.
export { rngOf } from '@/app/lib/seeded'
