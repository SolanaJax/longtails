import { describe, expect, it } from 'vitest'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { MINT_ACCOUNT_SOURCE } from '@/app/lib/holdings/mint'
import { HOUR, formatUsd } from '@/app/lib/format'
import { VERDICTS } from '@/app/lib/pet/contract'
import {
  FIXTURE_NOW,
  PET_LIST,
  makeEmptySnapshot,
  makeHolding,
  makeSnapshot,
  steadyPrices
} from '@/app/lib/pet/fixtures'
import { demoCardsOn } from '@/app/lib/demo'
import { derivePetState } from '@/app/lib/pet/engine'

const now = FIXTURE_NOW

const bag = (valueUsd) => makeHolding({ address: 'x', amount: 1, valueUsd, heldFor: 0 })

const vitalsFor = ({ overrides = {}, holding = bag(100), history = [] } = {}) => {
  const snapshot = makeSnapshot(overrides)

  return derivePetState({ snapshot, holding, history, now }).vitals
}

const vitalOf = (key, options) => vitalsFor(options).find((vital) => vital.key === key)

const ALL_KEYS = [
  'change24h',
  'change1h',
  'liquidity',
  'liquidityChange',
  'sellers',
  'trades',
  'volume',
  'marketCap',
  'gtScore',
  'topHolders',
  'mintAuthority',
  'freezeAuthority',
  'holders',
  'bag'
]

describe('the list', () => {
  it('has every vital in check-up order', () => {
    expect(vitalsFor().map((vital) => vital.key)).toEqual(ALL_KEYS)
  })

  it('leaves out the bag without a holding', () => {
    expect(vitalsFor({ holding: null }).map((vital) => vital.key)).not.toContain('bag')
  })

  it('shows the price against $1 for stablecoins instead of the daily change', () => {
    const keys = vitalsFor({ overrides: { isStablecoin: true } }).map((vital) => vital.key)

    expect(keys[0]).toBe('peg')
    expect(keys).not.toContain('change24h')
  })
})

describe('every vital in every fixture', () => {
  const allVitals = PET_LIST.flatMap(({ key, state }) => {
    return state.vitals.map((vital) => [`${ key }.${ vital.key }`, vital])
  })

  it.each(allVitals)('%s is well formed', (_, vital) => {
    expect(typeof vital.label).toBe('string')
    expect(typeof vital.display).toBe('string')
    expect(VERDICTS).toContain(vital.verdict)
    expect(vital.explanation).toMatch(/^[A-Z0-9].*\.$/)
    expect(vital.explanation.split('. ')).toHaveLength(1)
    expect(vital.explanation).not.toMatch(/undefined|null|NaN|unknown%/)
    expect(vital.display).not.toMatch(/undefined|null|NaN/)
  })

  it.each(allVitals)('%s says unknown only when it has no value', (_, vital) => {
    const unknown = vital.verdict === 'unknown'

    expect(vital.display === 'unknown').toBe(unknown)
    expect(vital.value === null).toBe(unknown)
  })
})

describe('missing data', () => {
  it('makes every vital unknown, with no source', () => {
    const snapshot = makeEmptySnapshot({ address: 'x', symbol: 'X' })
    const holding = makeHolding({ address: 'x', amount: 5, valueUsd: null, heldFor: null })
    const pet = derivePetState({ snapshot, holding, history: [], now })

    for (const vital of pet.vitals) {
      expect(vital).toMatchObject({
        value: null,
        display: 'unknown',
        verdict: 'unknown',
        source: null
      })
    }
  })
})

describe('sources', () => {
  it('carries the endpoint of the field each vital used', () => {
    const known = vitalsFor().filter((vital) => vital.verdict !== 'unknown')
    const endpoints = Object.fromEntries(known.map((vital) => [vital.key, vital.source.endpoint]))

    expect(endpoints.liquidity).toMatch(/tokens\/multi/)
    expect(endpoints.trades).toMatch(/tokens\/multi/)
    expect(endpoints.gtScore).toMatch(/\/info$/)
    expect(endpoints.topHolders).toMatch(/top_holders/)
    expect(endpoints.sellers).toMatch(/trades$/)
    expect(endpoints.holders).toMatch(/holders_chart/)
  })

  it('falls back from a nested field to its parent', () => {
    const parentOnly = { holders: { endpoint: '/info', fetchedAt: 1 } }
    const vital = vitalOf('topHolders', { overrides: { sources: parentOnly } })

    expect(vital.source).toEqual({ endpoint: '/info', fetchedAt: 1 })
  })

  it('is null for a vital with no value, even when a parent field was fetched', () => {
    const vital = vitalOf('change1h', { overrides: { change: { h1: null } } })

    expect(vital.verdict).toBe('unknown')
    expect(vital.source).toBeNull()
  })

  it('says which values Longtails worked out itself', () => {
    const history = [{ t: now - 24 * HOUR, liquidityUsd: 1_000_000 }]
    const vitals = vitalsFor({ history })
    const workedOut = (key) => vitals.find((vital) => vital.key === key).workedOut

    expect(workedOut('liquidityChange')).toBe(
      'Worked out by Longtails from its own saved readings of this call.'
    )

    expect(workedOut('bag')).toBe(
      'Worked out by Longtails from your wallet balance on Solana and this call.'
    )

    expect(workedOut('liquidity')).toBeUndefined()
    expect(vitalOf('liquidityChange').workedOut).toBeUndefined()
  })

  it('is null when the snapshot has no sources', () => {
    expect(vitalOf('liquidity', { overrides: { sources: null } }).source).toBeNull()
  })
})

