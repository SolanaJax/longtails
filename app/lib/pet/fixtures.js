import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { DAY, HOUR } from '@/app/lib/format'
import {
  APPETITES,
  CONDITIONS,
  MOODS,
  STAGES
} from '@/app/lib/pet/contract'
import { derivePetState } from '@/app/lib/pet/engine'
import { STAGE } from '@/app/lib/pet/engine/names'

// Sample inputs and the pets the engine makes from them. The pets are built by running the
// engine, so they always match it. Between them they cover every stage, mood and condition.

export const FIXTURE_NOW = Date.UTC(2026, 11, 4, 12, 0, 0)

// The pool's numbers come with the token in one tokens/multi call (include=top_pools).
const FIELD_ENDPOINTS = {
  priceUsd: ENDPOINTS.tokensMulti,
  change: ENDPOINTS.tokensMulti,
  volumeUsd: ENDPOINTS.tokensMulti,
  liquidityUsd: ENDPOINTS.tokensMulti,
  marketCapUsd: ENDPOINTS.tokensMulti,
  fdvUsd: ENDPOINTS.tokensMulti,
  topPoolAddress: ENDPOINTS.tokensMulti,
  txns: ENDPOINTS.tokensMulti,
  gtScore: ENDPOINTS.tokenInfo,
  holders: ENDPOINTS.tokenInfo,
  'holders.top10Percent': ENDPOINTS.topHolders,
  hasMintAuthority: ENDPOINTS.tokenInfo,
  hasFreezeAuthority: ENDPOINTS.tokenInfo,
  sellPressure: ENDPOINTS.poolTrades,
  holdersChange7d: ENDPOINTS.holdersChart,
  news: ENDPOINTS.news
}

const FETCHED_AT = FIXTURE_NOW - 30 * 1000

const sourceFor = ([field, endpoint]) => [field, { endpoint, fetchedAt: FETCHED_AT }]

const SOURCES = Object.fromEntries(Object.entries(FIELD_ENDPOINTS).map(sourceFor))

const BASE_SNAPSHOT = {
  address: 'Samp1eMint11111111111111111111111111111111',
  name: 'Sample',
  symbol: 'SAMPLE',
  imageUrl: null,
  palette: ['#f2a93b', '#3b6ef2', '#1d1d1f'],
  logoPixels: null,
  coinId: null,
  asset: null,
  description: null,
  categories: [],
  priceUsd: 0.042,
  change: { m5: 0.1, h1: 0.5, h6: 1.2, h24: 2.1 },
  volumeUsd: { h1: 18_000, h24: 420_000 },
  txns: {
    h1: { buys: 120, sells: 110, buyers: 80, sellers: 70 },
    h24: { buys: 2_400, sells: 2_250, buyers: 900, sellers: 850 }
  },
  liquidityUsd: 1_400_000,
  liquidityPools: null,
  marketCapUsd: 42_000_000,
  fdvUsd: 42_000_000,
  topPoolAddress: 'Samp1ePoo111111111111111111111111111111111',
  poolCreatedAt: FIXTURE_NOW - 400 * DAY,
  launchedAt: FIXTURE_NOW - 400 * DAY,
  usualVolume: null,
  gtScore: 78,
  holders: { count: 24_000, top10Percent: 31 },
  hasMintAuthority: false,
  hasFreezeAuthority: false,
  isStablecoin: false,
  sellPressure: {
    windowMinutes: 60,
    buyCount: 64,
    sellCount: 58,
    buyVolumeUsd: 9_000,
    sellVolumeUsd: 8_000,
    topSellersCount: 3,
    topSellersVolumeUsd: 2_400,
    topSellersShare: 0.3
  },
  holdersChange7d: 1.5,
  news: [],
  sources: SOURCES,
  answered: [...new Set(Object.values(FIELD_ENDPOINTS))],
  listed: true,
  fetchedAt: FETCHED_AT
}

const NESTED_FIELDS = ['change', 'volumeUsd', 'txns', 'holders', 'sellPressure']

