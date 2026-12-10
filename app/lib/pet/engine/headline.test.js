import { describe, expect, it } from 'vitest'
import { HOUR } from '@/app/lib/format'
import {
  FIXTURE_NOW,
  makeEmptySnapshot,
  makeHolding,
  makeSnapshot,
  steadyPrices
} from '@/app/lib/pet/fixtures'
import { derivePetState, headlineKindFor } from '@/app/lib/pet/engine'

const now = FIXTURE_NOW

const inputFor = ({ overrides = {}, holding = null, history = [] } = {}) => ({
  snapshot: makeSnapshot(overrides),
  holding,
  history,
  now
})

const headlineFor = (options) => derivePetState(inputFor(options)).headline
const kindFor = (options) => headlineKindFor(inputFor(options))

const yesterday = (liquidityUsd, hoursAgo = 24) => [{ t: now - hoursAgo * HOUR, liquidityUsd }]
const bag = (valueUsd) => makeHolding({ address: 'x', amount: 1, valueUsd, heldFor: 0 })
const freshNews = (count) => Array.from({ length: count }, (_, index) => ({
  title: `Story ${ index }`,
  url: 'x',
  source: null,
  publishedAt: now - HOUR
}))

const packing = {
  windowMinutes: 60,
  sellCount: 40,
  buyVolumeUsd: 1_000,
  sellVolumeUsd: 50_000,
  topSellersCount: 3,
  topSellersVolumeUsd: 41_234,
  topSellersShare: 0.82
}

// A dump the price felt (down 4% in the hour) and that is big for the token's day.
const dumping = (sellPressure) => ({
  sellPressure,
  change: { h1: -4 },
  volumeUsd: { h24: 300_000 }
})

const calmPressure = { sellVolumeUsd: 1_000, buyVolumeUsd: 1_000, topSellersShare: 0.2 }

// Every headline trigger at once, with health still at 50 (a big coin: its size costs nothing).
// Each step below removes the winner.
const everything = {
  overrides: {
    marketCapUsd: 2e9,
    sellPressure: packing,
    liquidityUsd: 160_000,
    change: { h1: -12, h24: -25 },
    news: freshNews(2),
    volumeUsd: { h24: 500 }
  },
  history: yesterday(200_000),
  holding: bag(18_000)
}

const without = (options, overrides = {}, extra = {}) => ({
  ...options,
  ...extra,
  overrides: { ...options.overrides, ...overrides }
})

const noPacking = without(everything, { sellPressure: calmPressure })
const noThin = without(noPacking, {}, { history: [] })
const noStuck = without(noThin, {}, { holding: null })
const ecstatic = without(noStuck, { change: { h1: 12, h24: 30 } })
const nudgedHappy = without(noStuck, { change: { h1: 12, h24: 2 } })
const noNews = without(nudgedHappy, { news: [] })
const noSwing = without(noNews, { change: { h1: 0, h24: 2 } })
const awake = without(noSwing, { volumeUsd: { h24: 500_000 } })

describe('priority order', () => {
  it('starts from a pet with health 50', () => {
    expect(derivePetState(inputFor(everything)).health).toBe(50)
  })

  it.each([
    ['everything at once', everything, 'packing'],
    ['without packing', noPacking, 'thin'],
    ['without thin', noThin, 'stuck'],
    ['without stuck', noStuck, 'down'],
    ['a big up day instead', ecstatic, 'ecstatic'],
    ['a mild day, still swinging, with news', nudgedHappy, 'news'],
    ['without news', noNews, 'nervous'],
    ['without the swing', noSwing, 'asleep'],
    ['awake', awake, 'calm']
  ])('%s: %s wins', (_, options, kind) => {
    expect(kindFor(options)).toBe(kind)
  })

  it('puts poor health before packing', () => {
    const weak = without(everything, { liquidityUsd: 9_000 }, { history: yesterday(20_000) })

    expect(derivePetState(inputFor(weak)).health).toBeLessThan(40)
    expect(kindFor(weak)).toBe('poorHealth')
  })

  it('puts the ghost before everything', () => {
    const dead = without(everything, {
      liquidityUsd: 100,
      txns: { h24: { buys: 0, sells: 0, buyers: 0, sellers: 0 } }
    })

    expect(kindFor(dead)).toBe('ghost')
  })

  it('uses health 40 as the poor health line', () => {
    const health40 = { overrides: { liquidityUsd: 9_000, hasMintAuthority: true, gtScore: 60 } }
    const health30 = { overrides: { liquidityUsd: 9_000, hasMintAuthority: true, gtScore: 40 } }

    expect(derivePetState(inputFor(health40)).health).toBe(40)
    expect(kindFor(health40)).toBe('calm')
    expect(derivePetState(inputFor(health30)).health).toBe(30)
    expect(kindFor(health30)).toBe('poorHealth')
  })
})

