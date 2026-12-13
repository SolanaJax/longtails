import { afterEach, describe, expect, it } from 'vitest'
import { DEMO_CARDS, demoCardsOn } from '@/app/lib/demo'
import {
  LESSONS,
  LESSON_KEYS,
  OPENER_ID,
  QUESTIONS_PER_LESSON,
  SAME_IDEAS,
  SUM_KINDS,
  isRightAnswer,
  lessonByKey,
  lessonOf,
  petQuestionOf,
  practiceLessonOf,
  questionKindOf,
  quizOf
} from '@/app/lib/school/lessons'
import { newGameBook } from '@/app/lib/game/book'
import { HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'
import { EXAMPLE_PETS, numberOf, rngOf, stateFinderOf } from '@/app/lib/school/numbers'
import { petQuizOf } from '@/app/lib/school/petQuiz'
import { REAL_WALLET_PETS } from '@/app/lib/school/realWallet.fixture'
import { fetchShareOf, saleFetches } from '@/app/lib/school/slippage'

// The answer checks below read the pets' raw fields with code of their own, so a maker that
// works out a wrong answer is caught even when its own sums agree with themselves.

const SAMPLE = Object.values(DEMO_CARDS).map((card) => card.state)

const sampleOf = (key) => DEMO_CARDS[key].state

// Every optional number missing: no check-up numbers, price, holding, energy or appetite reason.
const blank = (pet, index) => ({
  ...pet,
  address: `Blank${ index }`,
  symbol: `BLANK${ index }`,
  vitals: pet.vitals.map((vital) => ({ ...vital, value: null, verdict: 'unknown' })),
  priceUsd: null,
  holding: null,
  energy: null,
  energyText: '',
  health: null,
  appetite: { level: 'none', reason: '' }
})

// Every pet bought today: an egg, except the ghosts. New mints, so the sample pets can still
// stand in.
const asEgg = (pet, index) => {
  const egg = { ...pet, address: `Egg${ index }`, symbol: `EGG${ index }`, stage: 'egg' }

  return pet.stage === 'ghost' ? pet : egg
}

// One-day moves in percent, for made-up daily prices. Each pet gets them in another order and
// size, so their worst and best days fall apart.
const PAST_MOVES = [
  2.1, -4.3, 6.8, -1.2, 11.5, -17.4, 3.3, -0.8, 8.9, -9.6, 1.7, -2.5, 14.2, -6.1, 0.9,
  -3.8, 5.4, -12.7, 2.6, -1.9, 7.3, -24.5, 4.4, -0.5, 9.8, -7.2, 1.1, -5.6, 18.3, -2.2
]

const DAY_MS = 24 * 60 * 60 * 1000

const PAST_START = Date.parse('2026-11-07T00:00:00Z')

// Coingecko's market_chart in daily steps: one price at 00:00 UTC for 30 days, then the price
// now, part way into today. The last close is the pet's price.
const dailyPricesOf = (pet, index) => {
  const turn = (index * 7) % PAST_MOVES.length
  const scale = 0.7 + 0.13 * (index % 6)
  const moves = [...PAST_MOVES.slice(turn), ...PAST_MOVES.slice(0, turn)].map((m) => m * scale)
  const closes = moves.reduceRight((later, move) => [later[0] / (1 + move / 100), ...later], [
    pet.priceUsd
  ])

  const points = closes.map((close, day) => ({ t: PAST_START + day * DAY_MS, close }))
  const now = { t: PAST_START + 30 * DAY_MS + 10 * 60 * 60 * 1000, close: pet.priceUsd }

  return [...points, now]
}

const CALM_MOVE = 0.4

// A pet on a calm day: under 1% either way, a calm face, and its 30 daily prices. It is a coin of
// its own, so the sample pets can still stand in where nothing else fits, as in a real wallet.
const onACalmDay = (pet, index) => {
  const isPriced = pet.stage !== 'ghost' && pet.priceUsd > 0
  if (!isPriced || pet.isStablecoin) return pet

  const calm = (vital) => {
    if (vital.key !== 'change24h' || vital.value === null) return vital

    return { ...vital, value: vital.value < 0 ? -CALM_MOVE : CALM_MOVE }
  }

  return {
    ...pet,
    address: `Calm${ index }`,
    symbol: `CALM${ index }`,
    mood: 'calm',
    vitals: pet.vitals.map(calm),
    dailyPrices: dailyPricesOf(pet, index)
  }
}

const HABITATS = {
  sample: SAMPLE,
  eggs: SAMPLE.map(asEgg),
  onePet: [sampleOf('moonToken')],
  stablecoins: [sampleOf('stablecoin'), sampleOf('depeggedStablecoin')],
  missing: SAMPLE.slice(0, 3).map(blank),
  pastDays: SAMPLE.map(onACalmDay),
  empty: []
}

const dayOf = (index) => `2026-12-${ String(index + 1).padStart(2, '0') }`

const DAYS = Array.from({ length: 12 }, (_, index) => dayOf(index))

// Raw fields, read without the school's own helpers.
const rowOf = (pet, key) => {
  const row = pet.vitals.find((vital) => vital.key === key)
  if (!row || row.verdict === 'unknown') return null

  return row.value
}

const RAW = {
  price: (pet) => pet.priceUsd,
  value: (pet) => pet.holding.valueUsd,
  amount: (pet) => pet.holding.amount,
  energy: (pet) => pet.energy,
  health: (pet) => pet.health,
  move24h: (pet) => Math.abs(rowOf(pet, 'change24h')),
  tradeSize: (pet) => {
    const isWholeMarket = pet.vitals.find((row) => row.key === 'volume')?.source?.endpoint ===
      '/coins/markets'

    return isWholeMarket ? null : rowOf(pet, 'volume') / rowOf(pet, 'trades')
  },
  coinsOut: (pet) => rowOf(pet, 'marketCap') / pet.priceUsd,
  worstDay: (pet) => rawWorstDayOf(pet).change,
  worstFall: (pet) => -rawWorstDayOf(pet).change
}

// A pet's past days from its raw daily prices: two prices 24 hours apart (give or take 2) make
// a day, named by the UTC day it starts.
const rawPastDaysOf = (pet) => {
  const points = pet.dailyPrices ?? []

  return points.slice(1).flatMap((end, index) => {
    const start = points[index]
    if (Math.abs(end.t - start.t - DAY_MS) > 2 * 60 * 60 * 1000) return []

    const day = new Date(start.t).toISOString().slice(0, 10)

    return [{ day, change: (end.close / start.close - 1) * 100 }]
  })
}

// The days a chart draws: the same pairs with their two prices, without a today that is not
// over yet (its last price comes before the next 00:00 UTC).
const rawFinishedDaysOf = (pet) => {
  const points = pet.dailyPrices ?? []

  return points.slice(1).flatMap((end, index) => {
    const start = points[index]
    const day = new Date(start.t).toISOString().slice(0, 10)
    const isWhole = Math.abs(end.t - start.t - DAY_MS) <= 2 * 60 * 60 * 1000
    const isOver = end.t >= Date.parse(`${ day }T00:00:00Z`) + DAY_MS
    if (!isWhole || !isOver) return []

    return [{ day, from: start.close, to: end.close, change: (end.close / start.close - 1) * 100 }]
  })
}

const rawWorstDayOf = (pet) => {
  return rawPastDaysOf(pet).reduce((worst, past) => (past.change < worst.change ? past : worst))
}

const rawBestDayOf = (pet) => {
  return rawPastDaysOf(pet).reduce((best, past) => (past.change > best.change ? past : best))
}

// The past day a fact names must be the one its words say it is: the worst, or the best.
const pastDayOf = (fact, petOf, pick) => {
  const past = pick(petOf(fact.mint))
  if (past.day !== fact.day) throw new Error(`${ fact.day } is not the day, ${ past.day } is`)

  return past
}

const rawOf = (pet, metric) => {
  const value = RAW[metric] ? RAW[metric](pet) : rowOf(pet, metric)
  const isMissing = value === null || value === undefined
  if (isMissing) throw new Error(`${ metric } unknown on ${ pet.symbol }`)

  return value
}

const coinsFor = (buys) => buys.reduce((total, buy) => total + buy.usd / buy.price, 0)

// A sum a player can redo starts from a number rounded as the screen shows it (`fact.shown`).
// That number must be the real one, rounded: within half a dollar or a point, or 5%.
const inputOf = (fact, raw) => {
  if (!Number.isFinite(fact.shown)) return raw
  if (Math.abs(fact.shown - raw) > Math.max(0.5, 0.05 * Math.abs(raw))) {
    throw new Error(`shown ${ fact.shown } is not ${ raw }`)
  }

  return fact.shown
}

// A number worked out from numbers rounded as shown: within 1 point or 2% of the real one.
const nearOf = (real, shown) => {
  if (Math.abs(shown - real) > Math.max(1, 0.02 * Math.abs(real))) {
    throw new Error(`worked out ${ shown }, the real number is ${ real }`)
  }

  return shown
}

// Dollars as formatCents shows them: to the cent under $1,000, whole dollars from there.
const centsOf = (value) => {
  if (Math.abs(value) >= 999.995) return Math.round(value)

  return Math.round(Number((value * 100).toPrecision(12))) / 100
}

const averageFor = (buys) => {
  const spent = buys.reduce((total, buy) => total + buy.usd, 0)

  return spent / coinsFor(buys)
}

const walletShareFor = (fact, petOf) => {
  const values = fact.mints.map((mint) => rawOf(petOf(mint), 'value'))
  const total = values.reduce((sum, value) => sum + value, 0)

  return rawOf(petOf(fact.mint), 'value') / total * 100
}

const optionPets = (question, petOf) => question.options.map((option) => petOf(option.mint))

const bestMint = (question, petOf, sign) => {
  const { metric } = question.fact
  const pets = optionPets(question, petOf)
  const ranked = [...pets].sort((a, b) => sign * (rawOf(b, metric) - rawOf(a, metric)))

  return ranked[0].address
}

const onlyMint = (pets, isYes) => {
  const yes = pets.filter(isYes)
  if (yes.length !== 1) throw new Error(`${ yes.length } right options`)

  return yes[0].address
}

const isGhostPet = (pet) => pet.stage === 'ghost'

const signOf = (pet) => Math.sign(rawOf(pet, 'change24h'))

// The way most of the pets went: the one going the other way is the answer.
const oddOneOut = (pets) => {
  const downs = pets.filter((pet) => signOf(pet) < 0).length
  const crowd = downs > pets.length - downs ? -1 : 1

  return onlyMint(pets, (pet) => signOf(pet) !== crowd)
}

// A stablecoin's price in a sum: as shown, and, for a real pet, its peg row rounded.
const pegInputOf = (fact, petOf) => {
  if (!fact.mint) return fact.price

  const raw = rawOf(petOf(fact.mint), fact.metric)
  if (Math.abs(fact.price - raw) > 0.005) throw new Error(`price ${ fact.price } is not ${ raw }`)

  return fact.price
}

const pegGapFor = (pet) => Math.abs(1 - rawOf(pet, 'peg'))

// How much a coin's size shrinks its moves, as the mood and appetite count them (the moveFactor
// of pet/engine/size.js: coins under $1B are read as they move).
const SIZE_FACTORS = [
  { from: 10e9, factor: 0.4 },
  { from: 1e9, factor: 0.6 },
  { from: -Infinity, factor: 1 }
]

const sizeFactorOf = (cap) => {
  if (cap === null) return 1

  return SIZE_FACTORS.find((row) => cap >= row.from).factor
}

// What the answer must be, from the fact and the raw numbers: a mint, a boolean, an option key,
// or { number } for a question whose answer is a number.
const ORACLE = {
  most: (question, petOf) => bestMint(question, petOf, 1),
  least: (question, petOf) => bestMint(question, petOf, -1),
  only: (question, petOf) => {
    return onlyMint(optionPets(question, petOf), (pet) => rowOf(pet, question.fact.metric) === true)
  },
  onlyGhost: (question, petOf) => onlyMint(optionPets(question, petOf), isGhostPet),
  above: ({ fact }, petOf) => rawOf(petOf(fact.mint), fact.metric) > fact.than,
  below: ({ fact }, petOf) => rawOf(petOf(fact.mint), fact.metric) < fact.than,
  compare: ({ fact }, petOf) => {
    return rawOf(petOf(fact.mint), fact.metric) > rawOf(petOf(fact.other), fact.metric)
  },
  compareBelow: ({ fact }, petOf) => {
    return rawOf(petOf(fact.mint), fact.metric) < rawOf(petOf(fact.other), fact.metric)
  },
  restShare: ({ fact }, petOf) => ({ number: 100 - rawOf(petOf(fact.mint), 'topHolders') }),
  topVerdict: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const share = rawOf(pet, 'topHolders')
    const { watchAbove, badAbove } = HEALTH_LIMITS.top10Percent
    const onTheLines = share > badAbove ? 'bad' : (share > watchAbove ? 'watch' : 'good')
    const verdict = pet.vitals.find((row) => row.key === 'topHolders').verdict
    if (verdict !== onTheLines) throw new Error(`the check-up says ${ verdict }`)

    return verdict
  },

  // Each token account a ghost holds keeps 0.00203928 SOL, given back when it is closed.
  restAll: ({ fact }) => ({ number: fact.ghosts * 0.00203928 }),
  flag: ({ fact }, petOf) => rowOf(petOf(fact.mint), fact.metric) === true,
  appetite: ({ fact }, petOf) => petOf(fact.mint).appetite.level === fact.level,
  sellable: ({ fact, type }, petOf) => {
    const sellable = !isGhostPet(petOf(fact.mint))

    return type === 'truth' ? sellable : (sellable ? 'yes' : 'no')
  },
  value: ({ fact }, petOf) => ({ number: rawOf(petOf(fact.mint), fact.metric) }),
  perTrade: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)

    return { number: inputOf(fact, rawOf(pet, 'volume')) / rawOf(pet, 'trades') }
  },
  poolTurns: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const volume = inputOf({ shown: fact.volume }, rawOf(pet, 'volume'))
    const pools = inputOf({ shown: fact.pools }, rawOf(pet, 'liquidity'))

    return { number: volume / pools }
  },
  scaled: ({ fact }, petOf) => {
    const raw = rawOf(petOf(fact.mint), fact.metric)
    if (!Number.isFinite(fact.shown)) return { number: raw * fact.by }

    return { number: centsOf(inputOf(fact, raw) * fact.by) }
  },
  share: ({ fact }, petOf) => ({ number: fact.part / rawOf(petOf(fact.mint), 'liquidity') * 100 }),
  bagKind: ({ fact }, petOf) => {
    const bag = rawOf(petOf(fact.mint), 'bag')
    if (bag >= 2 && bag < 10) throw new Error('bag in the unclear middle')

    return bag < 2 ? 'small' : 'big'
  },
  sign: ({ fact }, petOf) => (rawOf(petOf(fact.mint), fact.metric) < 0 ? fact.below : fact.above),
  energyKind: ({ fact }, petOf) => {
    const energy = rawOf(petOf(fact.mint), 'energy')
    if (energy > 40 && energy < 60) throw new Error('energy in the unclear middle')

    return energy >= 60 ? 'more' : 'less'
  },
  face: ({ fact }, petOf) => petOf(fact.mint).mood,
  ownFace: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const isUp = rawOf(pet, 'change24h') > 0
    const faces = isUp ? UP_FACES : DOWN_FACES
    if (hidesItsFace(pet)) throw new Error('the face is hidden')
    if (!faces.includes(pet.mood)) throw new Error('the face does not say it')

    return isUp ? 'up' : 'down'
  },
  bigScale: ({ fact }, petOf) => {
    if (rawOf(petOf(fact.mint), 'marketCap') < 1e9) throw new Error('not a big coin')

    return 'more'
  },
  constant: () => null,
  average: ({ fact }) => ({ number: averageFor(fact.buys) }),
  averageBelow: ({ fact }) => averageFor(fact.buys) < fact.than,
  averageIs: ({ fact }) => Math.abs(averageFor(fact.buys) - fact.than) < fact.than * 0.005,
  averageAbove: ({ fact }) => averageFor(fact.buys) > fact.than,
  coins: ({ fact }) => {
    if (!fact.coins) return { number: coinsFor(fact.buys) }

    return { number: nearOf(coinsFor(fact.buys), fact.coins.reduce((sum, got) => sum + got, 0)) }
  },

  // The coins $30 buys three ways over the pet's raw last 30 daily closes (00:00 UTC, a day
  // apart), or a sample coin's own 30 days: all on the first day, a thirtieth each day, all on
  // the last.
  pickPlan: (question, petOf) => {
    const pet = petOf(question.fact.mint)
    const points = pet.dailyPrices ?? []
    const isADayOn = (point, index) => {
      return index === 0 || Math.abs(point.t - points[index - 1].t - DAY_MS) <= 2 * 60 * 60 * 1000
    }

    const closes = pet.sampleMonth ?? points.filter(isADayOn).slice(-30).map((point) => point.close)
    const counts = {
      first: 30 / closes[0],
      daily: closes.reduce((sum, close) => sum + 1 / close, 0),
      last: 30 / closes.at(-1)
    }

    return Object.entries(counts).sort(([, a], [, b]) => b - a)[0][0]
  },
  cheapest: (question) => {
    const ranked = [...question.options].sort((a, b) => a.value - b.value)

    return ranked[0].key
  },
  lowerBuysMore: ({ fact }) => {
    const [high, low] = [...fact.buys].sort((a, b) => b.price - a.price)

    return coinsFor([low]) > coinsFor([high])
  },
  planCost: ({ fact }) => ({ number: fact.usd * fact.days / fact.every }),
  moreCoins: ({ fact }, petOf) => {
    const drop = rawOf(petOf(fact.mint), 'change24h')
    const [before, now] = fact.coins

    return { number: nearOf(-drop / (100 + drop) * 100, (now / before - 1) * 100) }
  },
  trimThen: ({ fact }, petOf) => {
    const value = rawOf(petOf(fact.mint), 'value')
    const outcome = value * 0.75 * fact.move + (fact.cash ? value * 0.25 : 0)

    return fact.op === 'below' ? outcome < fact.than : outcome > fact.than
  },
  trimTotal: ({ fact }, petOf) => {
    const value = inputOf(fact, rawOf(petOf(fact.mint), 'value'))
    const quarter = centsOf(value / 4)
    const kept = centsOf(value - quarter)

    return { number: centsOf(centsOf(kept * fact.move) + quarter) }
  },
  dayKind: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const scaled = rawOf(pet, 'change24h') / sizeFactorOf(rowOf(pet, 'marketCap'))
    if (Math.abs(scaled + 8) <= 1 || Math.abs(scaled + 24) <= 1) throw new Error('day on a line')

    return scaled <= -24 ? 'crash' : (scaled <= -8 ? 'dip' : 'none')
  },
  walletShare: ({ fact }, petOf) => {
    const share = walletShareFor(fact, petOf)
    const shown = share >= 9.95 ? Math.round(share) : Math.round(share * 10) / 10

    return { number: (fact.shown ? shown : share) * fact.by }
  },
  walletMove: ({ fact }, petOf) => {
    const share = nearOf(walletShareFor(fact, petOf), fact.share)
    const move = nearOf(rawOf(petOf(fact.mint), 'change24h'), fact.move)

    return { number: share * move / 100 }
  },
  walletShareAbove: ({ fact }, petOf) => walletShareFor(fact, petOf) > fact.than,
  walletShareBelow: ({ fact }, petOf) => walletShareFor(fact, petOf) < fact.than,
  riseBack: ({ fact }, petOf) => {
    const drop = fact.drop ?? rawOf(petOf(fact.mint), 'change24h')

    return { number: -drop / (100 + drop) * 100 }
  },
  downUp: ({ fact }) => Math.abs((1 - fact.fall / 100) * (1 + fact.rise / 100) - 1) < 1e-9,
  downUpPrice: ({ fact }, petOf) => {
    const start = rawOf(petOf(fact.mint), 'price')

    return { number: start * (1 - fact.fall / 100) * (1 + fact.rise / 100) }
  },
  twoFalls: ({ fact }, petOf) => {
    const drop = inputOf(fact, rawOf(petOf(fact.mint), 'change24h'))

    return { number: 100 * (1 - (1 + drop / 100) ** 2) }
  },
  afterMove: ({ fact }, petOf) => {
    return { number: fact.usd * (1 + inputOf(fact, rawOf(petOf(fact.mint), 'change24h')) / 100) }
  },
  swingDollars: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const value = inputOf(fact, rawOf(pet, 'value'))
    const before = centsOf(value / (1 + rawOf(pet, 'change24h') / 100))

    return { number: centsOf(Math.abs(value - before)) }
  },
  fewerCoins: ({ fact }, petOf) => {
    const rise = rawOf(petOf(fact.mint), 'change24h')
    const [before, now] = fact.coins

    return { number: nearOf(100 * (1 - 1 / (1 + rise / 100)), (1 - now / before) * 100) }
  },
  fetchesListed: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const listed = pet.holding.listedValueUsd

    return saleFetches({ listed, liquidity: rowOf(pet, 'liquidity') }) >= listed
  },
  fetches: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)

    const sale = { listed: pet.holding.listedValueUsd, liquidity: rowOf(pet, 'liquidity') }

    return { number: saleFetches(sale) }
  },
  sheetSale: ({ fact }, petOf) => {
    const pet = petOf(fact.mint)
    const listed = pet.holding.listedValueUsd
    const fetches = Math.round(fetchShareOf(Math.round(rowOf(pet, 'bag')) / 100) * 100)

    return { number: listed * fetches / 100 }
  },
  slip: ({ fact }) => ({ number: 100 * (1 - fetchShareOf(fact.share / 100)) }),
  fees: ({ fact }, petOf) => {
    const value = inputOf(fact, rawOf(petOf(fact.mint), 'value'))

    return { number: centsOf(value * fact.rate / 100) * fact.swaps }
  },
  feeShare: ({ fact }) => ({ number: 100 * (1 - (1 - fact.rate / 100) ** fact.swaps) }),
  mostFees: ({ fact }) => {
    const ranked = [...fact.rows].sort((a, b) => b.trades * b.usd - a.trades * a.usd)
    if (ranked[0].trades * ranked[0].usd === ranked[1].trades * ranked[1].usd) {
      throw new Error('two cost the most')
    }

    return ranked[0].key
  },
  onlyEgg: (question, petOf) => onlyMint(optionPets(question, petOf), (pet) => pet.stage === 'egg'),
  flagMeaning: ({ fact }, petOf) => (rowOf(petOf(fact.mint), fact.metric) ? 'more' : 'none'),
  walletSum: ({ fact }, petOf) => {
    const values = fact.mints.map((mint) => rawOf(petOf(mint), 'value'))
    const total = values.reduce((sum, value) => sum + value, 0)
    const value = rawOf(petOf(fact.mint), 'value')

    return { number: nearOf(total, fact.shown.total) + nearOf(value, fact.shown.value) }
  },
  otherWay: (question, petOf) => oddOneOut(optionPets(question, petOf)),
  countFell: ({ fact }, petOf) => {
    return { number: fact.shows.filter((mint) => signOf(petOf(mint)) < 0).length }
  },
  allFall: ({ fact }) => ({ number: fact.usd * fact.coins * (1 - fact.fall / 100) }),
  mixedDay: ({ fact }) => {
    const down = fact.usd * fact.fallen * (1 - fact.fall / 100)
    const up = fact.usd * (fact.coins - fact.fallen) * (1 + fact.rise / 100)

    return { number: down + up }
  },
  offPeg: ({ fact }, petOf) => {
    if (Math.abs(1 - pegInputOf(fact, petOf)) < 0.01) throw new Error('within 1% of $1')

    return 'warning'
  },
  pegWorth: ({ fact }, petOf) => ({ number: fact.coins * pegInputOf(fact, petOf) }),
  pegGap: ({ fact }, petOf) => ({ number: Math.abs(1 - pegInputOf(fact, petOf)) * 100 }),
  furthestFromPeg: (question, petOf) => {
    const ranked = [...optionPets(question, petOf)].sort((a, b) => pegGapFor(b) - pegGapFor(a))

    return ranked[0].address
  },
  compound: ({ fact }) => {
    return { number: fact.steps.reduce((usd, step) => usd * (1 + step / 100), fact.usd) }
  },
  compoundMove: ({ fact }, petOf) => {
    const move = inputOf(fact, rawOf(petOf(fact.mint), 'change24h'))

    return { number: fact.usd * (1 + move / 100) ** fact.days }
  },
  pastMoreCoins: ({ fact }, petOf) => {
    const drop = pastDayOf(fact, petOf, rawWorstDayOf).change
    const [before, now] = fact.coins

    return { number: nearOf(-drop / (100 + drop) * 100, (now / before - 1) * 100) }
  },
  pastRiseBack: ({ fact }, petOf) => {
    const drop = pastDayOf(fact, petOf, rawWorstDayOf).change

    return { number: -drop / (100 + drop) * 100 }
  },
  pastFewerCoins: ({ fact }, petOf) => {
    const rise = pastDayOf(fact, petOf, rawBestDayOf).change
    const [before, now] = fact.coins

    return { number: nearOf(100 * (1 - 1 / (1 + rise / 100)), (1 - now / before) * 100) }
  },
  pastNextDay: ({ fact }, petOf) => {
    pastDayOf(fact, petOf, rawBestDayOf)

    return false
  },

  // The pets with the most of the raw number first, as the answer writes an order.
  order: (question, petOf) => {
    const { metric } = question.fact
    const pets = optionPets(question, petOf)
    const ranked = [...pets].sort((a, b) => rawOf(b, metric) - rawOf(a, metric))

    return ranked.map((pet) => pet.address).join('>')
  },

  // The day of the coin's last 7 finished days with the biggest fall, rise or move either way,
  // worked out from its raw daily prices. It must stand clear of every other day, and its step
  // must be one a player can see: at least 15% of the chart's height.
  chartDay: (question, petOf) => {
    const { mint, kind } = question.fact
    const week = rawFinishedDaysOf(petOf(mint)).slice(-7)
    const sizeOf = { fall: (move) => -move, rise: (move) => move, swing: Math.abs }[kind]
    const ranked = week.toSorted((a, b) => sizeOf(b.change) - sizeOf(a.change))
    const [top, second] = ranked.map((past) => sizeOf(past.change))
    if (week.length !== 7) throw new Error('not a whole week')
    if (top < 3 || top < 1.2 * second) throw new Error('no clear day on the chart')

    const closes = [week[0].from, ...week.map((past) => past.to)]
    const height = Math.max(...closes) - Math.min(...closes)
    const step = Math.abs(ranked[0].to - ranked[0].from)
    if (step < 0.15 * height) throw new Error('a step too small to see')

    return ranked[0].day
  },
  pastDayMost: (question, petOf) => {
    const { day, metric } = question.fact

    const sizeOn = (pet) => {
      const past = rawPastDaysOf(pet).find((one) => one.day === day)

      return metric === 'daySwing' ? Math.abs(past.change) : past.change
    }

    const pets = optionPets(question, petOf)
    const sizes = pets.map(sizeOn)
    const pairs = sizes.flatMap((a, index) => sizes.slice(index + 1).map((b) => [a, b]))
    const isNearTie = ([a, b]) => Math.abs(a - b) < 0.2 * Math.max(Math.abs(a), Math.abs(b))
    if (pairs.some(isNearTie)) throw new Error('near-tie in a pick')

    return pets[sizes.indexOf(Math.max(...sizes))].address
  }
}