// A full, healthy snapshot with the given fields replaced. Nested objects merge one level deep,
// and passing null for one of them makes the whole field null.
export const makeSnapshot = (overrides = {}) => {
  const merged = { ...BASE_SNAPSHOT, ...overrides }

  for (const field of NESTED_FIELDS) {
    const override = overrides[field]
    const mergeable = override && typeof override === 'object' && BASE_SNAPSHOT[field]

    if (mergeable) merged[field] = { ...BASE_SNAPSHOT[field], ...override }
  }

  return merged
}

// A snapshot where every field except the address and symbol is missing.
export const makeEmptySnapshot = ({ address, symbol = null }) => ({
  address,
  name: null,
  symbol,
  imageUrl: null,
  palette: null,
  logoPixels: null,
  coinId: null,
  asset: null,
  description: null,
  categories: null,
  priceUsd: null,
  change: { m5: null, h1: null, h6: null, h24: null },
  volumeUsd: { h1: null, h24: null },
  txns: { h1: null, h24: null },
  liquidityUsd: null,
  liquidityPools: null,
  marketCapUsd: null,
  fdvUsd: null,
  topPoolAddress: null,
  poolCreatedAt: null,
  launchedAt: null,
  usualVolume: null,
  gtScore: null,
  holders: { count: null, top10Percent: null },
  hasMintAuthority: null,
  hasFreezeAuthority: null,
  isStablecoin: false,
  sellPressure: null,
  holdersChange7d: null,
  news: [],
  sources: {},
  answered: [],
  listed: null,
  fetchedAt: FETCHED_AT
})

const HISTORY_HOURS_AGO = [48, 36, 24, 12, 6, 2]

// Readings every few hours over the last 48h. Liquidity sits at `from` until 24h ago, then
// moves in a straight line towards `to` (the value now).
export const makeHistory = ({ from, to, now = FIXTURE_NOW }) => {
  const liquidityAt = (hoursAgo) => {
    if (hoursAgo >= 24) return from

    return from + (to - from) * (24 - hoursAgo) / 24
  }

  return HISTORY_HOURS_AGO.map((hoursAgo) => ({
    t: now - hoursAgo * HOUR,
    liquidityUsd: liquidityAt(hoursAgo),
    holdersCount: null,
    priceUsd: null
  }))
}

// Two earlier price readings, 10 and 20 minutes ago, so a stablecoin's price counts as steady.
export const steadyPrices = (priceUsd, now = FIXTURE_NOW) => [20, 10].map((minutesAgo) => ({
  t: now - minutesAgo * 60_000,
  liquidityUsd: null,
  holdersCount: null,
  priceUsd
}))

export const makeHolding = ({ address, amount, valueUsd, heldFor }) => ({
  address,
  amount,
  valueUsd,
  acquiredAt: heldFor === null ? null : FIXTURE_NOW - heldFor,
  tokenAccount: null,
  tokenProgram: 'token'
})

const newsItem = (title, hoursAgo) => ({
  title,
  url: 'https://www.coingecko.com/en/news',
  source: 'CoinGecko',
  publishedAt: FIXTURE_NOW - hoursAgo * HOUR
})

// The last 24 hours of trading against a usual day, the median of the last 30.
const usualDay = (todayUsd, usualUsd, basis = 'coin') => ({ usualUsd, todayUsd, days: 30, basis })

const scenario = ({ label, snapshot, holding = null, history = [], firstSeenAt }) => ({
  label,
  input: { snapshot, holding, history, now: FIXTURE_NOW, firstSeenAt }
})

// Made-up tokens, so no sample ever puts bad news next to a real coin's name.
const OAK = 'Samp1eTree111111111111111111111111111111111'
const BISK = 'Samp1eBiscuit111111111111111111111111111111'
const DRIP = 'Samp1eDrip111111111111111111111111111111111'
const STDY = 'Samp1eSteadyDo11ar1111111111111111111111111'