describe('ghost', () => {
  it('names what is left', () => {
    const options = {
      overrides: {
        liquidityUsd: 120,
        txns: { h24: { buys: 0, sells: 0, buyers: 0, sellers: 0 } }
      }
    }

    expect(headlineFor(options)).toBe(
      'This one is gone. Only $120 left in its pool and nobody traded today.'
    )
  })

  it('says no liquidity when the pool is gone', () => {
    const snapshot = {
      ...makeEmptySnapshot({ address: 'x', symbol: 'X' }),
      sources: { topPoolAddress: { endpoint: '/x', fetchedAt: 0 } },
      listed: true
    }

    const pet = derivePetState({ snapshot, holding: null, history: [], now })

    expect(pet.headline).toBe('This one is gone. No liquidity left.')
  })
})

// Quick data only: the token info call has not answered, so its four checks are unknown.
const BEFORE_TOKEN_INFO = {
  gtScore: null,
  holders: { top10Percent: null },
  hasMintAuthority: null,
  hasFreezeAuthority: null
}

describe('poor health', () => {
  it('waits for the token info before it gives a health number', () => {
    const options = {
      overrides: { ...BEFORE_TOKEN_INFO, liquidityUsd: 9_000, symbol: 'TST' },
      history: yesterday(100_000)
    }

    expect(kindFor(options)).toBe('thin')
    expect(headlineFor(options)).toBe('TST\'s pools are draining. Liquidity is down 91% since yesterday.')
  })

  it('gives the number once one token info check is in', () => {
    const options = {
      overrides: { ...BEFORE_TOKEN_INFO, gtScore: 70, liquidityUsd: 9_000, symbol: 'TST' },
      history: yesterday(100_000)
    }

    expect(kindFor(options)).toBe('poorHealth')
  })

  it('names the check that cost the most points', () => {
    const options = { overrides: { liquidityUsd: 9_000, gtScore: 20, hasMintAuthority: true } }

    expect(headlineFor(options)).toBe(
      'SAMPLE looks unwell. Health 15 out of 100. Only $9K in its pools to trade against.'
    )
  })

  it('picks the earlier check on a tie', () => {
    const options = {
      overrides: { liquidityUsd: 9_000 },
      history: yesterday(100_000)
    }

    expect(headlineFor(options)).toContain('Only $9K in its pools to trade against.')
  })

  it('can name a liquidity drop', () => {
    const options = {
      overrides: { liquidityUsd: 120_000, gtScore: 20, holders: { top10Percent: 60 } },
      history: yesterday(400_000)
    }

    expect(headlineFor(options)).toBe(
      'SAMPLE looks unwell. Health 15 out of 100. Liquidity is down 70% since yesterday.'
    )
  })
})