// Sums start from the numbers as printed (sums.test.js checks those exactly), so against the raw
// numbers the right option can be off by the rounding of its inputs: a few percent at most.
const PRINT_SLACK = 0.03

const isClose = (a, b) => Math.abs(a - b) <= PRINT_SLACK * Math.max(1e-9, Math.abs(b))

// The option whose value is the right number. Every other option must be clearly off it.
const numberOptionOf = (question, number) => {
  const right = question.options.filter((option) => isClose(option.value, number))
  const isOff = (option) => Math.abs(option.value - number) > 0.01 * Math.abs(number)
  const others = question.options.filter((option) => !right.includes(option))

  if (right.length !== 1 || !others.every(isOff)) return null

  return right[0].key
}

/**
 * Checks one question against the raw numbers. Returns a list of problems, empty when the
 * answer is right and it has exactly one right option.
 */
const problemsOf = (question, petOf) => {
  const oracle = ORACLE[question.fact?.rule]
  if (!oracle) return [`no check for ${ question.fact?.rule }`]

  const plain = oracle(question, petOf)
  const expected = question.fact.negate === true && typeof plain === 'boolean' ? !plain : plain
  const isNumber = expected !== null && typeof expected === 'object'

  if (expected === null && question.type === 'truth') {
    return typeof question.answer === 'boolean' ? [] : ['answer is not true or false']
  }

  if (expected === null) {
    const keys = question.options.map((option) => option.key)

    return keys.includes(question.answer) ? [] : ['answer is not an option']
  }

  if (question.type === 'guess') {
    const tolerance = Math.max(question.range.step / 2, 0)
    const inRange = question.answer >= question.range.min && question.answer <= question.range.max
    const isRight = isNumber && Math.abs(question.answer - expected.number) <= tolerance + 1e-9

    return [isRight ? null : 'wrong guess answer', inRange ? null : 'answer off the slider']
      .filter(Boolean)
  }

  const want = isNumber ? numberOptionOf(question, expected.number) : expected

  return want === question.answer ? [] : [`answer ${ question.answer }, expected ${ want }`]
}

// Pick options must sit clearly apart on their number, so there is only one right pet.
const isApartPair = (a, b) => Math.abs(a - b) >= 0.2 * Math.max(Math.abs(a), Math.abs(b))

const PET_PICK_TYPES = ['pick', 'order']

const pickProblems = (question, petOf) => {
  const isRanked = ['most', 'least', 'order'].includes(question.fact.rule)
  if (!PET_PICK_TYPES.includes(question.type) || !isRanked) return []

  const values = optionPets(question, petOf).map((pet) => rawOf(pet, question.fact.metric))
  const pairs = values.flatMap((a, index) => values.slice(index + 1).map((b) => [a, b]))

  return pairs.every(([a, b]) => isApartPair(a, b)) ? [] : ['near-tie in a pick']
}

const textsOf = (question) => [
  question.prompt,
  question.why,
  ...(question.options ?? []).map((option) => option.text ?? option.name)
]

const EM_DASH = String.fromCharCode(0x2014)

const BAD_TEXT = new RegExp(`undefined|NaN|null|Infinity|unknown|\\[object|${ EM_DASH }`)

const ADVICE = /\b(you should|should buy|should sell|time to buy|time to sell|buy the dip)\b/i

// A key is set or not: that is the number a keys question names.
const KEY_METRICS = ['mintAuthority', 'freezeAuthority']

const namesItsNumber = (question) => {
  return KEY_METRICS.includes(question.fact.metric)
    ? /\bset\b/.test(question.why)
    : /\d/.test(question.why)
}

const textProblems = (question) => {
  const texts = textsOf(question)
  const isBad = (text) => BAD_TEXT.test(text) || ADVICE.test(text)
  const bad = texts.filter(isBad)
  const isKnownRule = question.fact.rule !== 'constant' || question.pet !== null
  const hasDigit = namesItsNumber(question)
  const namesPets = PET_PICK_TYPES.includes(question.type)
  const names = namesPets ? question.options.map((option) => option.name) : []
  const missing = names.filter((name) => !question.why.includes(name))

  return [
    ...bad.map((text) => `bad text: ${ text }`),
    isKnownRule && !hasDigit ? 'why has no number' : null,
    ...missing.map((name) => `why does not name ${ name }`)
  ].filter(Boolean)
}

// The pets as the screen draws them: through the same finder the screen is meant to use.
const petLookupOf = (pets) => {
  const find = stateFinderOf(pets)

  return (mint) => {
    const pet = find(mint)
    if (!pet) throw new Error(`unknown pet ${ mint }`)

    return pet
  }
}

const allProblemsOf = (question, pets) => {
  const petOf = petLookupOf(pets)

  try {
    return [
      ...problemsOf(question, petOf),
      ...pickProblems(question, petOf),
      ...textProblems(question)
    ]
  } catch (error) {
    return [error.message]
  }
}

// Every maker of every lesson, on many seeds, in every habitat.
const madeQuestions = (pets) => {
  return LESSONS.flatMap((lesson) => Object.entries(lesson.makers).flatMap(([id, make]) => {
    return DAYS.map((day) => {
      const question = make(pets, day, { rng: rngOf(`${ id }|${ day }`) })

      return question ? { ...question, id: `${ lesson.key }.${ id }` } : null
    }).filter(Boolean)
  }))
}

const problemRows = (pets) => {
  return madeQuestions(pets)
    .map((question) => ({ id: question.id, problems: allProblemsOf(question, pets) }))
    .filter((row) => row.problems.length > 0)
}

describe('the sample pets', () => {
  it('have one address each, so answers can name them', () => {
    expect(new Set(SAMPLE.map((pet) => pet.address)).size).toBe(SAMPLE.length)
  })
})

describe.each(Object.entries(HABITATS))('every lesson in the %s habitat', (name, pets) => {
  it.each(LESSON_KEYS)('%s builds a teacher, an idea and 4 questions', (key) => {
    const lesson = lessonOf(key, pets, '2026-12-07')
    const sentences = lesson.idea.split(/[.!?](?=\s|$)/).filter((part) => part.trim())

    expect(lesson.teacher).not.toBeNull()
    expect(lesson.idea).toContain(lesson.teacher.name)
    expect(lesson.idea).toMatch(key === 'keys' ? /\bset\b/ : /\d/)
    const words = sentences[0].trim().split(/\s+/)

    expect(sentences.length).toBe(2)
    expect(words.length).toBeLessThanOrEqual(18)
    expect(sentences[1]).toContain(lesson.teacher.name)
    expect(lesson.idea).not.toMatch(BAD_TEXT)
    expect(lesson.questions).toHaveLength(QUESTIONS_PER_LESSON)
    expect(new Set(lesson.questions.map(questionKindOf)).size).toBeGreaterThanOrEqual(2)
  })

  it('gives every question the right answer, one right option and a why with its numbers', () => {
    expect(problemRows(pets)).toEqual([])
  })

  it('never shows a number the habitat does not know', () => {
    const own = new Set(pets.map((pet) => pet.address))
    const isBlank = (mint) => mint.startsWith('Blank')

    // The plan cost question names a pet but none of its numbers.
    const showsNumbers = (question) => question.fact.rule !== 'planCost'

    const used = madeQuestions(pets).filter(showsNumbers).flatMap((question) => [
      question.pet?.mint,
      ...(question.options ?? []).map((option) => option.mint)
    ]).filter(Boolean)

    expect(used.filter(isBlank)).toEqual([])
    const isSample = (mint) => SAMPLE.some((pet) => pet.address === mint)
    const isKnownPet = (mint) => own.has(mint) || isSample(mint)

    expect(used.every(isKnownPet)).toBe(true)
  })
})