describe('price vitals', () => {
  it.each([30, 10, 0, -8, -20, -50])('a %s%% day is a number, not good or bad', (h24) => {
    expect(vitalOf('change24h', { overrides: { change: { h24 } } }).verdict).toBe('info')
  })

  it('explains that big coins count moves as bigger', () => {
    const vital = vitalOf('change24h', { overrides: { change: { h24: -8 }, marketCapUsd: 20e9 } })

    expect(vital.verdict).toBe('info')
    expect(vital.explanation).toBe(
      'The price is down 8% over the last 24 hours on Solana, a big move for a coin this large.'
    )
  })

  it('says a big hour in words, without a good or bad mark', () => {
    const big = vitalOf('change1h', { overrides: { change: { h1: 10 } } })

    expect(big.verdict).toBe('info')
    expect(big.explanation).toContain('a big swing')
    expect(vitalOf('change1h', { overrides: { change: { h1: 9.9 } } }).verdict).toBe('info')
  })

  it('never calls a stablecoin\'s hour move nothing unusual', () => {
    const stableHour = (h1) => vitalOf('change1h', {
      overrides: { isStablecoin: true, priceUsd: 0.962, change: { h1 } }
    })

    expect(stableHour(-1.1).explanation).toBe(
      'The price went down 1.1% in the last hour on Solana, a big move for a stablecoin, which ' +
        'is meant to stay at $1.'
    )

    expect(stableHour(0.4).explanation)
      .toBe('The price went up 0.4% in the last hour on Solana, a small move for a stablecoin.')

    expect(stableHour(-1.1).verdict).toBe('info')
  })

  it.each([
    [1, 'good'],
    [0.985, 'watch'],
    [0.95, 'bad']
  ])('a stablecoin at $%s is %s', (priceUsd, verdict) => {
    const options = { overrides: { isStablecoin: true, priceUsd }, history: steadyPrices(priceUsd) }
    const vital = vitalOf('peg', options)

    expect(vital.verdict).toBe(verdict)
  })
})

describe('liquidity vitals', () => {
  it.each([
    [120_000, 'good', '$120K'],
    [82_468, 'watch', '$82.5K'],
    [16_400, 'bad', '$16.4K']
  ])('$%s is %s', (liquidityUsd, verdict, display) => {
    const vital = vitalOf('liquidity', { overrides: { liquidityUsd } })

    expect(vital).toMatchObject({ verdict, display, value: liquidityUsd })
    expect(vital.explanation).toContain('the money in its pools on Solana to trade against')
  })

  it('shows the change since yesterday as a signed percent', () => {
    const history = [{ t: now - 24 * HOUR, liquidityUsd: 100_000 }]
    const vital = vitalOf('liquidityChange', { overrides: { liquidityUsd: 66_000 }, history })

    expect(vital).toMatchObject({ value: -34, display: '-34%', verdict: 'watch' })
    expect(vital.explanation).toBe(
      'Liquidity is down 34% since yesterday, so there is less money to sell into.'
    )
  })

  describe('which pools it added up', () => {
    const pool = (name, reserveUsd) => ({ name, reserveUsd })
    const counted = [
      pool('SOL / USDC', 14_823_695),
      pool('SOL / USDC', 9_710_000),
      pool('STRN / SOL', 4_180_000),
      pool('cbBTC / SOL', 3_940_000),
      pool(null, 1_270_000)
    ]

    const leftOut = [pool('MONERO / SOL', 1_925_497_977), pool('ETCHY / SOL', 126_850_000)]
    const withPools = (liquidityPools) => {
      return vitalOf('liquidity', { overrides: { liquidityUsd: 33_913_695, liquidityPools } })
    }

    it('names the pools it counted and the odd ones it left out', () => {
      expect(withPools({ counted, leftOut }).workedOut).toBe(
        'Added up by Longtails from the 5 pools this call lists that look real: SOL / USDC ' +
        '($14.8M), SOL / USDC ($9.7M), STRN / SOL ($4.2M) and 2 more. Left out 2 odd pools, ' +
        'too big for how little they trade or paired with a coin CoinGecko does not list: ' +
        'MONERO / SOL ($1.9B) and ETCHY / SOL ($126.9M).'
      )
    })

    it('says nothing was left out when every pool looks real', () => {
      const vital = withPools({ counted: counted.slice(0, 1), leftOut: [] })

      expect(vital.workedOut).toBe(
        'Added up by Longtails from the 1 pool this call lists that looks real: SOL / USDC ' +
        '($14.8M).'
      )
    })

    it('says so when no pool looks real', () => {
      const vital = vitalOf('liquidity', {
        overrides: { liquidityUsd: null, liquidityPools: { counted: [], leftOut } }
      })

      expect(vital.verdict).toBe('unknown')
      expect(vital.explanation).toContain('none of its pools looks real, so we do not count any')
      expect(vital.workedOut).toMatch(/^None of the 2 pools this call lists looks real/)
    })

    it('says the token-level total was doubled, and nothing for a number given as it is', () => {
      const source = { endpoint: '/token_price', fetchedAt: now, bothSides: true }
      const sources = { liquidityUsd: source }
      const doubled = vitalOf('liquidity', { overrides: { liquidityUsd: 7_772, sources } })

      expect(doubled.workedOut).toBe(
        'Worked out by Longtails: this call counts only the coin\'s own side of its pools, so it ' +
        'is doubled to count both sides, the way a pool\'s money is counted.'
      )

      expect(vitalOf('liquidity').workedOut).toBeUndefined()
    })
  })
})