describe('packing', () => {
  it('says how many wallets sold how much', () => {
    expect(headlineFor({ overrides: dumping(packing) })).toBe(
      'Big sellers on SAMPLE. 3 wallets sold $41.2K in the last hour.'
    )
  })

  it('copes with one wallet, a missing count and a shorter window', () => {
    const one = { ...packing, topSellersCount: 1 }
    const noCount = { ...packing, topSellersCount: null, windowMinutes: 30 }

    expect(headlineFor({ overrides: dumping(one) })).toContain('1 wallet sold $41.2K')
    expect(headlineFor({ overrides: dumping(noCount) })).toBe(
      'Big sellers on SAMPLE. A few wallets sold $41.2K in the last 30 minutes.'
    )
  })

  it('stays off when it was a normal hour for the token and the price held', () => {
    const normalHour = { ...dumping(packing), volumeUsd: { h24: 5_000_000 } }
    const priceHeld = { ...dumping(packing), change: { h1: -0.5 } }

    expect(headlineFor({ overrides: normalHour })).not.toContain('Big sellers')
    expect(headlineFor({ overrides: priceHeld })).not.toContain('Big sellers')
  })

  it('never puts a stablecoin on the packing headline, whatever the trades say', () => {
    const stable = without(everything, { isStablecoin: true, priceUsd: 1 })

    expect(headlineFor(everything)).toContain('Big sellers on')
    expect(headlineFor(stable)).not.toContain('packing')
  })
})

describe('thin', () => {
  it('compares with yesterday', () => {
    const options = { overrides: { liquidityUsd: 66_000 }, history: yesterday(100_000) }

    expect(headlineFor(options)).toBe(
      'SAMPLE\'s pools are draining. Liquidity is down 34% since yesterday.'
    )
  })

  it('says the real time span when the reading is younger', () => {
    const options = { overrides: { liquidityUsd: 66_000 }, history: yesterday(100_000, 5) }

    expect(headlineFor(options)).toBe(
      'SAMPLE\'s pools are draining. Liquidity is down 34% in the last 5 hours.'
    )
  })
})

describe('stuck', () => {
  it('gives the bag as a share of the pool', () => {
    const options = { overrides: { liquidityUsd: 100_000 }, holding: bag(14_000) }

    expect(headlineFor(options)).toBe(
      'Your SAMPLE bag is worth 14% of all the money in its pools. Hard to sell without moving the price.'
    )
  })
})

describe('mood headlines', () => {
  const day = (h24, h1 = 0, extra = {}) => headlineFor({
    overrides: { change: { h1, h24 }, ...extra }
  })

  it.each([
    [64, 0, 'SAMPLE is pumping, up 64%.'],
    [12, 0, 'SAMPLE is having a good day, up 12%.'],
    [1.23, 0, 'SAMPLE is calm today, up 1.2%.'],
    [-3.4, 0, 'SAMPLE is calm today, down 3.4%.'],
    [0, 0, 'SAMPLE is calm today, the price is flat.'],
    [-11, 0, 'SAMPLE is slipping, down 11%.'],
    [-28, 0, 'SAMPLE is having a rough day, down 28%.'],
    [-55, 0, 'SAMPLE is crashing, down 55%.']
  ])('a %s%% day', (h24, h1, headline) => {
    expect(day(h24, h1)).toBe(headline)
  })

  it('leaves a big last hour on a mild day to the nervous headline', () => {
    expect(day(20, 12)).toBe('SAMPLE is swinging hard, up 12% in the last hour.')
  })

  it('keeps a rough day a rough day after a big hour, the face follows the 24 hours', () => {
    expect(day(-25, 12)).toBe('SAMPLE is having a rough day, down 25%.')
  })

  it('uses the real change, not the scaled one, for big coins', () => {
    expect(day(16, 0, { marketCapUsd: 2e9 })).toBe('SAMPLE is pumping, up 16%.')
  })

  it('says when there is no price data', () => {
    expect(day(null)).toBe('Not enough price data on SAMPLE yet.')
  })
})