export const SCENARIOS = {
  healthyLarge: scenario({
    label: 'Healthy large token, held for months',
    snapshot: makeSnapshot({
      address: OAK,
      name: 'Old Oak',
      symbol: 'OAK',
      description: 'Old Oak is a slow and steady community token with a top hat for a logo.',
      priceUsd: 0.62,
      change: { m5: 0, h1: 0.4, h6: 1.1, h24: 3 },
      volumeUsd: { h1: 1_900_000, h24: 45_000_000 },
      liquidityUsd: 30_000_000,
      marketCapUsd: 1_800_000_000,
      usualVolume: usualDay(45_000_000, 41_000_000),
      gtScore: 88,
      holders: { count: 710_000, top10Percent: 42 },
      holdersChange7d: 1.2
    }),
    holding: makeHolding({ address: OAK, amount: 1200, valueUsd: 744, heldFor: 200 * DAY }),
    history: makeHistory({ from: 29_000_000, to: 30_000_000 })
  }),
  pumpingMeme: scenario({
    label: 'Memecoin pumping hard, bought two hours ago',
    snapshot: makeSnapshot({
      address: 'PumPk1ngMeme111111111111111111111111111111',
      name: 'Pumpkin Cat',
      symbol: 'PCAT',
      description: 'Pumpkin Cat is a cat-themed memecoin.',
      priceUsd: 0.00004812,
      change: { m5: 2.1, h1: 12.4, h6: 31, h24: 64 },
      volumeUsd: { h1: 1_100_000, h24: 9_000_000 },
      liquidityUsd: 1_200_000,
      marketCapUsd: 40_000_000,
      usualVolume: usualDay(9_000_000, 2_600_000, 'pool'),
      gtScore: 52,
      holders: { count: 8_300, top10Percent: 38 },
      holdersChange7d: 11,
      news: [newsItem('Pumpkin Cat lists on a new exchange', 3)]
    }),
    holding: makeHolding({
      address: 'PumPk1ngMeme111111111111111111111111111111',
      amount: 4_000_000,
      valueUsd: 192.48,
      heldFor: 2 * HOUR
    }),
    history: makeHistory({ from: 900_000, to: 1_200_000 })
  }),
  slowRug: scenario({
    label: 'Slow rug: liquidity draining and three wallets dumping',
    snapshot: makeSnapshot({
      address: 'S1owRugTok3n11111111111111111111111111111',
      name: 'Moon Rocket',
      symbol: 'MRKT',
      priceUsd: 0.0031,
      change: { m5: -0.4, h1: -3, h6: -9, h24: -14 },
      volumeUsd: { h1: 46_000, h24: 210_000 },
      liquidityUsd: 38_000,
      marketCapUsd: 3_100_000,
      gtScore: 41,
      holders: { count: 2_100, top10Percent: 71 },
      hasMintAuthority: true,
      sellPressure: {
        windowMinutes: 60,
        buyCount: 9,
        sellCount: 31,
        buyVolumeUsd: 4_000,
        sellVolumeUsd: 41_200,
        topSellersCount: 3,
        topSellersVolumeUsd: 32_100,
        topSellersShare: 0.78
      },
      holdersChange7d: -6
    }),
    holding: makeHolding({
      address: 'S1owRugTok3n11111111111111111111111111111',
      amount: 780_000,
      valueUsd: 2_418,
      heldFor: 14 * DAY
    }),
    history: makeHistory({ from: 92_000, to: 38_000 })
  }),
  whaleDump: scenario({
    label: 'Healthy big memecoin with three wallets dumping',
    snapshot: makeSnapshot({
      address: BISK,
      name: 'Biscuit',
      symbol: 'BISK',
      description: 'Biscuit is a dog-themed memecoin named after a good boy.',
      priceUsd: 0.00001834,
      change: { m5: -0.3, h1: -1.8, h6: -3, h24: -4 },
      volumeUsd: { h1: 1_100_000, h24: 4_800_000 },
      liquidityUsd: 21_000_000,
      marketCapUsd: 1_500_000_000,
      gtScore: 84,
      holders: { count: 950_000, top10Percent: 36 },
      sellPressure: {
        windowMinutes: 60,
        buyCount: 140,
        sellCount: 220,
        buyVolumeUsd: 210_000,
        sellVolumeUsd: 790_000,
        topSellersCount: 3,
        topSellersVolumeUsd: 520_000,
        topSellersShare: 0.66
      },
      holdersChange7d: 0.4
    }),
    holding: makeHolding({ address: BISK, amount: 30_000_000, valueUsd: 550, heldFor: 90 * DAY }),
    history: makeHistory({ from: 21_500_000, to: 21_000_000 })
  }),
  thinToken: scenario({
    label: 'Liquidity leaving a popular memecoin',
    snapshot: makeSnapshot({
      address: DRIP,
      name: 'Drip',
      symbol: 'DRIP',
      priceUsd: 0.91,
      change: { m5: 0.1, h1: -0.6, h6: -2, h24: -3.2 },
      volumeUsd: { h1: 900_000, h24: 18_000_000 },
      liquidityUsd: 2_100_000,
      marketCapUsd: 910_000_000,
      gtScore: 81,
      holders: { count: 210_000, top10Percent: 29 }
    }),
    holding: makeHolding({ address: DRIP, amount: 300, valueUsd: 273, heldFor: 45 * DAY }),
    history: makeHistory({ from: 3_180_000, to: 2_100_000 })
  }),
  stuckBag: scenario({
    label: 'Bag too big for a small pool',
    snapshot: makeSnapshot({
      address: 'StuckBag11111111111111111111111111111111111',
      name: 'Tiny Pond',
      symbol: 'POND',
      description: 'Tiny Pond is a frog-themed memecoin.',
      priceUsd: 0.018,
      liquidityUsd: 120_000,
      marketCapUsd: 1_900_000,
      volumeUsd: { h1: 4_000, h24: 60_000 }
    }),
    holding: makeHolding({
      address: 'StuckBag11111111111111111111111111111111111',
      amount: 1_000_000,
      valueUsd: 18_000,
      heldFor: 20 * DAY
    }),
    history: makeHistory({ from: 118_000, to: 120_000 })
  }),
  happyToken: scenario({
    label: 'Good day, bought three days ago',
    snapshot: makeSnapshot({
      address: 'HappyTok3n1111111111111111111111111111111',
      name: 'Sunny',
      symbol: 'SUNNY',
      change: { m5: 0.2, h1: 1.1, h6: 5, h24: 12 }
    }),
    holding: makeHolding({
      address: 'HappyTok3n1111111111111111111111111111111',
      amount: 10_000,
      valueUsd: 420,
      heldFor: 3 * DAY
    })
  }),
  moonToken: scenario({
    label: 'Up a lot today, held for weeks',
    snapshot: makeSnapshot({
      address: 'MoonTok3n11111111111111111111111111111111111',
      name: 'Moonbeam',
      symbol: 'BEAM',
      change: { m5: 0.4, h1: 2.2, h6: 14, h24: 38 }
    }),
    holding: makeHolding({
      address: 'MoonTok3n11111111111111111111111111111111111',
      amount: 10_000,
      valueUsd: 580,
      heldFor: 40 * DAY
    })
  }),
  sadToken: scenario({
    label: 'Rough day',
    snapshot: makeSnapshot({
      address: 'SadTok3n11111111111111111111111111111111111',
      name: 'Gloomy',
      symbol: 'GLUM',
      change: { m5: -0.2, h1: -1.4, h6: -11, h24: -22 }
    }),
    holding: makeHolding({
      address: 'SadTok3n11111111111111111111111111111111111',
      amount: 10_000,
      valueUsd: 302,
      heldFor: 60 * DAY
    })
  }),
  devastatedToken: scenario({
    label: 'Crashing',
    snapshot: makeSnapshot({
      address: 'CrashTok3n111111111111111111111111111111111',
      name: 'Freefall',
      symbol: 'FALL',
      change: { m5: -1, h1: -2, h6: -30, h24: -55 }
    }),
    holding: makeHolding({
      address: 'CrashTok3n111111111111111111111111111111111',
      amount: 10_000,
      valueUsd: 189,
      heldFor: 10 * DAY
    })
  }),
  sleepyToken: scenario({
    label: 'Almost nobody trading',
    snapshot: makeSnapshot({
      address: 'S1eepyTok3n11111111111111111111111111111111',
      name: 'Snooze',
      symbol: 'SNOOZE',
      change: { m5: 0, h1: 0, h6: 0.2, h24: 0.4 },
      volumeUsd: { h1: 0, h24: 450 },
      txns: {
        h1: { buys: 0, sells: 0, buyers: 0, sellers: 0 },
        h24: { buys: 4, sells: 2, buyers: 4, sellers: 2 }
      },
      liquidityUsd: 122_000,
      usualVolume: usualDay(450, 3_000, 'pool'),
      sellPressure: {
        windowMinutes: 1440,
        buyVolumeUsd: 300,
        sellVolumeUsd: 150,
        topSellersCount: 2,
        topSellersVolumeUsd: 150,
        topSellersShare: 1
      }
    }),
    holding: makeHolding({
      address: 'S1eepyTok3n11111111111111111111111111111111',
      amount: 5_000,
      valueUsd: 210,
      heldFor: 120 * DAY
    })
  }),
  newsToken: scenario({
    label: 'Quiet price, fresh news',
    snapshot: makeSnapshot({
      address: 'NewsTok3n1111111111111111111111111111111111',
      name: 'Herald',
      symbol: 'HRLD',
      news: [
        newsItem('Herald team ships a new app', 2),
        newsItem('Herald joins a Solana grant program', 9),
        newsItem('Herald monthly update', 40)
      ]
    }),
    holding: makeHolding({
      address: 'NewsTok3n1111111111111111111111111111111111',
      amount: 2_000,
      valueUsd: 84,
      heldFor: 8 * DAY
    })
  }),
  nervousToken: scenario({
    label: 'Calm day, but a sharp drop in the last hour',
    snapshot: makeSnapshot({
      address: 'NervousTok3n111111111111111111111111111111',
      name: 'Jitter',
      symbol: 'JTTR',
      change: { m5: -3, h1: -11, h6: -6, h24: 1 }
    }),
    holding: makeHolding({
      address: 'NervousTok3n111111111111111111111111111111',
      amount: 2_000,
      valueUsd: 84,
      heldFor: 35 * DAY
    })
  }),
  stablecoin: scenario({
    label: 'Stablecoin on its $1 target',
    snapshot: makeSnapshot({
      address: STDY,
      name: 'Steady Dollar',
      symbol: 'STDY',
      priceUsd: 0.9998,
      change: { m5: 0, h1: 0.01, h6: 0, h24: -0.02 },
      volumeUsd: { h1: 40_000_000, h24: 900_000_000 },
      liquidityUsd: 250_000_000,
      marketCapUsd: 60_000_000_000,
      gtScore: 95,
      holders: { count: 4_000_000, top10Percent: 48 },
      hasMintAuthority: true,
      hasFreezeAuthority: true,
      isStablecoin: true
    }),
    holding: makeHolding({ address: STDY, amount: 250, valueUsd: 249.95, heldFor: 400 * DAY })
  }),
  depeggedStablecoin: scenario({
    label: 'Stablecoin that slipped off $1',
    snapshot: makeSnapshot({
      address: 'DepegUSD11111111111111111111111111111111111',
      name: 'Shaky Dollar',
      symbol: 'SUSD',
      priceUsd: 0.962,
      change: { m5: -0.2, h1: -1.1, h6: -2.5, h24: -3.7 },
      liquidityUsd: 4_200_000,
      marketCapUsd: 80_000_000,
      hasMintAuthority: true,
      hasFreezeAuthority: true,
      isStablecoin: true
    }),
    holding: makeHolding({
      address: 'DepegUSD11111111111111111111111111111111111',
      amount: 500,
      valueUsd: 481,
      heldFor: 70 * DAY
    }),
    history: steadyPrices(0.962)
  }),
  deadToken: scenario({
    label: 'Dead token: a few dollars left and no trades',
    snapshot: makeSnapshot({
      address: 'DeadTok3n1111111111111111111111111111111111',
      name: 'Gone Fishing',
      symbol: 'GONE',
      priceUsd: 0.00000008,
      change: { m5: 0, h1: 0, h6: 0, h24: 0 },
      volumeUsd: { h1: 0, h24: 0 },
      txns: {
        h1: { buys: 0, sells: 0, buyers: 0, sellers: 0 },
        h24: { buys: 0, sells: 0, buyers: 0, sellers: 0 }
      },
      liquidityUsd: 120,
      marketCapUsd: null,
      gtScore: 9,
      holders: { count: 310, top10Percent: 92 },
      hasMintAuthority: true,
      sellPressure: null,
      holdersChange7d: -2
    }),
    holding: makeHolding({
      address: 'DeadTok3n1111111111111111111111111111111111',
      amount: 5_000_000,
      valueUsd: 0.4,
      heldFor: 300 * DAY
    })
  }),
  noPoolToken: scenario({
    label: 'Dead token: no pool left at all',
    snapshot: {
      ...makeEmptySnapshot({
        address: 'NoPoo1Tok3n111111111111111111111111111111',
        symbol: 'NOPE'
      }),
      sources: { topPoolAddress: { endpoint: ENDPOINTS.tokensMulti, fetchedAt: FETCHED_AT } },
      answered: [ENDPOINTS.tokensMulti],
      listed: true
    },
    holding: makeHolding({
      address: 'NoPoo1Tok3n111111111111111111111111111111',
      amount: 12_000,
      valueUsd: null,
      heldFor: 500 * DAY
    })
  }),
  almostNoData: scenario({
    label: 'Token with almost no data, opened without a wallet',
    snapshot: makeEmptySnapshot({
      address: 'MysteryTok3n11111111111111111111111111111',
      symbol: 'MYST'
    })
  })
}