describe('sellers', () => {
  // A $1M pool where the top 3 sellers sold $40K across 30 sells, 20% of the day's volume,
  // and the price fell 5% in the hour, unless the case says otherwise
  const sellers = (sellVolumeUsd, buyVolumeUsd, topSellersShare) => vitalOf('sellers', {
    overrides: {
      liquidityUsd: 1_000_000,
      volumeUsd: { h24: 200_000 },
      change: { h1: -5 },
      sellPressure: {
        sellCount: 30,
        topSellersVolumeUsd: 40_000,
        sellVolumeUsd,
        buyVolumeUsd,
        topSellersShare
      }
    }
  })

  it.each([
    [20_000, 10_000, 0.6, 'bad'],
    [20_000, 10_000, 0.3, 'watch'],
    [12_000, 10_000, 0.6, 'good'],
    [0, 0, 0, 'good']
  ])('sells %s, buys %s, top share %s: %s', (sells, buys, share, verdict) => {
    expect(sellers(sells, buys, share).verdict).toBe(verdict)
  })

  it.each([
    [20_000, 10_000, 0.3, 'More selling than buying'],
    [12_000, 10_000, 0.6, 'Nothing unusual'],
    [0, 0, 0, 'No trades']
  ])('sells %s, buys %s, top share %s shows "%s"', (sells, buys, share, display) => {
    expect(sellers(sells, buys, share).display).toBe(display)
  })

  it('explains a dump with the real numbers', () => {
    const vital = sellers(51_200, 4_000, 0.78)

    expect(vital.display).toBe('78% of sales by 3 wallets')
    expect(vital.explanation).toBe(
      'In the last hour, 3 wallets sold $40K, 4% of the money in its pools, ' +
        'and selling is 12.8 times buying.'
    )
  })

  // The tester saw "3 wallets sold $32.1K, 169% of the money in its pools" on MRKT: true when
  // buyers refill the pools within the hour, but it reads as a mistake.
  it('names the pools\' dollars when the sellers sold more than the pools hold', () => {
    const vital = vitalOf('sellers', {
      overrides: {
        liquidityUsd: 19_000,
        volumeUsd: { h24: 60_000 },
        change: { h1: -5 },
        sellPressure: {
          sellCount: 30,
          topSellersVolumeUsd: 32_100,
          sellVolumeUsd: 41_200,
          buyVolumeUsd: 4_000,
          topSellersShare: 0.78
        }
      }
    })

    expect(vital.verdict).toBe('bad')
    expect(vital.explanation).toBe(
      'In the last hour, 3 wallets sold $32.1K, more than the $19K in its pools now, ' +
        'and selling is 10.3 times buying.'
    )
  })

  it('says not known when the trades cover a few seconds, with the real time', () => {
    const vital = vitalOf('sellers', {
      overrides: {
        sellPressure: {
          windowMinutes: 2 / 60,
          sellCount: 200,
          sellVolumeUsd: 90_000,
          buyVolumeUsd: 1_000,
          topSellersVolumeUsd: 80_000,
          topSellersShare: 0.9
        }
      }
    })

    expect(vital.verdict).toBe('unknown')
    expect(vital.explanation).toBe(
      'It trades so fast that the newest trades we can get cover only 2 seconds, ' +
        'too short to tell who is selling.'
    )

    expect(vital.source).not.toBeNull()
  })

  it('reads trades that cover a short but usable time, and says how long', () => {
    const vital = vitalOf('sellers', {
      overrides: { sellPressure: { windowMinutes: 54.5, sellVolumeUsd: 900, buyVolumeUsd: 1_000 } }
    })

    expect(vital.verdict).toBe('good')
    expect(vital.explanation).toBe('In the last 54 minutes, there was more buying than selling.')
  })

  it('calls a few busy sellers in a deep pool ordinary, not a dump', () => {
    const vital = vitalOf('sellers', {
      overrides: {
        liquidityUsd: 1_400_000,
        sellPressure: {
          sellCount: 30,
          sellVolumeUsd: 1_930,
          buyVolumeUsd: 500,
          topSellersVolumeUsd: 1_700,
          topSellersShare: 0.88
        }
      }
    })

    expect(vital.verdict).toBe('watch')
  })

  it('never calls a stablecoin a dump', () => {
    const overrides = {
      isStablecoin: true,
      priceUsd: 1,
      liquidityUsd: 1_000_000,
      sellPressure: { sellCount: 30, sellVolumeUsd: 90_000, buyVolumeUsd: 1_000 }
    }

    expect(vitalOf('sellers', { overrides }).verdict).not.toBe('bad')
  })

  // Saved from the real LIT pool on 6 Dec 2026: the bots of a coin priced elsewhere.
  const LIT = {
    symbol: 'LIT',
    liquidityUsd: 284_661,
    volumeUsd: { h24: 192_017 },
    change: { h1: -0.614 },
    marketCapUsd: null,
    sellPressure: {
      windowMinutes: 60,
      buyCount: 35,
      sellCount: 101,
      buyVolumeUsd: 245,
      sellVolumeUsd: 7_688,
      topSellersCount: 3,
      topSellersVolumeUsd: 7_323,
      topSellersShare: 0.952
    }
  }

  it('calls big sellers in a normal hour that the price held a watch, and says so', () => {
    const vital = vitalOf('sellers', { overrides: LIT })

    expect(vital).toMatchObject({ verdict: 'watch', display: '95% of sales by 3 wallets' })
    expect(vital.explanation).toBe(
      '3 wallets made 95% of the sales in the last hour, $7.3K. ' +
        'That\'s a normal hour for LIT and the price held.'
    )
  })

  it('says which test it failed', () => {
    const fell = vitalOf('sellers', { overrides: { ...LIT, change: { h1: -3 } } })
    const unusual = vitalOf('sellers', { overrides: { ...LIT, volumeUsd: { h24: 50_000 } } })

    expect(fell.explanation).toContain('That\'s a normal hour for LIT.')
    expect(unusual.explanation).toContain('The price held, so its pools took it.')
    expect([fell.verdict, unusual.verdict]).toEqual(['watch', 'watch'])
  })

  it('is bad when the same sales are unusual for it and the price fell', () => {
    const dumped = { ...LIT, volumeUsd: { h24: 50_000 }, change: { h1: -3 } }

    expect(vitalOf('sellers', { overrides: dumped }).verdict).toBe('bad')
  })

  it('copes with no buying at all', () => {
    expect(sellers(5_000, 0, 0.9).explanation).toContain('almost nobody is buying')
  })
})