// The kinds of question a lesson's makers can build about these pets, the teacher resting.
const askableTypesOf = (key, pets, day) => {
  const lesson = lessonByKey(key)
  const teacher = lesson.teacher(pets)
  const rest = (pet) => (pet.address === teacher?.address ? { ...pet, resting: true } : pet)
  const resting = pets.map(rest)

  const types = Object.values(lesson.makers).map((make) => {
    const made = make(resting, day, { rng: rngOf(`types|${ key }`) })

    return made ? questionKindOf(made) : null
  })

  return new Set(types.filter(Boolean))
}

// A chart question draws a coin's own last week, and the sample coins carry no daily prices
// ('a chart question' below asks them of coins that do).
const NEEDS_DAILY_PRICES = ['mood.chartBest', 'dips.chartWorst', 'swings.chartSwing']

describe('the sample habitat', () => {
  // Three kinds where the lesson can build three. On the first sample day Dips can't: the only
  // other falling pets with a face to read are sick, so it has no pick.
  it('draws three kinds of question or more in every lesson', () => {
    for (const key of LESSON_KEYS) {
      const day = '2026-12-07'
      const types = new Set(lessonOf(key, SAMPLE, day).questions.map(questionKindOf))
      const askable = askableTypesOf(key, SAMPLE, day).size

      expect(types.size, key).toBeGreaterThanOrEqual(Math.min(3, askable))
    }
  })

  // pools.change needs a pet whose price barely moved: none does on the first sample day.
  it('can make every question of every lesson', () => {
    const questions = [SAMPLE, sampleOn(4)].flatMap(madeQuestions)
    const made = new Set(questions.map((question) => question.id))
    const all = LESSONS.flatMap((lesson) => {
      return Object.keys(lesson.makers).map((id) => `${ lesson.key }.${ id }`)
    })

    const isMissed = (id) => !made.has(id) && !NEEDS_DAILY_PRICES.includes(id)

    expect(all.filter(isMissed)).toEqual([])
  })

  it('has at least 6 makers in every lesson', () => {
    for (const lesson of LESSONS) {
      expect(Object.keys(lesson.makers).length).toBeGreaterThanOrEqual(6)
    }
  })

  it('marks sample pets that stand in for missing ones', () => {
    const lesson = lessonOf('ghosts', [sampleOf('moonToken')], '2026-12-07')

    expect(lesson.teacher.example).toBe(true)
    expect(lessonOf('mood', SAMPLE, '2026-12-07').teacher.example).toBe(false)
  })
})

describe('the average price', () => {
  it('is dollars spent over coins bought, not the middle of the prices', () => {
    expect(averageFor([{ usd: 150, price: 150 }, { usd: 100, price: 100 }])).toBe(125)
    expect(averageFor([{ usd: 100, price: 150 }, { usd: 100, price: 100 }])).toBeCloseTo(120, 9)
  })

  it('is what the average questions answer', () => {
    const questions = madeQuestions(SAMPLE).filter((question) => question.fact.rule === 'average')

    expect(questions.length).toBeGreaterThan(0)

    for (const question of questions) {
      const spent = question.fact.buys.reduce((sum, buy) => sum + buy.usd, 0)
      const answer = question.type === 'guess'
        ? question.answer
        : question.options.find((option) => option.key === question.answer).value

      expect(answer / (spent / coinsFor(question.fact.buys))).toBeCloseTo(1, 4)
    }
  })
})

describe('a planted wrong answer', () => {
  const restore = []

  afterEach(() => {
    for (const undo of restore.splice(0)) undo()
  })

  const plant = (key, id, spoil) => {
    const lesson = lessonByKey(key)
    const original = lesson.makers[id]

    lesson.makers[id] = (...args) => {
      const question = original(...args)

      return question && spoil(question)
    }

    restore.push(() => {
      lesson.makers[id] = original
    })
  }

  const otherOption = (question) => {
    return question.options.find((option) => (option.mint ?? option.key) !== question.answer)
  }

  it.each([
    ['mood', 'didBetter', (question) => ({ ...question, answer: otherOption(question).mint })],
    ['average', 'twoBuys', (question) => ({ ...question, answer: otherOption(question).key })],
    ['size', 'overBillion', (question) => ({ ...question, answer: !question.answer })],
    ['plans', 'planCost', (question) => ({ ...question, answer: 'wrong1' })],
    ['tooBig', 'doubles', (question) => ({ ...question, answer: otherOption(question).key })]
  ])('in %s.%s is caught', (key, id, spoil) => {
    expect(problemRows(SAMPLE)).toEqual([])

    plant(key, id, spoil)
    const caught = problemRows(SAMPLE).filter((row) => row.id === `${ key }.${ id }`)

    expect(caught.length).toBeGreaterThan(0)
  })
})

describe('lessonOf', () => {
  it('teaches the news pet, or asks about it right after the idea question', () => {
    const statesOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)
    const isOn = (mint) => (question) => {
      const mints = [question.pet?.mint, question.fact?.mint, question.fact?.other]

      return [...mints, ...(question.options ?? []).map((option) => option.mint)].includes(mint)
    }

    const isHatchedAlive = (pet) => pet.stage !== 'egg' && pet.stage !== 'ghost'
    const isMisplaced = (row) => !row.placed
    const doesFit = (row) => row.fits

    const cases = [3, 5].flatMap((day) => ['dips', 'mood', 'pools'].flatMap((key) => {
      const pets = statesOn(day)
      const date = `2026-12-${ String(day).padStart(2, '0') }`

      return pets.filter(isHatchedAlive).map((pet) => {
        const about = pet.address
        const lesson = lessonOf(key, pets, date, 0, {}, { about })
        const practice = practiceLessonOf(key, pets, date, 0, {}, { about })
        const fits = (round) => {
          return round.teacher?.mint === about || round.questions.some(isOn(about))
        }

        const placed = (round) => {
          return round.teacher?.mint === about || round.questions.slice(0, 2).some(isOn(about))
        }

        const isRightPlace = (round) => !fits(round) || placed(round)
        const isPlaced = [lesson, practice].every(isRightPlace)

        return { key, day, about, fits: fits(lesson), placed: isPlaced }
      })
    }))

    const misplaced = cases.filter(isMisplaced)

    expect(cases.filter(doesFit).length).toBeGreaterThan(cases.length / 2)
    expect(misplaced.map((row) => `${ row.key } ${ row.day } ${ row.about }`)).toEqual([])
    expect(lessonOf('dips', SAMPLE, '2026-12-07', 0, {}, { about: null }))
      .toEqual(lessonOf('dips', SAMPLE, '2026-12-07'))
  })

  it('says how many ghosts the wallet holds in the Ghosts idea', () => {
    const shown = lessonOf('ghosts', SAMPLE, '2026-12-07').idea
    const all = lessonOf('ghosts', SAMPLE, '2026-12-07', 0, { ghosts: 144 }).idea
    const share = lessonOf('ghosts', SAMPLE, '2026-12-07', 0, { ghosts: 86, coins: 106 }).idea

    expect(shown).toMatch(/\. This wallet holds 2 ghosts, like \w+\.$/)
    expect(all).toMatch(/\. This wallet holds 144 ghosts, like \w+\.$/)
    expect(share).toMatch(/\. 86 of this wallet's 106 coins are ghosts, like \w+\.$/)
  })

  it('names a coin from the pen in the New coins and Slippage ideas, and only there', () => {
    const pen = [
      { mint: 'stuck', symbol: 'STK', why: 'stuck', kind: 'stuck', of: null },
      { mint: 'fakeSol', symbol: 'SOL', why: 'copycat', kind: 'copycat', of: 'SOL' }
    ]

    const ideaOf = (key, wallet) => lessonOf(key, SAMPLE, '2026-12-07', 0, wallet).idea
    const copycat = 'This wallet\'s pen holds SOL: it uses SOL\'s name at another address, so ' +
      'it is not the real SOL.'

    const stuck = 'This wallet\'s pen holds STK: a bag bigger than all the money in its pools, ' +
      'so most of it could not be sold.'

    expect(ideaOf('newCoins', { pen })).toBe(`${ ideaOf('newCoins') } ${ copycat }`)
    expect(ideaOf('slippage', { pen })).toBe(`${ ideaOf('slippage') } ${ stuck }`)
    expect(ideaOf('ghosts', { pen })).toBe(ideaOf('ghosts'))
    expect(ideaOf('newCoins', { pen: [pen[0]] })).toBe(ideaOf('newCoins'))
    expect(ideaOf('newCoins', { pen: [{ ...pen[1], of: null }] })).toBe(ideaOf('newCoins'))
  })

  it('gives the same lesson for the same pets on the same UTC day', () => {
    const first = lessonOf('pools', SAMPLE, '2026-12-07')
    const again = lessonOf('pools', [...SAMPLE].reverse(), '2026-12-07')

    expect(again).toEqual(first)
  })

  it('reshuffles on a replay and on another day', () => {
    const promptsOf = (lesson) => lesson.questions.map((question) => question.id).join()
    const first = promptsOf(lessonOf('size', SAMPLE, '2026-12-07'))
    const replayOf = (round) => promptsOf(lessonOf('size', SAMPLE, '2026-12-07', round))
    const replays = [1, 2, 3].map(replayOf)
    const days = DAYS.map((day) => promptsOf(lessonOf('size', SAMPLE, day)))

    expect(replays.some((ids) => ids !== first)).toBe(true)
    expect(days.some((ids) => ids !== first)).toBe(true)
  })

  it('is null for a lesson that does not exist', () => {
    expect(lessonOf('astrology', SAMPLE, '2026-12-07')).toBeNull()
  })
})

describe('quizOf', () => {
  it('is empty before any lesson is done', () => {
    expect(quizOf([], SAMPLE, '2026-12-07').questions).toEqual([])
  })

  it('asks 3 different questions from finished lessons only', () => {
    const { questions } = quizOf(['mood', 'size'], SAMPLE, '2026-12-07')

    expect(questions).toHaveLength(3)
    expect(questions.every((question) => ['mood', 'size'].includes(question.lesson))).toBe(true)
    expect(new Set(questions.map((question) => question.prompt)).size).toBe(3)
    expect(questions.flatMap((question) => allProblemsOf(question, SAMPLE))).toEqual([])
  })

  it('is the same all day and new the next day', () => {
    const today = quizOf(['mood', 'energy', 'size'], SAMPLE, '2026-12-07')
    const again = quizOf(['mood', 'energy', 'size'], SAMPLE, '2026-12-07')
    const tomorrow = quizOf(['mood', 'energy', 'size'], SAMPLE, '2026-12-08')

    expect(again).toEqual(today)
    expect(tomorrow.questions.map((q) => q.id)).not.toEqual(today.questions.map((q) => q.id))
  })
})

describe('the quiz over the days', () => {
  const KEYS = ['mood', 'energy', 'size', 'dips']
  const idsOf = (quiz) => quiz.questions.map((question) => question.id)

  // A season where the player gets the first question of each quiz wrong.
  const season = (days) => {
    const quizzes = []
    let history = { missed: {}, asked: {} }

    for (let index = 0; index < days; index += 1) {
      const day = dayOf(index)
      const quiz = quizOf(KEYS, SAMPLE, day, 0, history)
      const [wrong, ...right] = idsOf(quiz)
      const asked = Object.fromEntries(idsOf(quiz).map((id) => [id, day]))
      const kept = Object.entries(history.missed).filter(([id]) => !right.includes(id))

      quizzes.push({ index, day, quiz, history })
      history = {
        missed: { ...Object.fromEntries(kept), [wrong]: day },
        asked: { ...history.asked, ...asked }
      }
    }

    return quizzes
  }

  const played = season(8)

  it('never asks one maker twice in a quiz', () => {
    const isDistinct = ({ quiz }) => new Set(idsOf(quiz)).size === quiz.questions.length

    expect(played.every(isDistinct)).toBe(true)
  })

  it('brings a missed maker back first, marked again, until it is answered right', () => {
    const problems = played.slice(1).flatMap(({ quiz, history }) => {
      const [first] = quiz.questions
      const hasMissed = Object.keys(history.missed).length > 0

      return hasMissed && !(first.again && Object.hasOwn(history.missed, first.id))
        ? [first.id]
        : []
    })

    expect(problems).toEqual([])
    expect(played[0].quiz.questions.some((question) => question.again)).toBe(false)
  })

  it('rests a maker asked in the last 3 days while others are left', () => {
    const isLately = (history, index) => (question) => {
      const askedOn = history.asked[question.id]

      return !question.again && askedOn !== undefined && askedOn >= dayOf(index - 2)
    }

    const problems = played.flatMap(({ quiz, history, index }) => {
      return quiz.questions.filter(isLately(history, index)).map((question) => question.id)
    })

    expect(problems).toEqual([])
  })

  it('takes its 3 questions from 3 different lessons', () => {
    const lessonsIn = ({ quiz }) => new Set(quiz.questions.map((question) => question.lesson)).size

    expect(played.map(lessonsIn)).toEqual(played.map(() => 3))
  })
})