const SCENARIO_KEYS = Object.keys(SCENARIOS)

// Sample pets with a set look that matches their name, so the demo shows many kinds of pet
// whatever pet/kind.js makes of the made-up descriptions. The rest stay plain brand pets, which
// fly their logo from their tail.
export const SAMPLE_KINDS = {
  healthyLarge: { species: 'bear', items: ['crown', 'glasses'] },
  pumpingMeme: { species: 'dragon', items: [] },
  slowRug: { species: 'robot', items: [] },
  whaleDump: { species: 'monkey', items: [] },
  thinToken: { species: 'panda', items: [] },
  stuckBag: { species: 'frog', items: [] },
  happyToken: { species: 'bird', items: [] },
  sadToken: { species: 'cat', items: ['hat'] },
  devastatedToken: { species: 'fox', items: [] },
  sleepyToken: { species: 'bunny', items: [] },
  nervousToken: { species: 'dog', items: [] },
  deadToken: { species: 'penguin', items: [] },
  noPoolToken: { species: 'pig', items: [] },
  almostNoData: { species: 'alien', items: [] }
}

export const withSampleKind = (key, state) => {
  const kind = SAMPLE_KINDS[key]

  return kind
    ? { ...state, kind }
    : state
}

const samplePetOf = (key) => withSampleKind(key, derivePetState(SCENARIOS[key].input))

export const PETS = Object.fromEntries(SCENARIO_KEYS.map((key) => [key, samplePetOf(key)]))

export const PET_LIST = SCENARIO_KEYS.map((key) => ({
  key,
  label: SCENARIOS[key].label,
  state: PETS[key]
}))

const firstPetWhere = (isMatch) => PET_LIST.find(({ state }) => isMatch(state))?.state ?? null

const byValue = (values, isMatch) => {
  return Object.fromEntries(values.map((value) => [value, firstPetWhere(isMatch(value))]))
}

const isLiving = (pet) => pet.stage !== STAGE.GHOST

// One example pet per stage, mood and condition, for the pet lab. Ghosts only count as a stage.
export const PETS_BY_STAGE = byValue(STAGES, (stage) => (pet) => pet.stage === stage)

export const PETS_BY_MOOD = byValue(MOODS, (mood) => (pet) => isLiving(pet) && pet.mood === mood)

export const PETS_BY_CONDITION = byValue(
  Object.keys(CONDITIONS),
  (condition) => (pet) => pet.conditions.includes(condition)
)

export const PETS_BY_APPETITE = byValue(APPETITES, (level) => (pet) => pet.appetite.level === level)