describe('holders', () => {
  it.each([
    [6, 'good', 'so more wallets are joining'],
    [1.5, 'good', '24,000 wallets hold it, up 1.5% this week.'],
    [-0.04, 'good', '24,000 wallets hold it.'],
    [-3.2, 'info', 'down 3.2% this week, a small drop, under the 5% line we watch for.'],
    [-4.9, 'info', 'down 4.9% this week, a small drop, under the 5% line we watch for.'],
    [-5, 'watch', 'so wallets are leaving']
  ])('a %s%% week is %s', (holdersChange7d, verdict, words) => {
    const vital = vitalOf('holders', { overrides: { holdersChange7d } })

    expect(vital.verdict).toBe(verdict)
    expect(vital.explanation).toContain(words)
  })

  it('works with only a count or only a change', () => {
    const countOnly = vitalOf('holders', { overrides: { holdersChange7d: null } })
    const changeOnly = vitalOf('holders', { overrides: { holders: { count: null } } })

    expect(countOnly.display).toBe('24,000')
    expect(changeOnly.display).toBe('+1.5% this week')
  })
})

describe('authorities', () => {
  it('says an active authority is usual for big coins, and still a risk, not good', () => {
    const overrides = { hasMintAuthority: true, hasFreezeAuthority: true, marketCapUsd: 5e9 }

    expect(vitalOf('mintAuthority', { overrides })).toMatchObject({
      display: 'Yes',
      verdict: 'info',
      explanation: 'Someone can still mint more, which would make each one worth less, as usual ' +
        'for a big coin, so it costs no health.'
    })

    expect(vitalOf('freezeAuthority', { overrides })).toMatchObject({
      display: 'Yes',
      verdict: 'info',
      explanation: 'Whoever runs it can freeze coins in any wallet and stop them being sold: ' +
        'usual for a big coin, so it costs no health.'
    })
  })

  it('says the company behind a stablecoin can freeze and make coins', () => {
    const overrides = {
      isStablecoin: true,
      priceUsd: 1,
      hasMintAuthority: true,
      hasFreezeAuthority: true
    }

    const freeze = vitalOf('freezeAuthority', { overrides })
    const mint = vitalOf('mintAuthority', { overrides })

    expect(freeze).toMatchObject({ display: 'Yes', verdict: 'info' })
    expect(freeze.explanation).toBe('The company behind it can freeze coins in any wallet and ' +
      'stop them being sold: usual for a stablecoin, so it costs no health.')

    expect(mint.verdict).toBe('info')
    expect(mint.explanation).toMatch(/^More can be made, as usual for a stablecoin: .*, so you /)
    expect(mint.explanation).toMatch(/count on the company behind it to back each one\.$/)
  })

  it('keeps No good on a big coin', () => {
    const overrides = { hasMintAuthority: false, hasFreezeAuthority: false, marketCapUsd: 5e9 }

    expect(vitalOf('freezeAuthority', { overrides }).verdict).toBe('good')
  })

  it('warns about an active authority on a small coin', () => {
    const vital = vitalOf('freezeAuthority', { overrides: { hasFreezeAuthority: true } })

    expect(vital).toMatchObject({ display: 'Yes', verdict: 'watch' })
  })
})