describe('petQuestionOf', () => {
  const PETS = [...SAMPLE, ...HABITATS.eggs, ...HABITATS.missing]

  const asked = PETS.flatMap((pet) => DAYS.map((day) => {
    return { pet, question: petQuestionOf(LESSON_KEYS, pet, day) }
  }))

  it('asks a sound question about the pet itself, never a pick or a hidden pet', () => {
    const problems = asked.filter(({ question }) => question).flatMap(({ pet, question }) => {
      const isAbout = question.pet?.mint === pet.address && question.pet.example === false

      return [
        ...allProblemsOf(question, [pet]),
        ...answerableProblems(question, petLookupOf([pet])),
        isAbout ? null : 'not about the pet',
        question.type === 'pick' ? 'a pick' : null,
        question.hidePet ? 'hides the pet' : null
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect([...new Set(problems)]).toEqual([])
  })

  it('finds a question for every live sample pet', () => {
    const isLiveSample = (pet) => pet.stage !== 'ghost' && !pet.isStablecoin
    const missing = SAMPLE.filter(isLiveSample).filter((pet) => {
      return !petQuestionOf(LESSON_KEYS, pet, '2026-12-07')
    })

    expect(missing.map((pet) => pet.symbol)).toEqual([])
  })

  it('asks from the first lesson that can, the same all day', () => {
    const pet = sampleOf('moonToken')
    const first = petQuestionOf(['size', 'mood'], pet, '2026-12-07')

    expect(first.lesson).toBe('size')
    expect(petQuestionOf(['size', 'mood'], pet, '2026-12-07')).toEqual(first)
    expect(petQuestionOf(['mood', 'size'], pet, '2026-12-07').lesson).toBe('mood')
  })

  it('is null when no lesson can ask about the pet', () => {
    expect(petQuestionOf([], sampleOf('moonToken'), '2026-12-07')).toBeNull()
    expect(petQuestionOf(['ghosts'], sampleOf('moonToken'), '2026-12-07')).toBeNull()
  })
})

// Every lesson's rounds over 60 days: slow when other suites share the machine.
const SLOW_MS = 30_000

describe('a quiz with 3 lessons or more done', () => {
  const DONE = [
    ['mood', 'energy', 'size'],
    ['mood', 'energy', 'size', 'dips'],
    LESSON_KEYS
  ]

  const WALLETS = [SAMPLE, ...SAMPLE_DAYS, REAL_WALLET_PETS]

  it('asks each of its 3 questions from another lesson, on every day and replay', () => {
    const problems = DONE.flatMap((keys) => WALLETS.flatMap((pets) => DAYS.flatMap((day) => {
      return [0, 1, 2].flatMap((round) => {
        const { questions } = quizOf(keys, pets, day, round)
        const lessons = questions.map((question) => question.lesson)
        const isSpread = questions.length === 3 && new Set(lessons).size === 3

        return isSpread ? [] : [`${ keys.length } done, ${ day } round ${ round }: ${ lessons }`]
      })
    })))

    expect(problems.slice(0, 10)).toEqual([])
  }, SLOW_MS)

  // Lessons played today put all their makers in school.asked, so only the third lesson has
  // makers not answered right lately. A maker answered right rests 7 days, so the quiz asks the
  // third lesson's, and a just played one only when it would be short without it.
  it('asks no maker of 2 lessons just played while the third has enough', () => {
    const KEYS = ['mood', 'energy', 'size']

    const problems = WALLETS.flatMap((pets) => DAYS.flatMap((day) => {
      const played = ['energy', 'size'].flatMap(makerIdsOf).map((id) => [id, day])
      const { questions } = quizOf(KEYS, pets, day, 0, { asked: Object.fromEntries(played) })
      const fresh = quizOf(['mood'], pets, day, 0).questions.length
      const lessons = questions.map((question) => question.lesson)
      const isMood = (lesson) => lesson === 'mood'
      const playedCount = lessons.filter((lesson) => !isMood(lesson)).length
      const isRested = questions.length === 3 && playedCount === Math.max(0, 3 - fresh)

      return isRested ? [] : [`${ day }: ${ lessons } (${ fresh } fresh)`]
    }))

    expect(problems.slice(0, 10)).toEqual([])
  }, SLOW_MS)
})

describe('a slider', () => {
  const dayOfSeed = (index) => {
    const month = String(Math.floor(index / 28) + 1).padStart(2, '0')

    return `2027-${ month }-${ String(index % 28 + 1).padStart(2, '0') }`
  }

  const SEEDS = Array.from({ length: 60 }, (_, index) => dayOfSeed(index))
  const isGuessQuestion = (question) => question.type === 'guess'

  const guessesIn = (pets, seeds = SEEDS) => seeds.flatMap((day) => {
    return LESSON_KEYS.flatMap((key) => roundsOf(key, pets, day).flatMap((lesson) => {
      return lesson.questions.filter(isGuessQuestion)
    }))
  })

  const sampleByDay = SEEDS.map((day) => guessesIn(SAMPLE, [day]))
  const guesses = sampleByDay.flat()

  const isOnGrid = (value, step) => {
    const stops = value / step

    return Math.abs(stops - Math.round(stops)) < 1e-6
  }

  // Some stop min + k * step lies within `within` of the answer.
  const isReachable = ({ range, answer, within }) => {
    const nearest = range.min + Math.round((answer - range.min) / range.step) * range.step

    return nearest >= range.min && nearest <= range.max && Math.abs(nearest - answer) <= within
  }

  const gridProblems = (question) => {
    const { range, within } = question

    return [
      isReachable(question) ? null : 'cannot reach the answer',
      ['min', 'max', 'start'].every((key) => isOnGrid(range[key], range.step))
        ? null
        : 'is off its step grid'
    ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
  }

  // The tester's slider ran $0 to $216 for a $9.84 answer, and 6 points off still counted. The
  // span may grow a little past 3 times the answer to keep the answer off the middle. Also:
  // a true 4.9% started at the slider's 50% end and 7 read "Close enough". A slider starts on its
  // middle stop, and close is at most 15% of the answer and 2 stops off it.
  // Split both sets of 60 dates into batches. Each covers every lesson and replay.
  it.each([0, 15, 30, 45])('checks slider span, middle and tolerance from seed %i', (start) => {
    const batch = guessesIn(REAL_WALLET_PETS, SEEDS.slice(start, start + 15))
    const all = [...sampleByDay.slice(start, start + 15).flat(), ...batch]

    const problems = all.flatMap((question) => {
      const { range, answer, within } = question
      const span = range.max - range.min
      const stop = Math.max(range.step, span / 150)
      const most = 1.5 * Math.max(3 * Math.abs(answer), 60 * range.step) + 2 * range.step
      const close = Math.min(0.15 * Math.abs(answer), 2 * 2.5 * stop) + 1e-9
      const offMiddle = Math.abs(range.start - (range.min + range.max) / 2)

      return [
        span <= most ? null : `spans ${ range.min } to ${ range.max } for ${ answer }`,
        offMiddle <= within + 2 * stop ? null : `starts at ${ range.start }, off the middle`,
        within <= close ? null : `counts ${ within } off ${ answer } as close`
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect(batch.length).toBeGreaterThan(0)
    expect(all.length).toBeGreaterThan(100)
    expect([...new Set(problems)].slice(0, 20)).toEqual([])
  }, SLOW_MS)

  it('starts away from the answer and never has it in the middle', () => {
    const problems = guesses.flatMap((question) => {
      const { range, answer, within } = question
      const middle = (range.min + range.max) / 2

      return [
        Math.abs(range.start - answer) <= within ? 'starts on the answer' : null,
        Math.abs(middle - answer) <= within ? 'has the answer in the middle' : null,
        range.start < range.min || range.start > range.max ? 'starts outside its range' : null,
        answer < range.min || answer > range.max ? 'has the answer outside its range' : null,
        Number.isFinite(range.step) ? null : 'has no step'
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect(guesses.length).toBeGreaterThan(100)
    expect([...new Set(problems)]).toEqual([])
  })

  const SLIDER_HABITATS = [...Object.entries(HABITATS), ['sample day 4', sampleOn(4)]]

  // Building every guess of a habitat is slow (over 30 seconds for sample day 4 when the whole
  // suite runs), so the two tests below build each one once, and the first may take longer.
  const BUILD_MS = 180_000

  const built = new Map([['sample', guesses]])

  const guessesOnce = (name, pets) => {
    if (!built.has(name)) built.set(name, guessesIn(pets))

    return built.get(name)
  }

  it.each(SLIDER_HABITATS)(
    'can always reach the answer on its step grid in the %s habitat',
    (name, pets) => {
      expect([...new Set(guessesOnce(name, pets).flatMap(gridProblems))]).toEqual([])
    },
    BUILD_MS
  )

  // The tester's 7 for a true 4.9% read "Close enough": close is at most 15% of the answer.
  it.each(SLIDER_HABITATS)(
    'counts close only within 15 percent of the answer in the %s habitat',
    (name, pets) => {
      const isTooWide = ({ answer, within }) => within > 0.15 * Math.abs(answer) + 1e-9
      const wide = guessesOnce(name, pets).filter(isTooWide).map((question) => question.id)

      expect([...new Set(wide)]).toEqual([])
    },
    SLOW_MS
  )

  it('asks the plan cost as a choice, with buying every day as the tempting wrong one', () => {
    const costs = SEEDS.flatMap((day) => {
      return roundsOf('plans', SAMPLE, day).flatMap((lesson) => lesson.questions)
    }).filter((question) => question.id === 'plans.planCost')

    const isEveryDay = (question) => question.options.some((option) => {
      return option.key !== 'right' && option.value === question.fact.usd * question.fact.days
    })

    const isChoice = (question) => question.type === 'choice'

    expect(costs.length).toBeGreaterThan(0)
    expect(costs.every(isChoice)).toBe(true)
    expect(costs.every(isEveryDay)).toBe(true)
  })

  it('shows a score without a percent sign', () => {
    const isScore = (question) => ['energy', 'health'].includes(question.fact.metric)

    expect(guesses.filter(isScore).map((question) => question.range.unit)).not.toContain('%')
  })
})

// The sums a why shows, read from its text: what is on screen must add up exactly, to the last
// digit shown.
const AMOUNT = String.raw`-?\$?[\d,]*\.?\d+[KMBT]?%?`

const GROUP = `(${ AMOUNT })`

const WORD = '(?: [a-z]+)?'

const sumPattern = (text) => new RegExp(text, 'g')

const SUMS = [
  { pattern: sumPattern(`${ GROUP }${ WORD } ÷ ${ GROUP }${ WORD } = ${ GROUP }`), sum: (a, b) => a / b },
  { pattern: sumPattern(`${ GROUP } × ${ GROUP } = ${ GROUP }`), sum: (a, b) => a * b },
  { pattern: sumPattern(`Half of ${ GROUP } is ${ GROUP }`), sum: (a) => a / 2 },
  { pattern: sumPattern(`${ GROUP } - ${ GROUP } = ${ GROUP }`), sum: (a, b) => a - b }
]

const amountOf = (text) => {
  const [number] = numbersIn(text.replace('-', ''))

  return text.startsWith('-') ? -number : number
}

// Half of the last digit shown, in the amount's own unit. A short amount like $1K drops its
// one decimal when it is 0.
const halfDigitOf = (text) => {
  const digits = text.match(/\.(\d+)/)?.[1] ?? ''
  const suffix = text.match(/[KMBT]/)?.[0] ?? ''
  const shown = suffix && digits === '' ? 1 : digits.length

  return 0.5 * 10 ** -shown * SUFFIXES[suffix]
}

const sumProblems = (question) => {
  return SUMS.flatMap(({ pattern, sum }) => [...question.why.matchAll(pattern)].map((match) => {
    const texts = match.slice(1)
    const shown = texts.at(-1)
    const worked = sum(...texts.slice(0, -1).map(amountOf))
    const isExact = Math.abs(worked - amountOf(shown)) <= halfDigitOf(shown) * 1.0001

    return isExact ? null : `${ question.id }: "${ match[0] }"`
  })).filter(Boolean)
}

describe('the sums in a why', () => {
  it('add up to the last digit shown', () => {
    const questions = LESSON_KEYS.flatMap((key) => {
      return DAYS.flatMap((day) => roundsOf(key, SAMPLE, day).flatMap((lesson) => lesson.questions))
    })

    const problems = questions.flatMap(sumProblems)

    expect([...new Set(problems)]).toEqual([])
  })

  it.each([
    'Half of 10% is 5.1%.',
    '$15 bought 952 coins, and $15 ÷ 952 = $0.01575.',
    '$1.2K × 0.8 = $1.1K.',
    '100% - 62% = 48%.'
  ])('catch a planted wrong sum: %s', (why) => {
    expect(sumProblems({ id: 'planted.sum', why })).toHaveLength(1)
  })
})

describe('isRightAnswer', () => {
  it('takes the right mint, key or yes or no, and a guess close enough', () => {
    expect(isRightAnswer({ type: 'pick', answer: 'A' }, 'A')).toBe(true)
    expect(isRightAnswer({ type: 'choice', answer: 'right' }, 'wrong1')).toBe(false)
    expect(isRightAnswer({ type: 'truth', answer: false }, false)).toBe(true)
    const guess = { type: 'guess', answer: 40, within: 10, range: { min: 0, max: 100, step: 1 } }

    expect(isRightAnswer(guess, 40)).toBe(true)
    expect(isRightAnswer(guess, 50)).toBe(true)
    expect(isRightAnswer(guess, 51)).toBe(false)
    expect(isRightAnswer(guess, null)).toBe(false)
  })

  it('takes an order only when every pet is in its place', () => {
    const order = { type: 'order', answer: 'A>B>C' }

    expect(isRightAnswer(order, 'A>B>C')).toBe(true)
    expect(isRightAnswer(order, 'A>C>B')).toBe(false)
    expect(isRightAnswer(order, 'A>B')).toBe(false)
  })
})

describe('a plan with the same dollars each time', () => {
  it('pays at or under the plain average of its prices, on any prices', () => {
    const rng = rngOf('plan prices')

    for (let round = 0; round < 500; round += 1) {
      const count = 2 + Math.floor(rng.next() * 30)
      const prices = Array.from({ length: count }, () => 10 ** (rng.next() * 8 - 6))
      const plain = prices.reduce((sum, price) => sum + price, 0) / count
      const paid = averageFor(prices.map((price) => ({ usd: 5, price })))

      expect(paid).toBeLessThanOrEqual(plain * (1 + 1e-12))
    }
  })

  it('pays the plain average only when every price is the same', () => {
    expect(averageFor([{ usd: 5, price: 3 }, { usd: 5, price: 3 }])).toBeCloseTo(3, 12)
    expect(averageFor([{ usd: 5, price: 150 }, { usd: 5, price: 100 }])).toBeCloseTo(120, 9)
  })
})

describe('true or false questions', () => {
  // Makers whose answer can stay the same on the sample pets, and why that is fine.
  const SAME_ANSWER_OK = {}

  const SEEDS = Array.from({ length: 40 }, (_, index) => `seed${ index }`)

  const answersOf = (make) => {
    const questions = SEEDS.map((seed) => make(SAMPLE, '2026-12-07', { rng: rngOf(seed) }))

    return new Set(questions.filter(Boolean).map((question) => question.answer))
  }

  const truthMakers = LESSONS.flatMap((lesson) => {
    return Object.entries(lesson.makers).map(([id, make]) => [`${ lesson.key }.${ id }`, make])
  }).filter(([, make]) => make(SAMPLE, '2026-12-07', { rng: rngOf('probe') })?.type === 'truth')

  it.each(truthMakers)('%s does not always have the same answer', (id, make) => {
    if (SAME_ANSWER_OK[id]) return

    expect(answersOf(make).size).toBe(2)
  })
})

const sampleOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

// Day 4 has pets whose price barely moved while their pools changed (pools.change).
const SAMPLE_DAYS = [1, 2, 3, 4, 8].map(sampleOn)

const ROUNDS = [0, 1, 2, 3]

const roundsOf = (key, pets, day) => ROUNDS.map((round) => lessonOf(key, pets, day, round))

const makerIdsOf = (key) => Object.keys(lessonByKey(key).makers).map((id) => `${ key }.${ id }`)

describe('the teacher', () => {
  // What each idea needs its teacher to show, beyond being hatched.
  const SHOWS_THE_IDEA = {
    mood: (pet) => !pet.isStablecoin,
    trims: (pet) => rowOf(pet, 'change24h') > 0,
    tooBig: (pet) => !pet.isStablecoin,
    together: (pet) => !pet.isStablecoin && rowOf(pet, 'change24h') !== 0,
    stablecoins: (pet) => pet.isStablecoin === true,
    time: (pet) => !pet.isStablecoin && Math.abs(rowOf(pet, 'change24h')) <= 30.5
  }

  const habitats = [...Object.entries(HABITATS), ...SAMPLE_DAYS.map((pets, index) => {
    return [`sample day ${ index }`, pets]
  })]

  const cases = habitats.flatMap(([name, pets]) => LESSON_KEYS.map((key) => [key, name, pets]))

  it.each(cases)('of %s in the %s habitat is never an egg and can show the idea', (key, _, pets) => {
    const lesson = lessonOf(key, pets, '2026-12-07')
    const pet = petLookupOf(pets)(lesson.teacher.mint)
    const showsIdea = SHOWS_THE_IDEA[key] ?? (() => true)

    expect(pet.stage).not.toBe('egg')
    expect(pet.stage === 'ghost').toBe(key === 'ghosts')
    expect(showsIdea(pet)).toBe(true)
  })
})

// Where the answer to each maker's question comes from, so no question is a blind guess:
// prompt   the prompt gives the numbers to work it out
// notes    each pick option has a note with a number to reason from
// look     the drawn pets show it: faces, health, belly, bowl, a ghost
// idea     the lesson's idea card says it
// clue     a line under the prompt gives the inputs to work it out
// chart    the question draws the coin's week as a line, and the answer is a day on it
const SOURCES = {
  mood: {
    chartBest: 'chart',
    faceOrder: 'look',
    didBetter: 'look',
    movedMore: 'look',
    isUp: 'look',
    face: 'prompt',
    guessMove: 'clue',
    bigCoin: 'prompt'
  },
  energy: {
    moreMoney: 'notes',
    biggerTrades: 'notes',
    busyDay: 'idea',
    usualDay: 'prompt',
    perTrade: 'prompt',
    howMuch: 'prompt',
    poolTurns: 'prompt'
  },
  size: {
    whatCap: 'idea',
    toADollar: 'idea',
    sameRise: 'idea',
    supply: 'idea',
    bigger: 'notes',
    smaller: 'notes',
    capOrder: 'notes',
    overBillion: 'prompt',
    worthMore: 'prompt',
    million: 'prompt',
    cheapButBig: 'notes',
    capTimes: 'prompt',
    howBig: 'prompt'
  },
  pools: {
    most: 'notes',
    movedMost: 'notes',
    sameSale: 'prompt',
    saleShare: 'prompt',
    yourBag: 'prompt',
    sheetSale: 'prompt',
    change: 'prompt',
    halfCoin: 'idea'
  },
  holders: {
    moreTop: 'notes',
    mostOutside: 'notes',
    restMore: 'prompt',
    guessTop: 'prompt',
    restHold: 'prompt',
    fewSellers: 'prompt',
    verdict: 'prompt'
  },
  keys: {
    canMint: 'prompt',
    canFreeze: 'prompt',
    whichFreeze: 'notes',
    whichMint: 'notes',
    doubled: 'prompt',
    freezeMeans: 'idea',
    bigKeys: 'prompt'
  },
  average: {
    twoBuys: 'prompt',
    halfPrice: 'prompt',
    threeBuys: 'prompt',
    lower: 'prompt',
    middle: 'prompt',
    coinsGot: 'prompt',
    whyUnder: 'idea',
    buyAfterFall: 'idea'
  },
  dips: {
    chartWorst: 'chart',
    dayKind: 'prompt',
    fellMore: 'look',
    planOnDip: 'idea',
    dipOrDrain: 'idea',
    moreCoins: 'prompt',
    keepsFalling: 'idea'
  },
  plans: {
    bestWeek: 'prompt',
    pickPlan: 'prompt',
    drainingPools: 'idea',
    planAverage: 'prompt',
    lowBuysMore: 'prompt',
    belowMiddle: 'idea',
    swingsMore: 'look',
    planCost: 'prompt',
    bestDay: 'idea',
    protects: 'prompt',
    spreadsZero: 'prompt'
  },
  trims: {
    tradeOff: 'idea',
    quarter: 'prompt',
    keep: 'prompt',
    doubles: 'prompt',
    halves: 'prompt',
    doublesCost: 'prompt',
    roseMost: 'look',
    whatsLeft: 'prompt'
  },
  tooBig: {
    oneCoin: 'idea',
    guessShare: 'prompt',
    biggest: 'notes',
    overHalf: 'prompt',
    falls: 'prompt',
    doubles: 'prompt',
    smallest: 'prompt'
  },
  ghosts: {
    canSell: 'prompt',
    nobody: 'look',
    getBack: 'idea',
    deadRule: 'idea',
    canYouSell: 'prompt',
    depositSize: 'idea',
    restAll: 'prompt'
  },
  comebacks: {
    whyMore: 'idea',
    holdOn: 'idea',
    backUp: 'prompt',
    halfBack: 'prompt',
    downUp: 'prompt',
    shortBy: 'prompt',
    needsMost: 'look',
    twoDays: 'prompt'
  },
  swings: {
    chartSwing: 'chart',
    afterSwing: 'prompt',
    swungMore: 'look',
    biggerBag: 'notes',
    guessDollars: 'prompt',
    sameSwing: 'prompt',
    tomorrow: 'idea',
    walletMove: 'prompt'
  },
  chasing: {
    bigRise: 'idea',
    planNoChase: 'idea',
    fewerCoins: 'prompt',
    doubled: 'prompt',
    whyFull: 'idea',
    tomorrow: 'idea',
    fewestCoins: 'look',
    coinsNow: 'prompt'
  },
  slippage: {
    splitSale: 'idea',
    fetchListed: 'prompt',
    fetchGuess: 'prompt',
    biggerSale: 'notes',
    shareOfPools: 'prompt',
    slipShare: 'prompt',
    sameSale: 'prompt',
    closest: 'notes'
  },
  fees: {
    tradeOften: 'idea',
    roundTrip: 'prompt',
    tenTrips: 'prompt',
    freeTrade: 'prompt',
    mostFees: 'prompt',
    feeDollars: 'prompt',
    shareNotDollars: 'prompt'
  },
  newCoins: {
    warningSign: 'idea',
    whatTells: 'idea',
    newest: 'look',
    noChart: 'idea',
    guessTop: 'prompt',
    priceSaysLittle: 'prompt',
    sameTicker: 'prompt',
    mintMeans: 'prompt'
  },
  together: {
    sameDayBets: 'idea',
    tradeOff: 'idea',
    oftenNotAlways: 'idea',
    otherWay: 'look',
    howManyFell: 'prompt',
    allFall: 'prompt',
    mixedDay: 'prompt'
  },
  stablecoins: {
    whatFor: 'idea',
    pegMeans: 'idea',
    stockToken: 'idea',
    othersStillMove: 'idea',
    slipSign: 'prompt',
    worthAt: 'prompt',
    slipShare: 'prompt',
    whichSlipped: 'notes'
  },
  time: {
    needNextMonth: 'idea',
    whyNotAdd: 'idea',
    timeTradeOff: 'idea',
    multiply: 'idea',
    threeUps: 'prompt',
    threeDowns: 'prompt',
    liveThree: 'prompt',
    upDown: 'prompt'
  }
}

const sourceOf = (id) => {
  if (id === OPENER_ID) return 'look'

  const [key, maker] = id.split('.')

  return SOURCES[key]?.[maker] ?? null
}

// A question about a past day stands in for its maker's question about today: a pick reads its
// notes, anything else its prompt, since no face shows a past day.
const sourceFor = (question) => {
  const isOwnMaker = question.fact?.past !== true || question.type === 'chart'
  if (isOwnMaker) return sourceOf(question.id)

  return question.type === 'pick' ? 'notes' : 'prompt'
}

const SUFFIXES = { '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 }

const NUMBER = /(\d[\d,]*(?:\.\d+)?)([KMBT]?)/g

const numbersIn = (text) => [...text.matchAll(NUMBER)].map(([, digits, suffix]) => {
  return Number(digits.replace(/,/g, '')) * SUFFIXES[suffix]
})

// What a note says, read back from its text alone.
const NOTE_READERS = {
  liquidity: ([usd]) => usd,
  marketCap: ([price, coins]) => price * coins,
  volume: ([trades, each]) => trades * each,
  tradeSize: ([usd, trades]) => usd / trades,
  topHolders: (numbers) => numbers.at(-1),
  value: ([usd]) => usd,
  bag: (numbers) => numbers.at(-1),
  peg: ([price]) => Math.abs(1 - price),

  // "Dec 4: $0.1384 to $0.1182", "-29% on Dec 4", "$1.46 to $1.401"
  worstDay: ([, from, to]) => (to / from - 1) * 100,
  worstFall: ([fall]) => fall,
  dayMove: ([from, to]) => (to / from - 1) * 100,
  daySwing: ([from, to]) => Math.abs(to / from - 1) * 100
}

// "mint key set, freeze key not set": the key the question asks about.
const KEY_NAMES = { mintAuthority: 'mint key', freezeAuthority: 'freeze key' }

const isSetNote = (note, metric) => note.includes(`${ KEY_NAMES[metric] } set`)

const FACE_ORDER = ['devastated', 'sad', 'worried', 'calm', 'happy', 'ecstatic']

// What a drawn pet shows, read with code of the test's own.
const SWING_ORDER = { calm: 0, happy: 1, worried: 1, sad: 2, ecstatic: 2, devastated: 3 }

const LOOK_READERS = {
  change24h: (pet) => FACE_ORDER.indexOf(pet.mood),
  move24h: (pet) => SWING_ORDER[pet.mood],
  health: (pet) => (pet.health >= 70 ? 2 : (pet.health >= 40 ? 1 : 0))
}

// The right option must read strictly best: most, or least.
const isStrictBest = (values, answerIndex, rule) => {
  const sign = rule === 'least' ? -1 : 1
  const right = values[answerIndex]

  const isBeaten = (value, index) => index === answerIndex || sign * (right - value) > 0

  return values.every(isBeaten)
}

const hidesItsFace = (pet) => {
  return (pet.conditions ?? []).includes('asleep') || pet.appetite?.level === 'sick'
}

// Every pair of pets: more of the number reads as more on the look, strictly.
const isStrictOrder = (pets, values, { metric }) => {
  const numbers = pets.map((pet) => numberOf(pet, metric))

  return numbers.every((number, index) => numbers.every((other, otherIndex) => {
    const isSame = index === otherIndex
    const agrees = Math.sign(number - other) === Math.sign(values[index] - values[otherIndex])

    return isSame || agrees
  }))
}

const FACE_NAMES = {
  ecstatic: 'dancing',
  happy: 'smiling',
  calm: 'calm',
  worried: 'worried',
  sad: 'crying',
  devastated: 'bawling'
}

const namesFaces = (question, pets) => {
  return pets.every((pet) => question.why.includes(`${ pet.symbol } is ${ FACE_NAMES[pet.mood] }`))
}

const answerIndexOf = (question) => {
  return question.options.findIndex((option) => option.mint === question.answer)
}

// An order question's options, first to last as its answer has them.
const orderedOptions = (question) => {
  return question.answer.split('>').map((mint) => {
    return question.options.find((option) => option.mint === mint)
  })
}

const isFalling = (values) => {
  const isUnderTheOneBefore = (value, index) => index === 0 || values[index - 1] > value

  return values.every(isUnderTheOneBefore)
}

// "Worth $1.9M in all"
const ORDER_NOTE_READERS = { marketCap: ([usd]) => usd }

// Read from the notes alone, the numbers fall from the first of the answer to its last.
const orderNotesProblems = (question) => {
  const notes = orderedOptions(question).map((option) => option?.note)
  if (notes.some((note) => typeof note !== 'string')) return ['an option has no note']

  const read = ORDER_NOTE_READERS[question.fact.metric]
  if (!read) return [`no order note reader for ${ question.fact.metric }`]

  return isFalling(notes.map((note) => read(numbersIn(note))))
    ? []
    : ['the notes do not give the order']
}

// Read from the drawn pets alone, the looks fall from the first of the answer to its last.
const orderLookProblems = (question, petOf) => {
  const read = LOOK_READERS[question.fact.metric]
  if (!read) return [`no look reader for ${ question.fact.metric }`]

  const pets = orderedOptions(question).map((option) => petOf(option.mint))
  const isEgg = (pet) => pet.stage === 'egg'

  return [
    pets.some(isEgg) ? 'an egg shows no face' : null,
    pets.some(hidesItsFace) ? 'a pet that hides its face (asleep or sick)' : null,
    isFalling(pets.map(read)) ? null : 'the looks do not give the order',
    namesFaces(question, pets) ? null : 'the why does not name the faces',
    question.options.some((option) => option.note) ? 'an option shows its number' : null
  ].filter(Boolean)
}

const notesProblems = (question) => {
  if (question.type === 'order') return orderNotesProblems(question)
  if (question.type !== 'pick') return ['notes on a question that is not a pick']

  const notes = question.options.map((option) => option.note)
  if (notes.some((note) => typeof note !== 'string')) return ['an option has no note']

  const { rule, metric } = question.fact

  if (rule === 'only') {
    const set = notes.map((note) => isSetNote(note, metric))
    const isRight = set.filter(Boolean).length === 1 && set[answerIndexOf(question)]
    const namesBothKeys = (note) => Object.values(KEY_NAMES).every((name) => note.includes(name))

    if (!notes.every(namesBothKeys)) return ['an option does not name both keys']

    return isRight ? [] : ['the notes do not point to one answer']
  }

  const read = NOTE_READERS[metric]
  if (!read) return [`no note reader for ${ metric }`]

  const values = notes.map((note) => read(numbersIn(note)))

  return isStrictBest(values, answerIndexOf(question), rule)
    ? []
    : ['the notes do not point to the answer']
}

const UP_FACES = ['happy', 'ecstatic']
const DOWN_FACES = ['worried', 'sad', 'devastated']

// The pet's own face, read back as up or down.
const ownFaceProblems = (question, petOf) => {
  const pet = petOf(question.pet.mint)
  const faces = question.answer === 'up' ? UP_FACES : DOWN_FACES

  return faces.includes(pet.mood) && !hidesItsFace(pet) ? [] : ['the face does not say it']
}

const faceWayOf = (pet) => {
  if (UP_FACES.includes(pet.mood)) return 1
  if (DOWN_FACES.includes(pet.mood)) return -1

  return 0
}

// "Which one went the other way?": every face shows up or down, and one face alone goes the
// other way from the rest.
const otherWayLookProblems = (question, pets) => {
  const ways = pets.map(faceWayOf)
  const isOdd = (way) => ways.filter((other) => other === way).length === 1
  const isRight = !ways.includes(0) && ways.filter(isOdd).length === 1 &&
    isOdd(ways[answerIndexOf(question)])

  return [
    pets.some(hidesItsFace) ? 'a pet that hides its face (asleep or sick)' : null,
    isRight ? null : 'the faces do not point to one answer',
    question.options.some((option) => option.note) ? 'an option shows its number' : null
  ].filter(Boolean)
}

const lookProblems = (question, petOf) => {
  if (question.hidePet) return ['a look question hides its pets']
  if (question.type === 'order') return orderLookProblems(question, petOf)
  if (question.fact.rule === 'ownFace') return ownFaceProblems(question, petOf)
  if (question.fact.rule === 'otherWay') {
    return otherWayLookProblems(question, question.options.map((option) => petOf(option.mint)))
  }
  if (question.type === 'truth') {
    const pet = petOf(question.pet.mint)
    const faces = question.answer !== (question.fact.negate === true) ? UP_FACES : DOWN_FACES

    return faces.includes(pet.mood) ? [] : ['the face does not say it']
  }

  const isShownRule = ['onlyGhost', 'onlyAppetite', 'onlyEgg'].includes(question.fact.rule)
  if (isShownRule) return []

  const read = LOOK_READERS[question.fact.metric]
  if (!read) return [`no look reader for ${ question.fact.metric }`]

  const pets = question.options.map((option) => petOf(option.mint))
  const eggs = pets.filter((pet) => pet.stage === 'egg')
  const faceless = pets.filter(hidesItsFace)
  const values = pets.map(read)
  const isFaceRead = question.fact.metric !== 'health'

  return [
    eggs.length > 0 ? 'an egg shows no face' : null,
    faceless.length > 0 ? 'a pet that hides its face (asleep or sick)' : null,
    isStrictBest(values, answerIndexOf(question), question.fact.rule)
      ? null
      : 'the looks do not point to the answer',
    isStrictOrder(pets, values, question.fact) ? null : 'the looks are not in the numbers\' order',
    isFaceRead && !namesFaces(question, pets) ? 'the why does not name the faces' : null
  ].filter(Boolean)
}

const SOURCE_CHECKS = {
  prompt: (question) => {
    return /\d|\bset\b/.test(question.prompt) ? [] : ['the prompt gives nothing to reason from']
  },
  notes: notesProblems,
  look: lookProblems,
  clue: (question) => {
    return /\d/.test(question.clue ?? '') ? [] : ['the clue gives nothing to work it out from']
  },
  idea: () => [],
  chart: (question) => {
    const { closes = [], days = [] } = question.chart ?? {}

    return days.length > 1 && closes.length === days.length + 1 ? [] : ['no line to read']
  }
}

// A guess is worked out from the prompt, a clue or a shown look, never at a hidden number.
const GUESS_SOURCES = ['prompt', 'clue', 'look']

const answerableProblems = (question, petOf) => {
  const source = sourceFor(question)
  if (!source) return [`${ question.id } has no source`]

  const hidesAPickWithNoNotes = question.type === 'pick' && question.hidePet &&
    question.options.every((option) => option.note === null)

  const isBlindGuess = question.type === 'guess' && !GUESS_SOURCES.includes(source)

  return [
    ...SOURCE_CHECKS[source](question, petOf),
    isBlindGuess ? 'a guess at a number nobody showed' : null,
    question.hidePet && source !== 'prompt' ? 'hides its pet with nothing in the prompt' : null,
    hidesAPickWithNoNotes ? 'a blind pick' : null
  ].filter(Boolean)
}

// A dollar amount with more than 6 decimals: "$0.00004812", "$0.000000087".
const HARD_DOLLARS = /\$0\.\d{7,}/

describe('numbers in sums', () => {
  // Every lesson round, practice, quiz and pet question on the sample days and the real-like
  // wallet, idea cards and sliders included: no dollar amount runs past 6 decimals.
  const wallets = [SAMPLE, ...SAMPLE_DAYS, REAL_WALLET_PETS].map((pets) => ({ pets }))

  it.each(wallets)('show no price past 6 decimals in wallet %#', ({ pets }) => {
    const isGuess = (question) => question.type === 'guess' && question.range.unit === '$'

    const problems = DAYS.slice(0, 4).flatMap((day) => {
      const lessons = LESSON_KEYS.flatMap((key) => {
        return [...roundsOf(key, pets, day), practiceLessonOf(key, pets, day)]
      })

      const questions = [
        ...lessons.flatMap((lesson) => lesson.questions),
        ...quizOf(LESSON_KEYS, pets, day).questions,
        ...pets.map((pet) => petQuestionOf(LESSON_KEYS, pet, day)).filter(Boolean)
      ]

      // A dollar slider whose stops sit under a millionth of a dollar apart prints 7 decimals or
      // more: "$0.000000087".
      const isFine = (question) => question.range.step < 1e-6
      const sliders = questions.filter(isGuess).filter(isFine).map((question) => {
        return `${ question.id } slides by $${ question.range.step }`
      })

      const texts = [
        ...lessons.map((lesson) => lesson.idea),
        ...questions.flatMap((question) => [...textsOf(question), question.why])
      ]

      return [...texts.filter((text) => HARD_DOLLARS.test(text ?? '')), ...sliders]
    })

    expect([...new Set(problems)].slice(0, 10)).toEqual([])
  }, SLOW_MS)
})

describe('every question', () => {
  it('has its source listed, and only for makers that exist', () => {
    const listed = Object.entries(SOURCES).flatMap(([key, makers]) => {
      return Object.keys(makers).map((maker) => `${ key }.${ maker }`)
    })

    expect(listed.sort()).toEqual(LESSON_KEYS.flatMap(makerIdsOf).sort())
  })

  it.each(Object.entries(HABITATS))('can be answered from the screen in the %s habitat',
    (_, pets) => {
      const petOf = petLookupOf(pets)
      const questions = LESSON_KEYS.flatMap((key) => {
        return DAYS.flatMap((day) => roundsOf(key, pets, day).flatMap((lesson) => lesson.questions))
      })

      const problems = questions.flatMap((question) => {
        const labelled = (problem) => `${ question.id }: ${ problem }`

        return answerableProblems(question, petOf).map(labelled)
      })

      expect([...new Set(problems)]).toEqual([])
    })

  // A maker whose only pets teach the lesson can't be asked that day (the teacher rests), so
  // the sample days with other moves count too. The sample holds two bags to sell and POND
  // teaches Slippage, so its bigger sale pick could only ask about the teacher, and the idea,
  // the guess and the sums leave it no room. It holds two stablecoins too, and SUSD, the one off
  // $1, teaches Stablecoins, so its furthest-from-$1 pick has one stablecoin left to show.
  const NEEDS_THE_TEACHER = ['slippage.biggerSale', 'stablecoins.whichSlipped']

  it.each(LESSON_KEYS)('reaches every maker of %s over the sample days', (key) => {
    const habitats = [SAMPLE, ...SAMPLE_DAYS]

    const asked = new Set(habitats.flatMap((pets) => {
      return DAYS.flatMap((day) => roundsOf(key, pets, day))
        .flatMap((lesson) => lesson.questions.map((question) => question.id))
    }))

    const isSpared = (id) => [...NEEDS_THE_TEACHER, ...NEEDS_DAILY_PRICES].includes(id)
    const isMissed = (id) => !asked.has(id) && !isSpared(id)

    expect(makerIdsOf(key).filter(isMissed)).toEqual([])
  }, SLOW_MS)
})

// A why names only pets the question was about: named in its words, an option, or the pet
// that asks in its own voice.
const NAMES = [...new Set([...SAMPLE, ...EXAMPLE_PETS].map((pet) => pet.symbol))]

const namesIn = (text) => {
  return NAMES.filter((name) => new RegExp(`(^|[^A-Z])${ name }([^A-Z]|$)`).test(text ?? ''))
}

const strangersIn = (question) => {
  const options = question.options ?? []
  const words = [question.prompt, question.voice, question.clue, ...options.map((o) => o.text)]

  const about = new Set([
    ...words.flatMap(namesIn),
    ...options.map((option) => option.name),
    ...(question.voice && question.pet ? [question.pet.name] : [])
  ])

  return namesIn(question.why).filter((name) => !about.has(name))
}

describe('a why', () => {
  const questionsOn = (pets) => LESSON_KEYS.flatMap((key) => {
    return DAYS.flatMap((day) => roundsOf(key, pets, day).flatMap((lesson) => lesson.questions))
  })

  it.each(Object.entries(HABITATS))('names only the question\'s pets in the %s habitat',
    (_, pets) => {
      const strangers = questionsOn(pets).flatMap((question) => {
        return strangersIn(question).map((name) => `${ question.id }: ${ name }`)
      })

      expect([...new Set(strangers)]).toEqual([])
    })

  it('catches a why that names a pet the question was not about', () => {
    const question = {
      prompt: 'What can whoever holds a freeze key do?',
      options: [{ key: 'lock', text: 'Stop the coins in your wallet from moving' }],
      pet: { name: 'SUNNY' },
      why: 'A freeze key stops the coins in a wallet from moving. SUNNY: freeze key not set.'
    }

    expect(strangersIn(question)).toEqual(['SUNNY'])
  })
})

// A voice prompt gives the answer away when it says the right option and no other.
const givesItAway = (question) => {
  if (!question.voice || question.type !== 'choice') return false

  const said = (option) => question.voice.toLowerCase().includes(option.text.toLowerCase())
  const right = question.options.find((option) => option.key === question.answer)
  const others = question.options.filter((option) => option !== right)

  return said(right) && !others.some(said)
}

describe('a voice prompt', () => {
  it.each(Object.entries(HABITATS))('takes a step of thought in the %s habitat', (_, pets) => {
    const given = LESSON_KEYS.flatMap((key) => DAYS.flatMap((day) => {
      return roundsOf(key, pets, day).flatMap((lesson) => lesson.questions)
    })).filter(givesItAway)

    expect([...new Set(given.map((question) => question.id))]).toEqual([])
  })

  it('catches a prompt that says the answer', () => {
    const question = {
      type: 'choice',
      voice: 'I\'m up 12% today. Did my price go up?',
      options: [{ key: 'up', text: 'Up' }, { key: 'flat', text: 'Flat' }],
      answer: 'up'
    }

    expect(givesItAway(question)).toBe(true)
  })
})

describe('the school\'s words', () => {
  const ADVICE = /\b(buy now|sell now|wait for|you should|time to (buy|sell))\b/i

  it('never say what to do with money', () => {
    const texts = DAYS.flatMap((day) => LESSON_KEYS.flatMap((key) => {
      return roundsOf(key, SAMPLE, day).flatMap((lesson) => [
        lesson.idea,
        ...lesson.questions.flatMap((question) => [
          question.prompt,
          question.voice,
          question.clue,
          question.why,
          ...(question.options ?? []).map((option) => option.text ?? option.name)
        ])
      ])
    })).filter(Boolean)

    expect([...new Set(texts.filter((text) => ADVICE.test(text)))]).toEqual([])
  })
})

describe('two coins with one ticker', () => {
  const make = lessonByKey('newCoins').makers.sameTicker
  const rng = () => rngOf('twins')

  it('asks about the wallet\'s own twins when it has them, the richer pools first', () => {
    const pond = sampleOf('happyToken')
    const twin = { ...sampleOf('moonToken'), symbol: pond.symbol }
    const question = make([twin, pond], '2026-12-07', { rng: rng() })

    const opening = `^Two coins in your wallet are both called ${ pond.symbol }`

    expect(question.prompt).toMatch(new RegExp(opening))
    expect(question.answer).toBe('address')
  })

  it('makes up a copycat otherwise, and says the ticker is only a name', () => {
    const question = make(SAMPLE, '2026-12-07', { rng: rng() })

    expect(question.prompt).toMatch(/A new coin also called \w+ shows up with \$3K in its pools/)
    expect(question.why).toMatch(/the ticker is only a name/)
  })
})

describe('a pet asking about itself', () => {
  const numbersIn = (text) => (text.match(/[\d.,]+\d/g) ?? []).join(' ')

  it('says the same numbers in its own voice, and never its own ticker', () => {
    const voiced = DAYS.flatMap((day) => LESSON_KEYS.flatMap((key) => {
      return roundsOf(key, SAMPLE, day).flatMap((lesson) => lesson.questions)
    })).filter((question) => question.voice)

    const problems = voiced.flatMap((question) => {
      const { symbol } = SAMPLE.find((pet) => pet.address === question.pet.mint)
      const sameNumbers = numbersIn(question.voice) === numbersIn(question.prompt)

      return [
        sameNumbers ? null : `${ question.id }: other numbers`,
        question.voice.includes(symbol) ? `${ question.id }: names itself` : null
      ].filter(Boolean)
    })

    expect(voiced.length).toBeGreaterThan(0)
    expect([...new Set(problems)]).toEqual([])
  })

  it('asks a new player on day 1 only what the screen shows', () => {
    const fresh = newGameBook().school
    const pets = sampleOn(1)
    const petOf = petLookupOf(pets)

    const asked = pets.map((pet) => {
      return { pet, question: petQuizOf({ school: fresh, pet, day: '2026-12-07', pets }) }
    }).filter((row) => row.question)

    const problems = asked.flatMap(({ pet, question }) => {
      const labelled = (problem) => `${ pet.symbol } ${ question.id }: ${ problem }`

      return [
        ...allProblemsOf(question, [pet]),
        ...answerableProblems(question, petOf),
        question.type === 'guess' ? 'a guess before any lesson' : null
      ].filter(Boolean).map(labelled)
    })

    expect(asked.length).toBeGreaterThanOrEqual(4)
    expect(problems).toEqual([])
  })
})

describe('a question graded on faces', () => {
  const FACE_DAYS = [3, 4, 5]

  const faceQuestionsOn = (day) => {
    const pets = sampleOn(day)
    const isRead = (question) => {
      return sourceFor(question) === 'look' && PET_PICK_TYPES.includes(question.type)
    }

    return {
      pets,
      questions: DAYS.flatMap((date) => LESSON_KEYS.flatMap((key) => {
        return roundsOf(key, pets, date).flatMap((lesson) => lesson.questions.filter(isRead))
      }))
    }
  }

  // Check both renderers against exactly the same questions.
  const cases = new Map()
  const problemsWith = (day, lookupOf) => {
    if (!cases.has(day)) cases.set(day, faceQuestionsOn(day))
    const { pets, questions } = cases.get(day)
    const lookup = lookupOf(pets)

    expect(questions.length).toBeGreaterThan(0)

    return questions.flatMap((question) => lookProblems(question, lookup))
  }

  it.each(FACE_DAYS)('reads on sample day %i exactly as it is graded', (day) => {
    expect([...new Set(problemsWith(day, petLookupOf))]).toEqual([])
  }, SLOW_MS)

  // The bug the tester met: the screen looked pets up with the day 1 examples winning over
  // the habitat's own, so a sample pet was drawn as on day 1 and graded as today.
  it('is caught when the pets are drawn as on day 1', () => {
    const examplesWin = (pets) => {
      const states = new Map(pets.map((pet) => [pet.address, pet]))

      for (const pet of SAMPLE) states.set(pet.address, pet)

      return (mint) => states.get(mint)
    }

    const problems = FACE_DAYS.flatMap((day) => problemsWith(day, examplesWin))
    expect(problems).toContain('the looks do not point to the answer')
  })

  it('is caught when only the right one reads best, not the order of all of them', () => {
    const { pets, questions } = faceQuestionsOn(4)
    const isPickOfThree = (question) => question.type === 'pick' && question.options.length === 3
    const three = questions.find(isPickOfThree)
    const lookup = petLookupOf(pets)
    const mints = three.options.map((option) => option.mint)
    const [one, two] = mints.filter((mint) => mint !== three.answer)

    // The two wrong ones swap faces: the right one still reads best.
    const swapped = (mint) => {
      const other = { [one]: two, [two]: one }[mint]

      return other ? { ...lookup(mint), mood: lookup(other).mood } : lookup(mint)
    }

    expect(lookup(one).mood).not.toBe(lookup(two).mood)
    expect(lookProblems(three, swapped)).toContain('the looks are not in the numbers\' order')
  })
})

describe('a planted blind question', () => {
  const restore = []

  afterEach(() => {
    for (const undo of restore.splice(0)) undo()
  })

  const plant = (key, id, spoil) => {
    const lesson = lessonByKey(key)
    const original = lesson.makers[id]

    lesson.makers[id] = (...args) => {
      const question = original(...args)

      return question && spoil(question)
    }

    restore.push(() => {
      lesson.makers[id] = original
    })
  }

  const problemsFor = (key, id) => {
    const petOf = petLookupOf(SAMPLE)

    return DAYS.flatMap((day) => roundsOf(key, SAMPLE, day))
      .flatMap((lesson) => lesson.questions)
      .filter((question) => question.id === `${ key }.${ id }`)
      .flatMap((question) => answerableProblems(question, petOf))
  }

  const withNotes = (question, notesOf) => {
    const notes = notesOf(question.options.map((option) => option.note))

    const options = question.options.map((option, index) => ({ ...option, note: notes[index] }))

    return { ...question, options }
  }

  it.each([
    ['size', 'bigger', (question) => withNotes(question, (notes) => notes.map(() => null))],
    ['pools', 'most', (question) => withNotes(question, (notes) => [...notes.slice(1), notes[0]])],
    ['energy', 'usualDay', (question) => ({ ...question, prompt: 'Is today a usual day?' })],
    ['mood', 'guessMove', (question) => ({ ...question, clue: null })],
    ['comebacks', 'backUp', (question) => ({ ...question, prompt: 'What rise takes it back?' })],
    ['mood', 'didBetter', (question) => {
      const other = question.options.find((option) => option.mint !== question.answer)

      return { ...question, answer: other.mint }
    }]
  ])('in %s.%s is caught', (key, id, spoil) => {
    expect(problemsFor(key, id)).toEqual([])

    plant(key, id, spoil)

    expect(problemsFor(key, id).length).toBeGreaterThan(0)
  })
})

describe('the face question', () => {
  it('is never about an egg, which has no face', () => {
    const eggs = HABITATS.eggs
    const petOf = petLookupOf(eggs)
    const faces = DAYS.map((day) => lessonByKey('mood').makers.face(eggs, day, { rng: rngOf(day) }))

    expect(faces.filter((question) => petOf(question.pet.mint).stage === 'egg')).toEqual([])
  })
})

describe('the question mix', () => {
  const isTruth = (question) => question.type === 'truth'

  const canGuess = (key, pets, day) => {
    const makers = Object.values(lessonByKey(key).makers)

    const isGuessKind = (made) => ['guess', 'worked'].includes(made ? questionKindOf(made) : null)

    return makers.some((make) => isGuessKind(make(pets, day, { rng: rngOf('probe') })))
  }

  // A replay takes a guess only when the day has not asked it yet, so the first round has one.
  it.each(Object.entries(HABITATS))('in the %s habitat: at most 1 true or false, a guess when '
    + 'one can be built, 2 types or more', (_, pets) => {
    for (const key of LESSON_KEYS) {
      for (const day of DAYS.slice(0, 4)) {
        for (const [round, lesson] of roundsOf(key, pets, day).entries()) {
          const types = new Set(lesson.questions.map(questionKindOf))
          const hasGuess = types.has('guess') || types.has('worked')

          expect(lesson.questions.filter(isTruth).length, key).toBeLessThanOrEqual(1)
          expect(types.size, key).toBeGreaterThanOrEqual(2)
          if (round === 0) expect(hasGuess, key).toBe(canGuess(key, pets, day))
        }
      }
    }
  })

  const isSum = (question) => typeof question.sum === 'string'

  // Every lesson, round and practice on the sample days and the real-like wallet: an idea
  // question with no sum opens, at most 2 sums follow, never two of one kind, and no maker twice.
  it('opens on an idea, asks at most 2 sums, never the same sum twice nor a maker twice', () => {
    const wallets = [SAMPLE, ...SAMPLE_DAYS, REAL_WALLET_PETS]

    const problems = wallets.flatMap((pets) => LESSON_KEYS.flatMap((key) => {
      return DAYS.slice(0, 3).flatMap((day) => {
        const lessons = [...roundsOf(key, pets, day), practiceLessonOf(key, pets, day)]

        return lessons.flatMap(({ questions }) => {
          const ids = questions.map((question) => question.id)
          const sums = questions.filter(isSum).map((question) => question.sum)
          const [first] = questions

          return [
            first && (isSum(first) || first.type === 'guess') ? `${ first.id } opens` : null,
            sums.length > 2 ? `${ key }: ${ sums.length } sums` : null,
            new Set(sums).size < sums.length ? `${ key }: ${ sums.join(',') }` : null,
            new Set(ids).size < ids.length ? `${ key }: ${ ids.join(',') }` : null
          ].filter(Boolean)
        })
      })
    }))

    expect([...new Set(problems)]).toEqual([])
  })

  it('asks at most 1 true or false in the daily quiz', () => {
    for (const day of DAYS) {
      for (const round of ROUNDS) {
        const { questions } = quizOf(LESSON_KEYS, SAMPLE, day, round)

        expect(questions).toHaveLength(3)
        expect(questions.filter(isTruth).length).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('a replay the same day', () => {

  // Every maker that can ask about a pet other than the teacher, who rests.
  const askableIdsOf = (key, pets, day) => {
    const lesson = lessonByKey(key)
    const teacher = lesson.teacher(pets)
    const rest = (pet) => (pet.address === teacher?.address ? { ...pet, resting: true } : pet)
    const resting = pets.map(rest)
    const seeds = Array.from({ length: 8 }, (_, index) => `${ day }|${ index }`)

    const canAsk = ([, make]) => seeds.some((seed) => {
      return make(resting, day, { rng: rngOf(seed) }) !== null
    })

    return Object.entries(lesson.makers).filter(canAsk).map(([id]) => `${ key }.${ id }`)
  }

  // Once POND teaches Slippage, MRKT is the only sample pet left to sell, and the fetch guess
  // about it comes first every round. The guess shows the share of its pools this one asks.
  const LEAKS_INTO_THE_GUESS = ['slippage.shareOfPools']

  // A round asks one sum of a kind, so a lesson with more makers of one kind than 4 takes that
  // many rounds to reach them all.
  const roundsToAskAll = (askable) => {
    const kinds = askable.map((id) => SUM_KINDS[id]).filter(Boolean)
    const counts = kinds.map((kind) => kinds.filter((other) => other === kind).length)

    return Math.max(4, ...counts)
  }

  // How many new questions a replay can still take from these makers: at most one true or false,
  // at most 2 sums of different kinds and one of each idea (SAME_IDEAS), as a round allows. A
  // round draws each maker once, so one that builds only with other draws, or leaks into a
  // chosen one, can leave one more slot to a repeat.
  const roomFor = (key, ids, day) => {
    const lesson = lessonByKey(key)
    const typeOf = (id) => {
      return lesson.makers[id.split('.')[1]](SAMPLE, day, { rng: rngOf(id) })?.type
    }

    const isFirstOfIdea = (id, index) => {
      const isSameIdea = (other) => SAME_IDEAS[other] === SAME_IDEAS[id]

      return !SAME_IDEAS[id] || ids.findIndex(isSameIdea) === index
    }

    const kinds = new Set(ids.map((id) => SUM_KINDS[id]).filter(Boolean))
    const plain = ids.filter(isFirstOfIdea).filter((id) => !SUM_KINDS[id])
    const truths = plain.filter((id) => typeOf(id) === 'truth')

    return plain.length - truths.length + Math.min(1, truths.length) + Math.min(2, kinds.size)
  }

  it.each(LESSON_KEYS)('of %s repeats a maker only when nothing new is left to ask', (key) => {
    for (const day of DAYS) {
      const [first, second] = roundsOf(key, SAMPLE, day).map((lesson) => {
        return lesson.questions.map((question) => question.id)
      })

      const repeats = second.filter((id) => first.includes(id))
      const fresh = askableIdsOf(key, SAMPLE, day).filter((id) => !first.includes(id))
      const most = Math.max(0, QUESTIONS_PER_LESSON - roomFor(key, fresh, day)) + 1

      expect(repeats.length, `${ day } ${ repeats }`).toBeLessThanOrEqual(most)
    }
  })

  it.each(LESSON_KEYS)('of %s asks every question it can within its rounds', (key) => {
    const day = '2026-12-07'
    const askable = askableIdsOf(key, SAMPLE, day)
    const rounds = Array.from({ length: roundsToAskAll(askable) }, (_, round) => round)
    const asked = new Set(rounds.flatMap((round) => {
      return lessonOf(key, SAMPLE, day, round).questions.map((question) => question.id)
    }))

    const isMissed = (id) => !asked.has(id) && !LEAKS_INTO_THE_GUESS.includes(id)

    expect(askable.length).toBeGreaterThan(0)
    expect(askable.filter(isMissed)).toEqual([])
  })
})

describe('the Energy and Size lessons', () => {
  const PRICE_MOVES = ['change24h', 'change1h', 'move24h']

  // A signed percent is how the app writes a price move: '+12%', '-3.4%'.
  const SIGNED_PERCENT = /[+-]\d[\d.]*%/

  it.each(['energy', 'size'])('%s never leans on the 24 hour price move', (key) => {
    const lessons = DAYS.flatMap((day) => roundsOf(key, SAMPLE, day))
    const questions = lessons.flatMap((lesson) => lesson.questions)
    const texts = [...lessons.map((lesson) => lesson.idea), ...questions.flatMap(textsOf)]

    expect(questions.filter((question) => PRICE_MOVES.includes(question.fact.metric))).toEqual([])
    expect(texts.filter((text) => SIGNED_PERCENT.test(text))).toEqual([])
  })
})

describe('every printed sum', () => {
  // A number as the screen writes it: "$1.2K", "-14%", "1,900", "0.000012".
  const SHOWN = String.raw`[-+]?\$?\d[\d,]*(?:\.\d+)?[KMBT]?%?`

  const SCALES = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }

  // The number and how finely it is written: "$1.2K" is 1200, to the nearest 100.
  const readOf = (text) => {
    const [, sign, digits, decimals = '', suffix = ''] = text
      .match(/^([-+]?)\$?([\d,]+)(?:\.(\d+))?([KMBT]?)/)

    const scale = SCALES[suffix] ?? 1
    const value = Number(`${ digits.replaceAll(',', '') }.${ decimals || '0' }`) * scale

    return { value: sign === '-' ? -value : value, unit: 10 ** -decimals.length * scale }
  }

  const valueOf = (text) => readOf(text).value

  // A sum is right when a player who redoes it on the numbers shown gets the result as written:
  // within half its last digit. Coin counts show 4 digits, so a 5 digit count is to the 10.
  const isWritten = (computed, text) => {
    const { value, unit } = readOf(text)
    const tolerance = Math.max(unit / 2, 5e-4 * Math.abs(value)) + 1e-9

    return Math.abs(Math.abs(computed) - Math.abs(value)) <= tolerance
  }

  const twoApart = (a, b) => Math.abs(valueOf(a) - valueOf(b))

  // Each kind of sum the lessons write, and the result it must have.
  const SUMS = [
    {
      name: 'a ÷ b = c',
      pattern: String.raw`(${ SHOWN })(?: [a-z]+)? ÷ (${ SHOWN })(?: [a-z]+)? = (${ SHOWN })`,
      check: ([a, b, c]) => isWritten(valueOf(a) / valueOf(b), c)
    },
    {
      name: 'a × b = c',
      pattern: String.raw`(${ SHOWN }) × (${ SHOWN }) = (${ SHOWN })`,
      check: ([a, b, c]) => isWritten(valueOf(a) * valueOf(b), c)
    },
    {
      name: 'a + b = c',
      pattern: String.raw`(${ SHOWN }) \+ (${ SHOWN }) = (${ SHOWN })`,
      check: ([a, b, c]) => isWritten(valueOf(a) + valueOf(b), c)
    },
    {
      name: 'a - b = c',
      pattern: String.raw`(${ SHOWN }) - (${ SHOWN }) = (${ SHOWN })`,
      check: ([a, b, c]) => isWritten(valueOf(a) - valueOf(b), c)
    },
    {
      name: 'a ÷ 4 = q, and r stays',
      pattern: String.raw`(${ SHOWN }) ÷ 4 = (${ SHOWN }), and (${ SHOWN }) stays`,
      check: ([a, q, r]) => isWritten(valueOf(a) - valueOf(q), r)
    },
    {
      name: 'p of v is f',
      pattern: String.raw`(${ SHOWN }%) of (${ SHOWN }) is (${ SHOWN })`,
      check: ([p, v, f]) => isWritten(valueOf(p) / 100 * valueOf(v), f)
    },
    {
      name: 'f, paid twice: g',
      pattern: String.raw`is (${ SHOWN }), paid twice: (${ SHOWN })`,
      check: ([f, g]) => isWritten(valueOf(f) * 2, g)
    },
    {
      name: 'p is a on $100 and b on $1,000',
      pattern: String.raw`(${ SHOWN }%) is (${ SHOWN }) on \$100 and (${ SHOWN }) on \$1,000`,
      check: ([p, a, b]) => {
        return isWritten(valueOf(p) / 100 * 100, a) && isWritten(valueOf(p) / 100 * 1000, b)
      }
    },
    {
      name: 'it was a and is b now: c',
      pattern: String.raw`It was (${ SHOWN }) yesterday and is (${ SHOWN }) now: (${ SHOWN })`,
      check: ([a, b, c]) => isWritten(twoApart(a, b), c)
    },
    {
      name: 'you kept a, and doubled that is b',
      pattern: String.raw`You kept (${ SHOWN }), and doubled that is (${ SHOWN })`,
      check: ([a, b]) => isWritten(valueOf(a) * 2, b)
    },
    {
      name: 'a doubles or halves to b, plus the c you took out is d',
      pattern: String.raw`(${ SHOWN }) (doubles|halves) to (${ SHOWN }), plus the (${ SHOWN }) you ` +
        String.raw`took out is (${ SHOWN })`,
      check: ([a, move, b, c, d]) => {
        const by = move === 'doubles' ? 2 : 0.5

        return isWritten(valueOf(a) * by, b) && isWritten(valueOf(b) + valueOf(c), d)
      }
    },
    {
      name: 'r times the coins: n more or fewer',
      pattern: String.raw`= (${ SHOWN }), so [^:]* (${ SHOWN }) times [^:]*: (${ SHOWN }) ` +
        String.raw`(?:more|fewer)`,
      check: ([r, times, n]) => {
        return r === times && isWritten(Math.abs(valueOf(r) - 1) * 100, n)
      }
    },
    {
      name: '$d ÷ p = a and $d ÷ q = b, so c coins',
      pattern: String.raw`= (${ SHOWN }) and \$[\d,.]+ ÷ ${ SHOWN } = (${ SHOWN }), so ` +
        String.raw`(${ SHOWN }) coins`,
      check: ([a, b, c]) => isWritten(valueOf(a) + valueOf(b), c)
    },
    {
      name: '$50 and c of it is w',
      pattern: String.raw`\$50 and (${ SHOWN }%) of it is (${ SHOWN })`,
      check: ([c, w]) => isWritten(50 * (1 + valueOf(c) / 100), w)
    }
  ]

  const HABITATS_TO_WALK = [
    SAMPLE,
    ...SAMPLE_DAYS,
    HABITATS.eggs,
    HABITATS.onePet,
    HABITATS.stablecoins
  ]

  const SEEDS = Array.from({ length: 30 }, (_, index) => index)

  const textsToRead = (question) => [
    question.prompt,
    question.voice,
    question.clue,
    question.why,
    ...(question.options ?? []).flatMap((option) => [option.text, option.note])
  ].filter(Boolean)

  const writtenTexts = () => HABITATS_TO_WALK.flatMap((pets) => LESSONS.flatMap((lesson) => {
    const ideas = DAYS.slice(0, 2).map((day) => lessonOf(lesson.key, pets, day).idea)

    const made = Object.entries(lesson.makers).flatMap(([id, make]) => SEEDS.map((seed) => {
      return make(pets, dayOf(seed % DAYS.length), { rng: rngOf(`${ id }|${ seed }`) })
    })).filter(Boolean)

    return [...ideas.filter(Boolean), ...made.flatMap(textsToRead)]
  }))

  it('adds up exactly on the numbers it shows, in every maker, over many seeds', () => {
    const texts = [...new Set(writtenTexts())]

    const problems = SUMS.flatMap(({ name, pattern, check }) => {
      return texts.flatMap((text) => [...text.matchAll(new RegExp(pattern, 'g'))].map((match) => {
        return check(match.slice(1)) ? null : `${ name }: ${ match[0] }`
      }))
    }).filter(Boolean)

    const found = SUMS.filter(({ pattern }) => texts.some((text) => new RegExp(pattern).test(text)))

    expect([...new Set(problems)]).toEqual([])
    expect(found.map((sum) => sum.name)).toEqual(SUMS.map((sum) => sum.name))
  })

  // "which counts as +20% for a coin this big" left the player a number they could not work
  // out. A big coin's move is scaled only with its sum written out: "-6.2% ÷ 0.6 = -10%".
  it('scales a big coin\'s move only with the sum written out', () => {
    const texts = [...new Set(writtenTexts())]
    const SCALED = new RegExp(String.raw`counts (?:as|like|for) ${ SHOWN }`)
    const WITH_SUM = new RegExp(String.raw`counts as ${ SHOWN } ÷ 0\.[46] = ${ SHOWN }`, 'g')
    const bare = texts.filter((text) => SCALED.test(text.replaceAll(WITH_SUM, '')))
    const summed = texts.filter((text) => text.match(WITH_SUM))

    expect(bare).toEqual([])
    expect(summed.length).toBeGreaterThan(0)
  })
})

describe('a lesson the day after', () => {
  const TODAY = '2026-12-08'
  const idsOf = (lesson) => lesson.questions.map((question) => question.id)
  const askedOn = (ids, day) => Object.fromEntries(ids.map((id) => [id, day]))

  it.each(LESSON_KEYS)('of %s asks new makers before the ones answered right yesterday', (key) => {
    const plain = idsOf(lessonOf(key, SAMPLE, TODAY))
    const asked = askedOn(plain, '2026-12-07')
    const next = idsOf(lessonOf(key, SAMPLE, TODAY, 0, {}, { asked }))
    const practice = idsOf(practiceLessonOf(key, SAMPLE, TODAY, 0, {}, { asked }))
    const isNew = (id) => !plain.includes(id)

    expect(next.filter(isNew).length, next.join(',')).toBeGreaterThan(0)
    expect(practice.filter(isNew).length, practice.join(',')).toBeGreaterThan(0)
  })

  it('brings back a maker answered wrong, and forgets what was right 7 days ago', () => {
    for (const key of LESSON_KEYS) {
      const plain = idsOf(lessonOf(key, SAMPLE, TODAY))
      const [wrong, ...right] = plain
      const yesterday = askedOn(plain, '2026-12-07')
      const missed = { [wrong]: '2026-12-07' }
      const withMiss = lessonOf(key, SAMPLE, TODAY, 0, {}, { asked: yesterday, missed })
      const withoutIt = lessonOf(key, SAMPLE, TODAY, 0, {}, { asked: askedOn(right, '2026-12-07') })
      const older = lessonOf(key, SAMPLE, TODAY, 0, {}, { asked: askedOn(plain, '2026-12-01') })

      expect(idsOf(withMiss), key).toEqual(idsOf(withoutIt))
      expect(idsOf(older), key).toEqual(plain)
    }
  })
})

describe('a practice round', () => {
  const HARDNESS = { guess: 3, choice: 2, chart: 2, order: 2, pick: 1, truth: 0 }

  const hardnessOf = (lesson) => {
    return lesson.questions.reduce((sum, question) => sum + HARDNESS[question.type], 0)
  }

  const promptsOf = (lesson) => lesson.questions.map((question) => question.prompt).join('|')

  const pairs = LESSON_KEYS.flatMap((key) => DAYS.slice(0, 3).map((day) => ({
    lesson: lessonOf(key, SAMPLE, day),
    practice: practiceLessonOf(key, SAMPLE, day)
  })))

  it('has a lesson\'s shape and rules, with other questions than the day\'s lesson', () => {
    const isSame = ({ lesson, practice }) => promptsOf(lesson) === promptsOf(practice)
    const questions = pairs.flatMap(({ practice }) => practice.questions)
    const petOf = petLookupOf(SAMPLE)
    const isFull = ({ practice }) => practice.questions.length === QUESTIONS_PER_LESSON

    expect(pairs.every(isFull)).toBe(true)
    expect(pairs.filter(isSame).length).toBeLessThan(pairs.length / 4)
    expect(questions.flatMap((question) => problemsOf(question, petOf))).toEqual([])
  })

  it('asks the harder kinds first: a guess or a sum before a pick or true or false', () => {
    const total = (side) => pairs.reduce((sum, pair) => sum + hardnessOf(pair[side]), 0)

    // Both carry at most 2 sums now (SUMS_AT_MOST), so practice is at least as hard, not more.
    expect(total('practice')).toBeGreaterThanOrEqual(total('lesson'))
  })
})

// Popular coins: JitoSOL was asked "what would 1,000,000 of them be worth?" and USDC was
// an option in "if each of these fell by half". A coin that follows another price on purpose
// shows only where the question is about it as it is: its keys, its share of the wallet, its
// ticker, or the Stablecoins lesson.
describe('a stablecoin or a staking token', () => {
  const ALLOWED = ['keys', 'tooBig.guessShare', 'tooBig.overHalf', 'newCoins.sameTicker']

  const isAllowed = (id) => {
    const isListed = (one) => id === one || id.startsWith(`${ one }.`)

    return id.startsWith('stablecoins.') || ALLOWED.some(isListed)
  }

  it('is never asked about its cap, a rise to $1, its pools or its price moves', () => {
    const stake = {
      ...sampleOf('healthyLarge'),
      address: 'Stake1',
      symbol: 'STAKE',
      backing: 'staking'
    }

    const pets = [...SAMPLE, stake]
    const stablecoins = SAMPLE.filter((pet) => pet.isStablecoin).map((pet) => pet.address)
    const steady = new Set(['Stake1', ...stablecoins])

    const shows = (question) => {
      const options = (question.options ?? []).map((option) => option.mint)

      return [question.pet?.mint, question.fact?.mint, ...options].some((mint) => steady.has(mint))
    }

    const found = madeQuestions(pets).filter(shows).map((question) => question.id)

    expect([...new Set(found)].filter((id) => !isAllowed(id))).toEqual([])
    expect(found).toContain('tooBig.guessShare')
  })
})

// Popular coins: a first session showed made-up example pets in a quarter of its
// questions. A question about the player's own coins today comes first, then one about one of
// their own past days, and only then an example pet.
// What one maker makes about these pets on each test day, null where it makes nothing.
const madeEachDay = (id, pets) => {
  const [key, name] = id.split('.')
  const make = lessonByKey(key).makers[name]

  return DAYS.map((day) => make(pets, day, { rng: rngOf(`${ id }|${ day }`) }))
}

const madeBy = (id, pets) => madeEachDay(id, pets).filter(Boolean)

describe('a past day', () => {
  const PAST_MAKERS = [
    'dips.moreCoins',
    'dips.fellMore',
    'comebacks.backUp',
    'comebacks.needsMost',
    'chasing.fewerCoins',
    'chasing.tomorrow',
    'mood.didBetter',
    'plans.swingsMore'
  ]

  const showsExample = (question) => {
    return [question.pet, ...(question.options ?? [])].some((row) => row?.example === true)
  }

  // "Dec 4", the UTC day, the way the app shows dates.
  const dateText = (day) => {
    const options = { month: 'short', day: 'numeric', timeZone: 'UTC' }

    return new Date(`${ day }T00:00:00Z`).toLocaleDateString('en-US', options)
  }

  it.each(PAST_MAKERS)('stands in for an example pet in %s', (id) => {
    const questions = madeBy(id, HABITATS.pastDays)

    expect(questions.length).toBeGreaterThan(0)
    expect(questions.every((question) => question.fact.past === true)).toBe(true)
    expect(questions.some(showsExample)).toBe(false)
  })

  it.each(PAST_MAKERS)('falls back to an example pet in %s when there are no daily prices', (id) => {
    const withoutPrices = HABITATS.pastDays.map(({ dailyPrices, ...pet }) => pet)
    const questions = madeBy(id, withoutPrices)

    expect(questions.some((question) => question.fact.past === true)).toBe(false)
    expect(questions.every(showsExample)).toBe(true)
  })

  it('waits while the player\'s own coins fit the question today', () => {
    const withPrices = SAMPLE.map((pet, index) => {
      return pet.priceUsd > 0 ? { ...pet, dailyPrices: dailyPricesOf(pet, index) } : pet
    })

    const pairs = PAST_MAKERS.flatMap((id) => {
      const withPast = madeEachDay(id, withPrices)

      return madeEachDay(id, SAMPLE).map((question, index) => [question, withPast[index]])
    })

    const isOwnToday = ([today]) => today !== null && !showsExample(today)
    const isChanged = ([today, withPast]) => withPast.prompt !== today.prompt
    const ownToday = pairs.filter(isOwnToday)
    const changed = ownToday.filter(isChanged)

    expect(ownToday.length).toBeGreaterThan(10)
    expect(changed).toEqual([])
  })

  it('names its date, and never a number it did not work out', () => {
    const questions = PAST_MAKERS.flatMap((id) => madeBy(id, HABITATS.pastDays))

    const problems = questions.flatMap((question) => {
      const notes = (question.options ?? []).map((option) => option.note ?? '')
      const words = [question.prompt, ...notes].join(' ')
      const days = question.fact.day ? [question.fact.day] : []
      const missing = days.filter((day) => !words.includes(dateText(day)))

      const labelled = (problem) => `${ question.id }: ${ problem }`

      return [
        ...missing.map((day) => labelled(`${ day } not named`)),
        ...allProblemsOf(question, HABITATS.pastDays).map(labelled)
      ]
    })

    expect([...new Set(problems)]).toEqual([])
  })
})

// The owner asked for more kinds of question than sums about average price: a chart question
// shows a coin's own last 7 days as a line and asks for one day of it.
describe('a chart question', () => {
  const CHART_MAKERS = NEEDS_DAILY_PRICES
  const CHART_LESSONS = ['mood', 'dips', 'swings']
  const made = CHART_MAKERS.flatMap((id) => {
    return madeBy(id, HABITATS.pastDays).map((question) => ({ ...question, id }))
  })

  it.each(CHART_MAKERS)('is asked by %s about a coin with daily prices', (id) => {
    expect(made.filter((question) => question.id === id).length).toBeGreaterThan(0)
  })

  it('is never asked about a coin without daily prices, nor an example pet', () => {
    expect(CHART_MAKERS.flatMap((id) => madeBy(id, SAMPLE))).toEqual([])
    expect(CHART_MAKERS.flatMap((id) => madeBy(id, []))).toEqual([])
  })

  it('draws the week it asks about: 7 days, 8 prices, straight from the daily prices', () => {
    const problems = made.flatMap((question) => {
      const pet = HABITATS.pastDays.find((one) => one.address === question.fact.mint)
      const week = rawPastDaysOf(pet).slice(-7)
      const closes = pet.dailyPrices.slice(-9, -1).map((point) => point.close)
      const { days } = question.chart

      return [
        days.length === 7 ? null : 'not 7 days',
        days.every((day, index) => day.key === week[index].day) ? null : 'other days',
        question.chart.closes.join() === closes.join() ? null : 'other prices',
        days.some((day) => day.key === question.answer) ? null : 'the answer is not a day shown'
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect(problems).toEqual([])
  })

  it('has one right day, clear of the others, and a why that names it and its move', () => {
    const dateText = (day) => {
      const options = { month: 'short', day: 'numeric', timeZone: 'UTC' }

      return new Date(`${ day }T00:00:00Z`).toLocaleDateString('en-US', options)
    }

    const problems = made.flatMap((question) => {
      const right = question.chart.days.find((day) => day.key === question.answer)
      const says = (text) => question.why.includes(text)
      const size = right.change.replace(/^[+-]/, '')

      return [
        ...allProblemsOf(question, HABITATS.pastDays),
        says(dateText(question.answer)) ? null : 'the why does not name the day',
        says(size) ? null : 'the why does not give the move',
        isRightAnswer(question, question.answer) ? null : 'the right day is not right',
        question.chart.days.filter((day) => isRightAnswer(question, day.key)).length === 1
          ? null
          : 'more than one right day'
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect(problems).toEqual([])
  })

  // Dollars and percent must agree, so the steepest step on the line is the answer.
  it('is only asked when the steepest step on the line is also the biggest move', () => {
    const steepestOf = (question) => {
      const { closes, days } = question.chart
      const steps = days.map((day, index) => closes[index + 1] - closes[index])
      const sizes = {
        rise: steps,
        fall: steps.map((step) => -step),
        swing: steps.map(Math.abs)
      }[question.fact.kind]

      return days[sizes.indexOf(Math.max(...sizes))].key
    }

    expect(made.filter((question) => steepestOf(question) !== question.answer)).toEqual([])
  })

  // A pet whose last days moved by these percents, the price now `hours` into today.
  const withWeek = (pet, moves, hours = 10) => {
    const today = PAST_START + 30 * DAY_MS
    const first = today - moves.length * DAY_MS
    const closes = moves.reduceRight((later, move) => [later[0] / (1 + move / 100), ...later], [
      pet.priceUsd
    ])

    const points = closes.map((close, day) => ({ t: first + day * DAY_MS, close }))
    const now = { t: today + hours * 60 * 60 * 1000, close: pet.priceUsd }

    return { ...pet, dailyPrices: [...points, now] }
  }

  const CHARTED = HABITATS.pastDays.find((pet) => Array.isArray(pet.dailyPrices))
  const madeOn = (id, moves, hours) => madeBy(id, [withWeek(CHARTED, moves, hours)])

  // A reviewer's numbers: after a 70% fall the week's best day is +5.5%, a step of 2.8 pixels
  // on a chart 161 pixels high. The same after a pump, for the worst day.
  it('is not asked when the answer\'s step is too small to see on the chart', () => {
    const afterACrash = [-70, 3.9, 5.5, 0.5, -0.5, 0.3, -0.2]
    const afterAPump = [150, -3.9, -5.5, -0.5, 0.5, -0.3, 0.2]

    // The week's only rise, 5%, among six big falls: clear of every other day, and 5% of the
    // chart's height.
    const loneRise = [-30, 5, -20, -15, -10, -12, -8]

    expect(madeOn('mood.chartBest', afterACrash)).toEqual([])
    expect(madeOn('dips.chartWorst', afterAPump)).toEqual([])
    expect(madeOn('mood.chartBest', loneRise)).toEqual([])

    const best = madeOn('mood.chartBest', [-2, 3.9, 8.5, 0.5, -0.5, 0.3, -0.2])
    const worst = madeOn('dips.chartWorst', [2, -3.9, -8.5, -0.5, 0.5, -0.3, 0.2])

    expect(best.length).toBeGreaterThan(0)
    expect(worst.length).toBeGreaterThan(0)
    expect(best.every((question) => question.answer === question.chart.days[2].key)).toBe(true)
    expect(worst.every((question) => question.answer === question.chart.days[2].key)).toBe(true)
  })

  // +21% and +16% are 1.3 times apart, but on a chart that also holds a 60% fall the two steps
  // differ by 6% of its height: too close to tell by eye.
  it('is not asked when the runner-up\'s step looks as tall as the answer\'s', () => {
    const closeCall = [21, -17.355, 16, -13.793, -60, 2.5, -1.2]
    const clearCall = [21, -17.355, 16, -13.793, -10, 2.5, -1.2]

    expect(madeOn('mood.chartBest', closeCall)).toEqual([])
    expect(madeOn('mood.chartBest', clearCall).length).toBeGreaterThan(0)
  })

  // From 22:00 UTC today counts as a whole day by the clock's slack. It is not over, so the
  // chart still ends on yesterday.
  it('draws finished days only, never a today that is nearly over', () => {
    const moves = [1, -2, 3.9, 8.5, 0.5, -0.5, 0.3, -0.2]
    const late = madeOn('mood.chartBest', moves, 23)
    const today = new Date(PAST_START + 30 * DAY_MS).toISOString().slice(0, 10)
    const yesterday = new Date(PAST_START + 29 * DAY_MS).toISOString().slice(0, 10)
    const lastDayOf = (question) => question.chart.days.at(-1).key

    expect(late.length).toBeGreaterThan(0)
    expect(late.map(lastDayOf)).toEqual(late.map(() => yesterday))
    expect(late.flatMap((question) => question.chart.days).map((day) => day.key))
      .not.toContain(today)

    expect(late.flatMap((question) => allProblemsOf(question, [withWeek(CHARTED, moves, 23)])))
      .toEqual([])
  })

  // A missed chart came back as the identical chart, its answer already shown.
  it('never comes back as the same chart after a miss: another coin\'s week, or its answer', () => {
    const isChartQuestion = (question) => question.type === 'chart'
    const chartsIn = (pets) => CHART_LESSONS.flatMap((key) => {
      return DAYS.flatMap((day) => roundsOf(key, pets, day))
        .flatMap((round) => round.questions.filter(isChartQuestion))
    })

    const problemOf = (question) => {
      const { retry } = question
      if (retry === null) return question.reveal === true ? null : 'no retry and no answer shown'
      if (retry.type !== 'chart') return 'a retry of another kind'

      return retry.fact.mint === question.fact.mint ? 'the same coin again' : null
    }

    // Among the sample pets, which carry no daily prices, one coin alone has a week to draw.
    const many = chartsIn(HABITATS.pastDays)
    const alone = chartsIn([...SAMPLE, withWeek(CHARTED, [-2, 3.9, 8.5, 0.5, -0.5, 0.3, -0.2])])

    const hasRetry = (question) => question.retry !== null
    const showsItsAnswer = (question) => question.retry === null && question.reveal === true

    expect(many.length).toBeGreaterThan(0)
    expect(alone.length).toBeGreaterThan(0)
    expect(many.map(problemOf).filter(Boolean)).toEqual([])
    expect(many.some(hasRetry)).toBe(true)
    expect(alone.every(showsItsAnswer)).toBe(true)
  }, SLOW_MS)

  it('reaches a lesson round and the quiz, as a kind of its own', () => {
    const rounds = CHART_LESSONS.flatMap((key) => {
      return DAYS.flatMap((day) => roundsOf(key, HABITATS.pastDays, day))
    })

    const quizzes = DAYS.map((day) => quizOf(CHART_LESSONS, HABITATS.pastDays, day))
    const kindsIn = (list) => list.flatMap((round) => round.questions.map(questionKindOf))

    expect(kindsIn(rounds)).toContain('chart')
    expect(kindsIn(quizzes)).toContain('chart')
  }, SLOW_MS)
})

// A second kind that is not a sum: put three pets in order, by their faces or by a number each
// card shows.
describe('an order question', () => {
  const ORDER_MAKERS = ['mood.faceOrder', 'size.capOrder']
  const ORDER_LESSONS = ['mood', 'size']
  const made = ORDER_MAKERS.flatMap((id) => {
    return madeBy(id, SAMPLE).map((question) => ({ ...question, id }))
  })

  const orderOf = (mints) => mints.join('>')
  const mintsOf = (question) => question.options.map((option) => option.mint)

  it.each(ORDER_MAKERS)('is asked by %s on the sample habitat', (id) => {
    expect(made.filter((question) => question.id === id).length).toBeGreaterThan(0)
  })

  it.each(ORDER_MAKERS)('is asked by %s with no pets, about example pets', (id) => {
    const questions = madeBy(id, [])

    expect(questions.length).toBeGreaterThan(0)
    expect(questions.flatMap((question) => allProblemsOf(question, []))).toEqual([])
  })

  it('shows three pets, and its answer is those three in one order', () => {
    const problems = made.flatMap((question) => {
      const mints = mintsOf(question)
      const answer = question.answer.split('>')

      return [
        mints.length === 3 && new Set(mints).size === 3 ? null : 'not three pets',
        [...answer].sort().join() === [...mints].sort().join() ? null : 'other pets in the answer',
        ...allProblemsOf(question, SAMPLE),
        ...answerableProblems(question, petLookupOf(SAMPLE))
      ].filter(Boolean).map((problem) => `${ question.id }: ${ problem }`)
    })

    expect(problems).toEqual([])
  })

  it('never lays the pets out in the right order already', () => {
    expect(made.filter((question) => orderOf(mintsOf(question)) === question.answer)).toEqual([])
  })

  it('is right in one order only', () => {
    const ordersOf = ([a, b, c]) => {
      return [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]
    }

    const rightCounts = made.map((question) => {
      const isRight = (mints) => isRightAnswer(question, orderOf(mints))

      return ordersOf(mintsOf(question)).filter(isRight).length
    })

    expect(new Set(rightCounts)).toEqual(new Set([1]))
  })

  it('is caught when two faces swap, or a note shows another number', () => {
    const face = made.find((question) => question.id === 'mood.faceOrder')
    const lookup = petLookupOf(SAMPLE)
    const [first, second] = face.answer.split('>')
    const other = { [first]: second, [second]: first }
    const swapped = (mint) => {
      return other[mint] ? { ...lookup(mint), mood: lookup(other[mint]).mood } : lookup(mint)
    }

    expect(orderLookProblems(face, swapped)).toContain('the looks do not give the order')

    const cap = made.find((question) => question.id === 'size.capOrder')
    const last = cap.answer.split('>')[2]
    const lifted = (option) => {
      return option.mint === last ? { ...option, note: 'Worth $900T in all' } : option
    }

    expect(orderNotesProblems({ ...cap, options: cap.options.map(lifted) }))
      .toEqual(['the notes do not give the order'])
  })

  // A reviewer: with own moves of +30%, +6% and -30% only 316 of 600 rounds asked about the
  // player's own pets. The first group of two the maker found ended the search.
  it('is about the player\'s own pets whenever three of them can be read apart', () => {
    const isReadable = (pet) => {
      const isGrown = !['egg', 'ghost'].includes(pet.stage) && !pet.isStablecoin
      const hasFace = pet.appetite?.level !== 'sick' && rowOf(pet, 'change24h') !== null

      return isGrown && hasFace && pet.priceUsd > 0
    }

    const withDay = (pet, [value, mood]) => ({
      ...pet,
      mood,
      conditions: [],
      vitals: pet.vitals.map((vital) => (vital.key === 'change24h' ? { ...vital, value } : vital))
    })

    const DAYS_OF_THREE = [[30, 'ecstatic'], [6, 'happy'], [-30, 'devastated']]
    const own = SAMPLE.filter(isReadable).slice(0, 3).map((pet, index) => {
      return withDay(pet, DAYS_OF_THREE[index])
    })

    const make = lessonByKey('mood').makers.faceOrder
    const seeds = Array.from({ length: 600 }, (unused, seed) => seed)
    const questions = seeds.map((seed) => make(own, '2026-12-07', { rng: rngOf(`own|${ seed }`) }))
    const isAboutOwn = (question) => {
      return question !== null && question.options.every((option) => option.example === false)
    }

    expect(own).toHaveLength(3)
    expect(questions.filter(isAboutOwn)).toHaveLength(600)
    expect(new Set(questions.map((question) => question.answer)))
      .toEqual(new Set([own.map((pet) => pet.address).join('>')]))
  })

  it('reaches a lesson round, as a kind of its own', () => {
    const rounds = ORDER_LESSONS.flatMap((key) => DAYS.flatMap((day) => roundsOf(key, SAMPLE, day)))
    const kinds = rounds.flatMap((round) => round.questions.map(questionKindOf))

    expect(kinds).toContain('order')
  }, SLOW_MS)
})

describe('the Ghosts lesson', () => {
  // Popular coins are pretend bags: a question must not say the player can sell them.
  it('asks whether a coin could still be sold, not whether you can sell it', () => {
    const questions = madeBy('ghosts.canYouSell', SAMPLE)

    expect(questions.length).toBeGreaterThan(0)
    const asksCould = (question) => question.prompt.endsWith('Could it still be sold?')

    expect(questions.every(asksCould)).toBe(true)
  })
})

// Pick the plan: $30 all on day 1, $1 a day or all on day 30, on a pet's own last 30 days (a
// real coin's daily prices, a sample coin's own days).
describe('pick the plan', () => {
  const pickPlan = lessonByKey('plans').makers.pickPlan
  const oak = SAMPLE.find((pet) => pet.symbol === 'OAK')
  const monthOf = (from, to) => {
    return Array.from({ length: 30 }, (_, index) => from + (to - from) * index / 29)
  }

  const askOn = (sampleMonth) => {
    const pet = { ...oak, sampleMonth, priceUsd: sampleMonth.at(-1) }

    return pickPlan([pet], '2026-12-07', { rng: rngOf('pickPlan') })
  }

  it('picks the way that got the most coins, worked from the month\'s own prices', () => {
    expect(askOn(monthOf(1, 2)).answer).toBe('first')
    expect(askOn(monthOf(2, 1)).answer).toBe('last')

    const dip = [...monthOf(2, 0.5).slice(0, 15), ...monthOf(0.5, 2).slice(15)]

    expect(askOn(dip).answer).toBe('daily')
  })

  it('says nobody could know it ahead, and the numbers are before fees', () => {
    const question = askOn(monthOf(1, 2))

    expect(question.prompt).toMatch(/^In the last 30 days OAK went from \$.+ on day 1 to \$.+ on/)
    expect(question.why).toMatch(/^Before fees: all on day 1 got .+ coins, \$1 a day .+, all on/)
    expect(question.why).toMatch(/Nobody could know that on day 1: the month had to happen/)
  })

  it('asks nothing when two ways are about the same, never about a pet with no month', () => {
    const noMonth = { ...oak, sampleMonth: null }
    const standIn = pickPlan([noMonth], '2026-12-07', { rng: rngOf('pickPlan') })

    expect(askOn(monthOf(1, 1.0001))).toBeNull()
    expect(standIn === null || standIn.pet.example === true).toBe(true)
  })

  it('reads a real coin\'s month from its daily prices', () => {
    const pets = HABITATS.pastDays.map((pet) => ({ ...pet, sampleMonth: null }))
    const question = pickPlan(pets, '2026-12-07', { rng: rngOf('pickPlan') })

    expect(question).not.toBeNull()
    expect(allProblemsOf({ ...question, id: 'plans.pickPlan' }, pets)).toEqual([])
  })
})