describe('stablecoins', () => {
  const stable = (priceUsd) => headlineFor({
    overrides: { isStablecoin: true, priceUsd },
    history: steadyPrices(priceUsd)
  })


  it.each([
    [0.9998, 'SAMPLE is holding steady at $0.9998.'],
    [0.985, 'SAMPLE is a little off $1, at $0.985.'],
    [0.962, 'SAMPLE should be worth $1 but is at $0.962, 3.8% away.'],
    [1.05, 'SAMPLE should be worth $1 but is at $1.05, 5% away.'],
    [null, 'There is no price for SAMPLE right now.']
  ])('at $%s', (price, headline) => {
    expect(stable(price)).toBe(headline)
  })
})

describe('news, nervous and asleep', () => {
  it('counts fresh stories', () => {
    expect(headlineFor({ overrides: { news: freshNews(1) } })).toBe(
      'SAMPLE is in the news. 1 new story in the last 24 hours.'
    )

    expect(headlineFor({ overrides: { news: freshNews(3) } })).toBe(
      'SAMPLE is in the news. 3 new stories in the last 24 hours.'
    )
  })

  it('gives the hour move when nervous', () => {
    expect(headlineFor({ overrides: { change: { h1: -11, h24: 1 } } })).toBe(
      'SAMPLE is swinging hard, down 11% in the last hour.'
    )
  })

  const sleepy = (buys, volume) => headlineFor({
    overrides: {
      txns: { h24: buys === null ? null : { buys, sells: 0, buyers: 0, sellers: 0 } },
      volumeUsd: { h24: volume }
    }
  })

  it.each([
    [6, null, 'SAMPLE is asleep. Only 6 trades in its main pool in the last 24 hours.'],
    [1, null, 'SAMPLE is asleep. Only 1 trade in its main pool in the last 24 hours.'],
    [0, null, 'SAMPLE is asleep. No trades in its main pool in the last 24 hours.'],
    [6, 50_000, 'SAMPLE is calm today, up 2.1%.'],
    [500, 620, 'SAMPLE is asleep. Only $620 traded in the last 24 hours.'],
    [null, 0, 'SAMPLE is asleep. Nothing traded in the last 24 hours.']
  ])('%s trades and $%s volume', (buys, volume, headline) => {
    expect(sleepy(buys, volume)).toBe(headline)
  })
})

describe('names', () => {
  it('falls back to a short address without a symbol', () => {
    const snapshot = makeSnapshot({
      address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      symbol: null,
      name: null,
      change: { h1: 0, h24: 12 }
    })

    const pet = derivePetState({ snapshot, holding: null, history: [], now })

    expect(pet.symbol).toBe('DezX…B263')
    expect(pet.name).toBe('DezX…B263')
    expect(pet.headline).toBe('DezX…B263 is having a good day, up 12%.')
  })
})

describe('a token under a day old', () => {
  // SWAN, saved 40 minutes after its pool opened: every change reads the same number
  const swan = {
    overrides: {
      symbol: 'SWAN',
      launchedAt: now - 40 * 60_000,
      change: { m5: 0, h1: -2.247, h6: -2.247, h24: -2.247 }
    }
  }

  it('says the change is since launch and never says today', () => {
    const headline = headlineFor(swan)

    expect(headline).toBe('SWAN launched 40 minutes ago and is down 2.2% since then.')
    expect(headline).not.toMatch(/today/)
  })

  it('counts a move once when the pool is under an hour old', () => {
    const fallingFast = {
      overrides: { ...swan.overrides, change: { m5: 0, h1: -30, h6: -30, h24: -30 } }
    }

    expect(derivePetState(inputFor(fallingFast)).mood).toBe('sad')
  })

  it('goes back to the daily words after a day', () => {
    const old = { overrides: { ...swan.overrides, launchedAt: now - 25 * HOUR } }

    expect(headlineFor(old)).toMatch(/today/)
  })

  // Wrapped SOL's top pool was a day old: one young pool is not a launch.
  it('never reads a young pool as a launch', () => {
    const youngPool = {
      overrides: { ...swan.overrides, launchedAt: null, poolCreatedAt: now - HOUR }
    }

    expect(headlineFor(youngPool)).not.toMatch(/launched/i)
  })
})