describe('bag', () => {
  it('says a pretend bag is pretend in "Show the data", not a wallet balance', () => {
    const pretend = { ...bag(100), pretend: true }

    expect(vitalOf('bag', { holding: pretend }).workedOut).toBe(
      'Worked out by Longtails from the pretend bag and this call.'
    )

    expect(vitalOf('bag').workedOut).toMatch(/your wallet balance/)
  })

  it('says a tiny bag in plain words', () => {
    const vital = vitalOf('bag', { holding: bag(10) })

    expect(vital.display).toBe('<0.1%')
    expect(vital.explanation).toContain('Your bag is less than 0.1% of the money in its pools')
  })
})

describe('ghosts', () => {
  const MARKET_KEYS = [
    'change24h',
    'change1h',
    'liquidity',
    'liquidityChange',
    'sellers',
    'trades',
    'volume',
    'bag'
  ]

  const isMarketRow = (vital) => MARKET_KEYS.includes(vital.key)

  // $300 left, no trades, and a tiny bag that would read as easy to sell on a living token
  const ghost = derivePetState({
    snapshot: makeSnapshot({
      liquidityUsd: 300,
      change: { h1: 0, h24: 0 },
      volumeUsd: { h1: 0, h24: 0 },
      txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } },
      sellPressure: { sellCount: 0, sellVolumeUsd: 0, buyVolumeUsd: 0, topSellersShare: 0 }
    }),
    holding: makeHolding({ address: 'x', amount: 1, valueUsd: 0.2, heldFor: 0 }),
    history: [{ t: now - 24 * HOUR, liquidityUsd: 300 }],
    now
  })

  const vitalOfGhost = (key) => ghost.vitals.find((vital) => vital.key === key)

  it('never says a ghost is easy to sell', () => {
    expect(ghost.stage).toBe('ghost')
    expect(vitalOfGhost('bag')).toMatchObject({
      verdict: 'bad',
      display: 'Can\'t be sold',
      explanation: 'Your bag can\'t be sold: nobody is left to buy it.'
    })

    expect(vitalOfGhost('bag').explanation).not.toBe(vitalOfGhost('liquidity').explanation)
  })

  it('gives no market row a good verdict', () => {
    const market = ghost.vitals.filter(isMarketRow)

    expect(market.length).toBeGreaterThan(5)
    market.forEach((vital) => expect(vital.verdict).not.toBe('good'))
  })

  // The tester's ghost MRKT still said "a few sellers can move its price" and "a few wallets
  // could move the price": nobody is left to buy.
  it('never talks of sellers or a few wallets moving its price', () => {
    const texts = ['marketCap', 'topHolders'].map((key) => vitalOfGhost(key).explanation)

    expect(texts).toEqual([
      'Nobody is left to buy it, so its size on paper means little.',
      'Nobody trades it any more, so who holds it matters little.'
    ])

    expect(ghost.vitals.filter((vital) => /move (its|the) price/.test(vital.explanation)))
      .toEqual([])
  })

  it('never calls an unchanged pool bad, only not worth reading', () => {
    expect(vitalOfGhost('liquidityChange')).toMatchObject({
      value: 0,
      verdict: 'info',
      explanation: 'Its pools are almost empty, so this change means little.'
    })
  })

  // The tester's ghosts: "Top 10 wallets hold 100%, Bad: ... matters little", and "-88%, so it is
  // getting much harder to sell" on a coin marked "Can't be sold".
  describe('a ghost that fell hard, with its top 10 holding it all', () => {
    const fell = derivePetState({
      snapshot: makeSnapshot({
        liquidityUsd: 300,
        change: { h1: 0, h24: -40 },
        volumeUsd: { h1: 0, h24: 0 },
        txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } },
        holders: { count: 40, top10Percent: 100 },
        gtScore: 80
      }),
      holding: makeHolding({ address: 'x', amount: 1, valueUsd: 0.2, heldFor: 0 }),
      history: [{ t: now - 24 * HOUR, liquidityUsd: 2_500 }],
      now
    })

    const meansLittle = (vital) => /means little|matters little/.test(vital.explanation)
    const isSaid = (vital) => vital.verdict !== 'unknown'

    it('never gives a verdict to a row that says it means little', () => {
      const rows = fell.vitals.filter(meansLittle).filter(isSaid)

      expect(fell.stage).toBe('ghost')
      expect(rows.map((vital) => vital.key)).toEqual(expect.arrayContaining([
        'liquidityChange',
        'topHolders',
        'gtScore'
      ]))

      rows.forEach((vital) => expect(vital.verdict).toBe('info'))
    })

    it('never says it is getting harder to sell', () => {
      const change = fell.vitals.find((vital) => vital.key === 'liquidityChange')

      expect(change.value).toBeLessThan(-80)
      expect(fell.vitals.filter((vital) => /harder to sell/.test(vital.explanation))).toEqual([])
    })
  })

  // The sample ghost still showed "Can more be minted? Yes, Watch" and "Holders -6% this week,
  // Watch". Every row of a ghost, from the worst live numbers and from the sample's ghosts, says
  // nothing but bad for its pools and bag, and nothing at all elsewhere.
  it('gives no row but liquidity and the bag a watch or bad verdict', () => {
    const worst = derivePetState({
      snapshot: makeSnapshot({
        liquidityUsd: 300,
        change: { h1: -30, h24: -60 },
        volumeUsd: { h1: 0, h24: 0 },
        txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } },
        holders: { count: 40, top10Percent: 100 },
        holdersChange7d: -6,
        hasMintAuthority: true,
        hasFreezeAuthority: true,
        gtScore: 10,
        marketCapUsd: 900
      }),
      holding: makeHolding({ address: 'x', amount: 1, valueUsd: 0.2, heldFor: 0 }),
      history: [{ t: now - 24 * HOUR, liquidityUsd: 2_500 }],
      now
    })

    const sampleGhosts = [1, 4, 7, 10, 14]
      .flatMap((day) => Object.values(demoCardsOn(day)))
      .map((card) => card.state)
      .filter((state) => state.stage === 'ghost')

    const ghosts = [ghost, worst, ...sampleGhosts]
    const rows = ghosts.flatMap((state) => state.vitals)
    const isPoolOrBag = (vital) => ['liquidity', 'bag'].includes(vital.key)
    const isSaid = (vital) => ['watch', 'bad', 'good'].includes(vital.verdict)
    const isLoud = (vital) => isSaid(vital) && !isPoolOrBag(vital)
    const loud = rows.filter(isLoud)
    const keys = new Set(worst.vitals.map((vital) => vital.key))

    expect(worst.stage).toBe('ghost')
    expect(sampleGhosts.length).toBeGreaterThan(0)
    expect([...keys]).toEqual(expect.arrayContaining([
      'mintAuthority',
      'freezeAuthority',
      'holders'
    ]))

    expect(loud.map((vital) => `${ vital.key }: ${ vital.verdict }`)).toEqual([])
    rows.filter(isPoolOrBag).forEach((vital) => expect(['bad', 'unknown']).toContain(vital.verdict))
  })

  it('keeps a row with no value unknown', () => {
    const noPool = PET_LIST.find(({ key }) => key === 'noPoolToken').state
    const bag = noPool.vitals.find((vital) => vital.key === 'bag')

    expect(bag.verdict).toBe('unknown')
    expect(bag.explanation).toContain('can\'t be sold')
  })
})

describe('GT Score', () => {
  it('rounds down, so the number and the verdict agree', () => {
    const vital = vitalOf('gtScore', { overrides: { gtScore: 59.56 } })

    expect(vital.display).toBe('59 out of 100')
    expect(vital.verdict).toBe('watch')
    expect(vital.explanation).toContain('59 out of 100 is below average')
    expect(vital.explanation).toContain('60 and up is good, under 30 is bad.')
  })
})

describe('top 10 wallets', () => {
  it.each([
    [47, 'good', 'The top 10 wallets hold 47% of it, under the 50% line where a few wallets ' +
      'could move the price.'],
    [62, 'watch', 'The top 10 wallets hold 62% of it, so a few wallets could move the price.'],
    [85, 'bad', 'The top 10 wallets hold 85% of it, so a few wallets control most of it.']
  ])('%s%% is %s, said as it is', (top10Percent, verdict, explanation) => {
    const overrides = { holders: { top10Percent }, marketCapUsd: 50e6 }

    expect(vitalOf('topHolders', { overrides })).toMatchObject({ verdict, explanation })
  })
})

describe('top 10 wallets on a stablecoin', () => {
  it('shows the share without judging it or costing health', () => {
    const overrides = { isStablecoin: true, priceUsd: 1, holders: { top10Percent: 62 } }
    const pet = derivePetState({ snapshot: makeSnapshot(overrides), now })
    const vital = pet.vitals.find((row) => row.key === 'topHolders')

    expect(vital).toMatchObject({ value: 62, display: '62%', verdict: 'good' })
    expect(vital.explanation).toBe(
      'The top 10 wallets hold 62% of it, mostly exchanges and apps, as usual for a stablecoin.'
    )

    const notStable = makeSnapshot({ ...overrides, isStablecoin: false })
    const sameNotStable = derivePetState({ snapshot: notStable, now })
    const keysOf = (state) => state.healthParts.map((part) => part.key)

    expect(keysOf(pet)).not.toContain('topHolders')
    expect(keysOf(sameNotStable)).toContain('topHolders')
  })
})

describe('a bag worth more than all the money in its pools', () => {
  it('gives the real ratio and says it cannot be sold for the listed price', () => {
    const holding = { ...bag(86_866), amount: 500_000_000, listedValueUsd: 803_300 }
    const options = { overrides: { liquidityUsd: 86_866, priceUsd: 0.0016066 }, holding }
    const pet = derivePetState({ snapshot: makeSnapshot(options.overrides), holding, now })
    const vital = pet.vitals.find((row) => row.key === 'bag')

    expect(vital.verdict).toBe('bad')
    expect(vital.explanation).toBe(
      'Your bag is about 9.2 times all the money in its pools, ' +
        'so it could not be sold for anything near the listed price.'
    )

    expect(pet.conditions).toContain('stuck')
    expect(pet.holding).toMatchObject({ valueUsd: 86_866, listedValueUsd: 803_300 })
  })
})

describe('price rows for a token under a day old', () => {
  it('say since launch, with how long ago it launched', () => {
    const overrides = {
      launchedAt: now - 40 * 60_000,
      change: { m5: 0, h1: -2.247, h6: -2.247, h24: -2.247 }
    }

    const day = vitalOf('change24h', { overrides })
    const hour = vitalOf('change1h', { overrides })

    expect(day.label).toBe('Price since launch')
    expect(day.explanation).toBe('Launched 40 minutes ago, and the price is down 2.2% since then.')
    expect(hour.explanation).toBe(day.explanation)
  })
})

const fromCoin = (fields) => {
  const source = { endpoint: ENDPOINTS.coinMarkets, fetchedAt: now }

  return Object.fromEntries(fields.map((field) => [field, source]))
}

describe('where the numbers come from', () => {
  const sources = { ...makeSnapshot().sources, ...fromCoin(['change', 'change.h24', 'volumeUsd']) }

  it('says across all markets for a coin\'s own numbers, and on Solana for its pools', () => {
    const coin = vitalsFor({ overrides: { sources, change: { h24: 3.4 } } })
    const pools = vitalsFor({ overrides: { change: { h24: 3.4 } } })
    const explanationOf = (vitals, key) => vitals.find((vital) => vital.key === key).explanation

    expect(explanationOf(coin, 'change24h'))
      .toBe('The price is up 3.4% over the last 24 hours across all markets.')

    expect(explanationOf(coin, 'volume'))
      .toBe('Buys and sells added up to $420K in the last 24 hours across all markets.')

    expect(explanationOf(pools, 'volume'))
      .toBe('Buys and sells added up to $420K in the last 24 hours on Solana.')
  })

  it('names the coin a wrapped token stands for', () => {
    const asset = { coinId: 'bitcoin', symbol: 'BTC' }
    const overrides = { sources, asset, coinId: 'coinbase-wrapped-btc', change: { h24: 3.4 } }

    expect(vitalOf('change24h', { overrides }).explanation).toBe(
      'The price of BTC, which it tracks, is up 3.4% over the last 24 hours across all markets.'
    )

    expect(vitalOf('volume', { overrides }).explanation)
      .toBe('Buys and sells of BTC added up to $420K in the last 24 hours across all markets.')
  })

  it('says when Longtails read the authorities from Solana itself', () => {
    const source = { endpoint: MINT_ACCOUNT_SOURCE, fetchedAt: now }
    const overrides = {
      hasMintAuthority: true,
      sources: { ...makeSnapshot().sources, hasMintAuthority: source }
    }

    const vital = vitalOf('mintAuthority', { overrides })

    expect(vital.source).toEqual(source)
    expect(vital.workedOut).toMatch(/read it from the token on Solana/)
  })
})

describe('market cap', () => {
  it.each([
    [2e9, 'good', 'a big coin, so its price moves less than a small coin\'s.'],
    [42e6, 'watch', 'a mid-size coin, so its price can swing harder than a coin worth over $1B.'],
    [3e6, 'bad', 'a small coin, so a few sellers can move its price a lot.'],
    [400e3, 'bad', 'a tiny coin, so a few sellers can crash it.']
  ])('$%s is %s', (marketCapUsd, verdict, size) => {
    const explanation = `It is worth ${ formatUsd(marketCapUsd) } in all, ${ size }`

    const vital = vitalOf('marketCap', { overrides: { marketCapUsd } })

    expect(vital).toMatchObject({ label: 'Market cap', verdict, explanation })
  })

  it('is not judged for a backed token', () => {
    const staked = vitalOf('marketCap', { overrides: { coinId: 'jito-staked-sol' } })
    const wrapped = vitalOf('marketCap', {
      overrides: { coinId: 'coinbase-wrapped-btc', asset: { coinId: 'bitcoin', symbol: 'BTC' } }
    })

    expect(staked.verdict).toBe('info')
    expect(wrapped.verdict).toBe('info')
    expect(staked.explanation).toBe(
      'It is a staking token, meant to track the value of staked SOL, so its own market cap ' +
        'says little about its risk.'
    )

    expect(wrapped.explanation)
      .toBe('It is a wrapped copy of BTC, so its own market cap says little about its risk.')
  })

  // We never check what stands behind a staking token or a tokenized stock, so the words say
  // what it aims for.
  it('says what a staking token or a tokenized asset tracks, never what backs it', () => {
    const tokenized = vitalOf('marketCap', { overrides: { coinId: 'tesla-xstock' } })

    expect(tokenized.explanation).toBe(
      'It is a tokenized asset, meant to track the price of a real-world asset, so its own ' +
        'market cap says little about its risk.'
    )

    expect(tokenized.explanation).not.toContain('backed')
  })

  it('says what a stablecoin aims for, not what backs it', () => {
    const stable = vitalOf('marketCap', { overrides: { isStablecoin: true, priceUsd: 0.962 } })

    expect(stable.explanation).toBe(
      'It is a stablecoin, meant to stay at $1, so its own market cap says little about its risk.'
    )
  })
})

describe('a tokenized asset Coingecko knows', () => {
  const tesla = { issuer: 'xStocks', name: 'Tesla', symbol: 'TSLA', type: 'stock' }
  const source = { endpoint: ENDPOINTS.rwaAsset, fetchedAt: now }

  const stock = (rwa = tesla) => ({
    overrides: {
      symbol: 'TSLAx',
      coinId: 'tesla-xstock',
      rwa,
      hasMintAuthority: true,
      hasFreezeAuthority: true,
      sources: { rwa: source }
    }
  })

  it('says first what it tracks and who issues it, with the call it came from', () => {
    const [first] = vitalsFor(stock())

    expect(first).toEqual({
      key: 'tracks',
      label: 'What it tracks',
      value: 'Tesla (TSLA)',
      display: 'Tesla (TSLA)',
      verdict: 'info',
      explanation: 'TSLAx is a tokenized stock from xStocks, meant to follow the price of Tesla ' +
        '(TSLA). Holding it is not holding the real asset: you count on xStocks to back each one.',
      source
    })
  })

  it('has no such row for any other token', () => {
    expect(vitalOf('tracks')).toBeUndefined()
    expect(vitalOf('tracks', { overrides: { coinId: 'tesla-xstock' } })).toBeUndefined()
  })

  it.each([
    ['etf', 'a tokenized fund'],
    ['commodity', 'a tokenized commodity'],
    [null, 'a tokenized asset']
  ])('calls type %s %s', (type, words) => {
    const vital = vitalOf('tracks', stock({ ...tesla, type }))

    expect(vital.explanation).toContain(`TSLAx is ${ words } from xStocks`)
  })

  it('says only what it knows about a token with an issuer and no asset yet', () => {
    const ondo = { issuer: 'Ondo Finance', name: null, symbol: null, type: null }
    const vital = vitalOf('tracks', stock(ondo))

    expect(vital.value).toBeNull()
    expect(vital.display).toBe('A real-world asset')
    expect(vital.explanation).toBe('TSLAx is a tokenized asset from Ondo Finance, meant to follow ' +
      'the price of a real-world asset. Holding it is not holding the real asset: you count on ' +
      'Ondo Finance to back each one.')
  })

  it('names the asset and the issuer in the other rows too', () => {
    expect(vitalOf('marketCap', stock()).explanation).toBe('It is a tokenized stock, meant to ' +
      'track the price of Tesla (TSLA), so its own market cap says little about its risk.')

    expect(vitalOf('mintAuthority', stock()).explanation).toBe('More can be made, as usual for a ' +
      'tokenized stock: new ones are made when someone buys the real asset through it, so you ' +
      'count on xStocks to back each one.')

    expect(vitalOf('freezeAuthority', stock()).explanation).toBe('xStocks can freeze coins in ' +
      'any wallet and stop them being sold: usual for a tokenized stock, so it costs no health.')
  })

  it('costs a stock from any issuer no health for its size, its holders or its keys', () => {
    const small = {
      ...stock({ issuer: 'Backpack Securities', name: 'Nvidia', symbol: 'NVDA', type: 'stock' })
    }

    small.overrides = {
      ...small.overrides,
      coinId: 'nvidia-backpack-securities',
      marketCapUsd: 2_800_000,
      holders: { top10Percent: 56 }
    }

    const costly = ['marketCap', 'topHolders', 'mintAuthority', 'freezeAuthority']
    const verdicts = costly.map((key) => vitalOf(key, small).verdict)

    expect(verdicts).toEqual(['info', 'good', 'info', 'info'])
  })
})

describe('backed tokens', () => {
  it.each([
    ['socean-staked-sol', 'a staking token: new ones are made when people stake'],
    ['coinbase-wrapped-btc', 'a wrapped token: new ones are made when someone locks up the real coin'],
    ['tesla-xstock', 'a tokenized asset: new ones are made when someone buys the real asset through it']
  ])('%s can mint, which is normal for %s', (coinId, normal) => {
    const overrides = { coinId, hasMintAuthority: true, holders: { top10Percent: 67 } }
    const mint = vitalOf('mintAuthority', { overrides })
    const top = vitalOf('topHolders', { overrides })

    expect(mint.explanation).toBe(`More can be made, as usual for ${ normal }, so you count on ` +
      'whoever runs it to back each one.')

    expect(mint.verdict).toBe('info')
    expect(top.verdict).toBe('good')
    expect(top.explanation).toMatch(/^The top 10 wallets hold 67% of it, mostly pools, apps/)
  })

  it('leaves a memecoin creator who can still mint with the full cost', () => {
    const vital = vitalOf('mintAuthority', { overrides: { hasMintAuthority: true } })

    expect(vital.verdict).toBe('watch')
    expect(vital.explanation)
      .toBe('Someone can still mint more, which would make each one worth less.')
  })
})
