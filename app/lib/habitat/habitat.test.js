import { describe, expect, it } from 'vitest'
import {
  DETAIL,
  NOT_SOLD_HERE,
  byValue,
  cardOf,
  isGhostCard,
  mergeCards
} from '@/app/lib/habitat/cards'
import { keepCardPalette, keepPalettes } from '@/app/lib/habitat/keep'
import { withEarlierData } from '@/app/lib/habitat/merge'
import {
  heldOnly,
  isBurnCandidate,
  pickForDetail,
  scanOrder,
  wavesOf
} from '@/app/lib/habitat/passes'
import { ANALYST_FEATURES, habitatOf, tokenViewOf, unavailableOn } from '@/app/lib/habitat/summary'
import { shortAddress } from '@/app/lib/pet/engine/words'
import { FIXTURE_NOW, SCENARIOS, makeEmptySnapshot, makeSnapshot } from '@/app/lib/pet/fixtures'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

const holdingOf = (address, valueUsd, amount = 10) => ({ address, amount, valueUsd })

const cardFor = (key) => {
  const { snapshot, holding, history } = SCENARIOS[key].input

  return cardOf({ snapshot, holding, history, now: FIXTURE_NOW, detail: DETAIL.full })
}

const fakeCard = (address, valueUsd, stage = 'adult') => ({
  state: { address, stage, holding: { valueUsd }, palette: null }
})

describe('heldOnly', () => {
  it('drops empty holdings', () => {
    const held = heldOnly([holdingOf('empty', 0, 0), holdingOf('a', 1)])

    expect(held.map((holding) => holding.address)).toEqual(['a'])
  })
})

describe('scanOrder', () => {
  const SOL = 'So11111111111111111111111111111111111111112'
  const addressesOf = (holdings) => holdings.map((holding) => holding.address)

  it('prices known values first, then likely valuable tokens, then looked-at duds', () => {
    const estimates = { big: 900, small: 3, dud: 0 }
    const holdings = [
      holdingOf('never1', null),
      holdingOf('dud', null),
      holdingOf('small', null),
      holdingOf(USDC, null),
      holdingOf('never2', null),
      holdingOf('big', null),
      holdingOf(SOL, null)
    ]

    const estimateOf = (holding) => estimates[holding.address] ?? null
    const order = scanOrder(holdings, { estimateOf })

    expect(addressesOf(order)).toEqual(['big', 'small', USDC, SOL, 'dud', 'never1', 'never2'])
  })

  it('keeps the wallet order when nothing is known', () => {
    const holdings = [holdingOf('c', null), holdingOf('a', null), holdingOf('b', null)]

    expect(addressesOf(scanOrder(holdings, { estimateOf: () => null }))).toEqual(['c', 'a', 'b'])
  })
})

describe('wavesOf', () => {
  it('splits into batches of one call each', () => {
    expect(wavesOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(wavesOf([], 30)).toEqual([])
  })
})

describe('pickForDetail', () => {
  const now = 1_000_000
  const entries = {
    fresh: { level: 'full', at: now - 1_000 },
    old: { level: 'full', at: now - 50_000 },
    older: { level: 'full', at: now - 90_000 },
    half: { level: 'partial', at: now - 1_000 }
  }

  it('puts pets without full detail first, then old detail, oldest first', () => {
    const picked = pickForDetail({
      addresses: ['fresh', 'old', 'none', 'older', 'half'],
      detailOf: (address) => entries[address] ?? null,
      now,
      maxAgeMs: 10_000
    })

    expect(picked).toEqual({ missing: ['none', 'half'], stale: ['older', 'old'] })
  })
})

describe('isBurnCandidate', () => {
  it('only allows held tokens worth $1 or less that are not protected', () => {
    expect(isBurnCandidate(holdingOf('x', 0.5))).toBe(true)
    expect(isBurnCandidate(holdingOf('x', null))).toBe(true)
    expect(isBurnCandidate(holdingOf('x', 1.01))).toBe(false)
    expect(isBurnCandidate(holdingOf('x', 0.5, 0))).toBe(false)
    expect(isBurnCandidate(holdingOf(USDC, 0.2))).toBe(false)
  })
})

describe('cardOf', () => {
  it('adds the facts, pool and sell note to the engine state', () => {
    const card = cardFor('healthyLarge')

    expect(card.state.address).toBe(SCENARIOS.healthyLarge.input.snapshot.address)
    expect(card.detail).toBe(DETAIL.full)
    expect(card.pool).toBe(SCENARIOS.healthyLarge.input.snapshot.topPoolAddress)
    expect(card.facts.priceUsd).toBe(SCENARIOS.healthyLarge.input.snapshot.priceUsd)
    expect(card.news.length).toBeLessThanOrEqual(3)
  })

  it('explains why USDC is not sold', () => {
    const card = cardOf({
      snapshot: makeSnapshot({ address: USDC }),
      holding: null,
      now: FIXTURE_NOW,
      detail: DETAIL.quick
    })

    expect(card.notSoldReason).toBe(NOT_SOLD_HERE[USDC])
  })
})

describe('mergeCards and byValue', () => {
  it('replaces cards by address and keeps the order', () => {
    const cards = [fakeCard('a', 5), fakeCard('b', 3)]
    const merged = mergeCards(cards, [{ ...fakeCard('b', 3), detail: 'full' }])

    expect(merged.map((card) => card.state.address)).toEqual(['a', 'b'])
    expect(merged[1].detail).toBe('full')
  })

  it('sorts the most valuable first', () => {
    const sorted = [fakeCard('a', 1), fakeCard('b', 9), fakeCard('c', 4)].sort(byValue)

    expect(sorted.map((card) => card.state.address)).toEqual(['b', 'c', 'a'])
  })
})

// A tester's real wallet: the first line, after one wave, had Bonk ($761), USDC, PUMP and
// JUP as pets next to SOL; a second later the rest of the wallet was priced and 20 bigger bags
// took the places. A quick card whose pools or trades are not known well enough waits too.
describe('holding pet places back until nothing can move a coin out', () => {
  const bagRow = (value) => ({ key: 'bag', verdict: 'good', value })

  const quickCard = (address, valueUsd, changes = {}) => ({
    detail: DETAIL.quick,
    tradedToday: true,
    state: {
      address,
      symbol: address.toUpperCase(),
      stage: 'adult',
      holding: { valueUsd },
      palette: null,
      vitals: [bagRow(0.1)],
      ...changes.state
    },
    ...changes.card
  })

  const habitatWith = (cards, settings = {}) => habitatOf({
    wallet: 'w',
    plan: 'pro',
    phase: 'quick',
    cards,
    maxPets: 3,
    unchecked: 0,
    now: 1,
    ...settings
  })

  const shownOf = (habitat) => habitat.pets.map((card) => card.state.address)

  it('gives no place that tokens not priced yet could take', () => {
    const cards = [quickCard('whale', 100_000), quickCard('mid', 761), quickCard('tiny', 1)]

    expect(shownOf(habitatWith(cards, { unchecked: 40 }))).toEqual([])
    expect(habitatWith(cards, { unchecked: 40 }).totals.checking).toBe(3)
    expect(shownOf(habitatWith(cards, { unchecked: 2 }))).toEqual(['whale'])
    expect(shownOf(habitatWith(cards, { unchecked: 40, neverChecked: 40 })))
      .toEqual(['whale', 'mid', 'tiny'])
  })

  it('waits for the pools of a coin named like a well-known one', () => {
    const namesake = quickCard('fakebonk', 500, { state: { symbol: 'BONK' } })
    const real = { ...namesake, detail: DETAIL.partial }
    const quick = habitatWith([namesake])

    expect(shownOf(quick)).toEqual([])
    expect(quick.checking).toEqual([{ mint: 'fakebonk', symbol: 'BONK' }])
    expect(shownOf(habitatWith([real]))).toEqual(['fakebonk'])
  })

  it('waits for the pool list on a bag over 1% of the pools, and for unknown trades', () => {
    const big = quickCard('big', 500, { state: { vitals: [bagRow(4)] } })
    const unknownBag = quickCard('nobag', 500, { state: { vitals: [] } })
    const untold = quickCard('untold', 500, { card: { tradedToday: null } })
    const fine = quickCard('fine', 400)

    expect(shownOf(habitatWith([big, unknownBag, untold, fine], { maxPets: 4 }))).toEqual(['fine'])
    expect(shownOf(habitatWith([{ ...big, detail: DETAIL.full }]))).toEqual(['big'])
  })
})

describe('habitatOf', () => {
  it('keeps the top pets, counts the rest and splits off ghosts', () => {
    const cards = [
      fakeCard('small', 1),
      fakeCard('big', 100),
      fakeCard('middle', 10),
      fakeCard('ghost', 0, 'ghost')
    ]

    const habitat = habitatOf({
      wallet: 'w',
      plan: 'pro',
      phase: 'full',
      cards,
      maxPets: 2,
      unchecked: 3,
      neverChecked: 3,
      now: 42
    })

    expect(habitat.pets.map((card) => card.state.address)).toEqual(['big', 'middle'])
    expect(habitat.ghosts.map((card) => card.state.address)).toEqual(['ghost'])
    expect(habitat.totals).toEqual({
      valueUsd: 110,
      untraded: 0,
      untradedValueUsd: 0,
      smallTokens: 1,
      smallTokensValueUsd: 1,
      checking: 0,
      unchecked: 3,
      neverChecked: 3,
      unlisted: 0,
      cantSell: 0,
      cantSellLine: null,
      bowlUsd: null,
      counting: false,
      noData: 0,
      noDataValueUsd: 0,
      partial: false
    })

    expect(habitat.ghostsTotal).toBe(1)
    expect(habitat.noData).toEqual([])

    expect(habitat.unavailable).toEqual([])
    expect(habitat.updatedAt).toBe(42)
  })

  it('lists coins with no data this load, most valuable first, and says the total is partial', () => {
    const noData = [
      { address: 'NoAnswerSmall11111111111111111111111111111', valueUsd: 5 },
      { address: 'NoAnswerUnknown111111111111111111111111111', valueUsd: null },
      { address: 'NoAnswerBig1111111111111111111111111111111', valueUsd: 900 }
    ]

    const habitat = habitatOf({
      wallet: 'w',
      plan: 'pro',
      phase: 'full',
      cards: [fakeCard('big', 100)],
      maxPets: 2,
      unchecked: 0,
      noData,
      maxGhosts: 2,
      now: 42
    })

    expect(habitat.noData).toEqual([
      {
        mint: 'NoAnswerBig1111111111111111111111111111111',
        short: 'NoAn…1111',
        valueUsd: 900,
        why: 'No data right now'
      },
      {
        mint: 'NoAnswerSmall11111111111111111111111111111',
        short: 'NoAn…1111',
        valueUsd: 5,
        why: 'No data right now'
      }
    ])

    expect(habitat.totals).toMatchObject({
      valueUsd: 100,
      noData: 3,
      noDataValueUsd: 905,
      partial: true,
      counting: false
    })
  })

  it('leaves pets nobody traded today out of the worth total', () => {
    const untraded = { ...fakeCard('quiet', 400), tradedToday: false }
    const unknown = { ...fakeCard('unknown', 20), tradedToday: null }
    const cards = [fakeCard('big', 100), untraded, unknown]

    const habitat = habitatOf({
      wallet: 'w',
      plan: 'pro',
      phase: 'full',
      cards,
      maxPets: 3,
      unchecked: 0,
      now: 42
    })

    expect(habitat.pets).toHaveLength(3)
    expect(habitat.totals).toMatchObject({ valueUsd: 120, untraded: 1, untradedValueUsd: 400 })
  })

  it('puts copycats and bags over their pools in the pen, out of the pets and the total', () => {
    const copycatState = {
      ...fakeCard('fakeSol', 500).state,
      symbol: 'SOL',
      copycat: { of: 'SOL' }
    }

    const stuckState = {
      ...fakeCard('stuck', 300).state,
      symbol: 'STK',
      vitals: [{ key: 'bag', value: 920, verdict: 'bad' }]
    }

    const bigBag = {
      ...fakeCard('bigBag', 50).state,
      vitals: [{ key: 'bag', value: 93, verdict: 'bad' }]
    }

    const cards = [
      fakeCard('big', 100),
      { state: copycatState },
      { state: stuckState },
      { state: bigBag },
      fakeCard('small', 1)
    ]

    const settings = { wallet: 'w', plan: 'pro', phase: 'full', maxPets: 2, unchecked: 0 }
    const habitat = habitatOf({ ...settings, cards, now: 42 })

    expect(habitat.pets.map((card) => card.state.address)).toEqual(['big', 'bigBag'])
    expect(habitat.pen).toEqual([
      {
        mint: 'fakeSol',
        symbol: 'SOL',
        why: 'Not the real SOL. Same name, different coin.',
        kind: 'copycat',
        of: 'SOL',
        short: null
      },
      {
        mint: 'stuck',
        symbol: 'STK',
        why: 'Your bag is bigger than its pools. Most of it could not be sold.',
        kind: 'stuck',
        of: null,
        short: null
      }
    ])

    expect(habitat.totals).toMatchObject({
      valueUsd: 150,
      smallTokens: 1,
      smallTokensValueUsd: 1,
      cantSell: 2,
      cantSellLine: 'plus 2 you likely can\'t sell'
    })
  })

  it('gives a pen row its short address when another coin has the same ticker or name', () => {
    const stuckAs = (address, symbol, name) => ({
      state: {
        ...fakeCard(address, 300).state,
        symbol,
        name,
        vitals: [{ key: 'bag', value: 920, verdict: 'bad' }]
      }
    })

    const pet = {
      state: { ...fakeCard('PetComrades11111', 100).state, symbol: 'CMRD', name: 'Comrades' }
    }

    const cards = [
      pet,
      stuckAs('PenComradesA1111', 'CMA', 'comrades'),
      stuckAs('PenTwinB22222222', 'twin', 'Twin One'),
      stuckAs('PenTwinC33333333', 'TWIN', 'Twin Two'),
      stuckAs('PenAlone44444444', 'ALONE', 'Alone')
    ]

    const settings = { wallet: 'w', plan: 'pro', phase: 'full', maxPets: 2, unchecked: 0 }
    const habitat = habitatOf({ ...settings, cards, now: 42 })
    const shortOf = (mint) => habitat.pen.find((row) => row.mint === mint).short

    expect(shortOf('PenComradesA1111')).toBe('PenC…1111')
    expect(shortOf('PenTwinB22222222')).toBe('PenT…2222')
    expect(shortOf('PenTwinC33333333')).toBe('PenT…3333')
    expect(shortOf('PenAlone44444444')).toBeNull()
  })

  it('caps the pen like the ghosts and still counts it all', () => {
    const fakes = ['a', 'b', 'c'].map((address) => {
      return { state: { ...fakeCard(address, 10).state, symbol: 'SOL', copycat: { of: 'SOL' } } }
    })

    const settings = { wallet: 'w', plan: 'pro', phase: 'full', maxPets: 5, unchecked: 0 }
    const habitat = habitatOf({ ...settings, cards: fakes, maxGhosts: 2, now: 42 })

    expect(habitat.pets).toEqual([])
    expect(habitat.pen).toHaveLength(2)
    expect(habitat.totals.cantSell).toBe(3)
  })

  const ghostCard = (address, { symbol = null, imageUrl = null } = {}) => ({
    state: {
      address,
      stage: 'ghost',
      symbol: symbol ?? shortAddress(address),
      imageUrl,
      vitals: [{ key: 'liquidity' }],
      holding: { valueUsd: 0 }
    },
    news: [{ title: 'old news' }]
  })

  const ghostsOf = (input) => habitatOf({
    wallet: 'w',
    plan: 'public',
    phase: 'full',
    maxPets: 20,
    unchecked: 0,
    now: 42,
    ...input
  })

  it('sends a few ghosts, the ones people can recognise first, and counts them all', () => {
    const cards = [
      ghostCard('NoName111'),
      ghostCard('NameOnly11', { symbol: 'NAME' }),
      ghostCard('Both111111', { symbol: 'BOTH', imageUrl: 'https://logo' }),
      ghostCard('NoName222')
    ]

    const habitat = ghostsOf({ cards, maxGhosts: 3 })

    const sent = habitat.ghosts.map((card) => card.state.address)

    expect(sent).toEqual(['Both111111', 'NameOnly11', 'NoName111'])
    expect(habitat.ghostsTotal).toBe(4)
    expect(habitat.ghosts[0].state.vitals).toHaveLength(1)
    expect(habitat.ghosts[0].slim).toBeUndefined()
  })

  it('sends slim ghosts without their check-up when asked', () => {
    const habitat = ghostsOf({ cards: [ghostCard('Ghost1111')], slimGhosts: true })
    const [ghost] = habitat.ghosts

    expect(ghost.slim).toBe(true)
    expect(ghost.state.vitals).toEqual([])
    expect(ghost.news).toEqual([])
    expect(ghost.state.symbol).toBe(shortAddress('Ghost1111'))
    expect(ghost.state.stage).toBe('ghost')
    expect(ghost.state.holding).toEqual({ valueUsd: 0 })
  })

  it('keeps the kind on slim ghosts, so a sold dog still looks like a dog', () => {
    const dog = { species: 'dog', items: ['hat'] }
    const card = ghostCard('Ghost1111')
    const habitat = ghostsOf({
      cards: [{ ...card, state: { ...card.state, kind: dog } }],
      slimGhosts: true
    })

    expect(habitat.ghosts[0].slim).toBe(true)
    expect(habitat.ghosts[0].state.kind).toEqual(dog)
  })

  it('counts until the build is done and every token within the plan limit is checked', () => {
    const countingOf = (settings) => ghostsOf({ cards: [], ...settings }).totals.counting

    expect(countingOf({ phase: 'full', unchecked: 0 })).toBe(false)
    expect(countingOf({ phase: 'full', unchecked: 5, neverChecked: 5 })).toBe(false)
    expect(countingOf({ phase: 'full', unchecked: 6, neverChecked: 5 })).toBe(true)
    expect(countingOf({ phase: 'partial', unchecked: 0 })).toBe(true)
    expect(countingOf({ phase: 'quick', unchecked: 0 })).toBe(true)
  })

  it('says how many tokens are past the plan limit', () => {
    const habitat = ghostsOf({ cards: [], unchecked: 12, neverChecked: 5 })

    expect(habitat.totals.unchecked).toBe(12)
    expect(habitat.totals.neverChecked).toBe(5)
  })

  it('lists the analyst features below the pro plan', () => {
    expect(unavailableOn('public')).toEqual(ANALYST_FEATURES)
    expect(unavailableOn('demo')).toEqual(ANALYST_FEATURES)
    expect(unavailableOn('pro')).toEqual([])
  })
})

describe('tokenViewOf', () => {
  it('shows a token on its own as an adult', () => {
    const view = tokenViewOf({ plan: 'pro', phase: 'quick', card: fakeCard('a', 1, 'egg'), now: 1 })

    expect(view.card.state.stage).toBe('adult')
  })

  it('leaves ghosts as ghosts', () => {
    const card = fakeCard('a', 0, 'ghost')
    const view = tokenViewOf({ plan: 'pro', phase: 'full', card, now: 1 })

    expect(isGhostCard(view.card)).toBe(true)
  })
})

describe('withEarlierData', () => {
  const address = 'Token1111111111111111111111111111111111111'

  it('fills fields the newer pass lost, with the older source', () => {
    const older = makeSnapshot({
      address,
      priceUsd: 2,
      sources: { priceUsd: { endpoint: 'tokens', fetchedAt: 1 } }
    })

    const newer = { ...makeEmptySnapshot({ address }), sources: {} }
    const merged = withEarlierData(newer, older)

    expect(merged.priceUsd).toBe(2)
    expect(merged.sources.priceUsd).toEqual({ endpoint: 'tokens', fetchedAt: 1 })
    expect(merged.change.h24).toBe(older.change.h24)
  })

  it('keeps an empty field the newer pass answered', () => {
    const older = makeSnapshot({ address, topPoolAddress: 'OldPool' })
    const newer = {
      ...makeEmptySnapshot({ address }),
      sources: { topPoolAddress: { endpoint: 'tokens', fetchedAt: 2 } }
    }

    expect(withEarlierData(newer, older).topPoolAddress).toBe(null)
  })

  it('lets a newer "not listed" answer stand, with nothing older filled in', () => {
    const older = makeSnapshot({ address, liquidityUsd: 0, topPoolAddress: null })
    const newer = { ...makeEmptySnapshot({ address }), answered: ['tokens'], listed: false }
    const merged = withEarlierData(newer, older)

    expect(merged.listed).toBe(false)
    expect(merged.liquidityUsd).toBe(null)
    expect(merged.sources).toEqual({})
  })

  describe('liquidity from the pools that look real', () => {
    const POOLS = { endpoint: 'pools', fetchedAt: 1 }
    const TOTAL = { endpoint: 'token_price', fetchedAt: 2 }
    const liquidityPools = { counted: [{ name: 'SOL / USDC', reserveUsd: 50e6 }], leftOut: [] }
    const older = makeSnapshot({
      address,
      liquidityUsd: 50e6,
      liquidityPools,
      sources: { liquidityUsd: POOLS }
    })

    const quickWith = (liquidityUsd) => ({
      ...makeSnapshot({ address, liquidityUsd, liquidityPools: null }),
      sources: { liquidityUsd: TOTAL }
    })

    it('beats the token total a quick refresh brings', () => {
      const merged = withEarlierData(quickWith(16e9), older)

      expect(merged.liquidityUsd).toBe(50e6)
      expect(merged.liquidityPools).toBe(liquidityPools)
      expect(merged.sources.liquidityUsd).toBe(POOLS)
    })

    it('stands in when the quick refresh has no liquidity', () => {
      expect(withEarlierData(quickWith(null), older).liquidityUsd).toBe(50e6)
    })

    it('lets a newer 0 stand: the market call found no pool', () => {
      const merged = withEarlierData(quickWith(0), older)

      expect(merged.liquidityUsd).toBe(0)
      expect(merged.liquidityPools).toBeNull()
      expect(merged.sources.liquidityUsd).toBe(TOTAL)
    })

    it('takes newer pool liquidity over older pool liquidity', () => {
      const newer = { ...older, liquidityUsd: 40e6, sources: { liquidityUsd: TOTAL } }

      expect(withEarlierData(newer, older).liquidityUsd).toBe(40e6)
    })
  })

  it('never brings back a coin a token tracks: SOL itself tracks none', () => {
    const older = makeSnapshot({ address, asset: { coinId: 'solana', symbol: 'SOL' } })
    const newer = makeSnapshot({ address, asset: null })

    expect(withEarlierData(newer, older).asset).toBeNull()
  })

  it('keeps a token listed when the newer market call failed', () => {
    const older = makeSnapshot({ address })
    const newer = makeEmptySnapshot({ address })

    expect(withEarlierData(newer, older).listed).toBe(true)
  })

  it('never mixes two different tokens', () => {
    const newer = makeEmptySnapshot({ address })
    const older = makeSnapshot({ address: 'Other' })

    expect(withEarlierData(newer, older)).toBe(newer)
  })

  const MULTI = '/onchain/networks/solana/tokens/multi/{addresses}'
  const INFO = '/onchain/networks/solana/tokens/{address}/info'
  const TRADES = '/onchain/networks/solana/pools/{pool}/trades'
  const OHLCV = '/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}'
  const from = (endpoint) => ({ endpoint, fetchedAt: 1 })

  const olderWithPool = () => makeSnapshot({
    address,
    liquidityUsd: 80_000,
    topPoolAddress: 'Pool1',
    gtScore: 70,
    txns: { h1: { buys: 1, sells: 1 }, h24: { buys: 50, sells: 40 } },
    sources: {
      liquidityUsd: from(MULTI),
      topPoolAddress: from(MULTI),
      'txns.h24': from(MULTI),
      'change.h1': from(OHLCV),
      gtScore: from(INFO),
      sellPressure: from(TRADES)
    }
  })

  it('lets a pool that answered empty stay empty, so the pet can turn into a ghost', () => {
    const newer = {
      ...makeEmptySnapshot({ address }),
      liquidityUsd: 0,
      sources: { liquidityUsd: from(MULTI), topPoolAddress: from(MULTI) },
      answered: [MULTI]
    }

    const merged = withEarlierData(newer, olderWithPool())

    expect(merged.liquidityUsd).toBe(0)
    expect(merged.topPoolAddress).toBeNull()
    expect(merged.txns.h24).toBeNull()
    expect(isGhostCard(cardOf({ snapshot: merged, now: FIXTURE_NOW, detail: DETAIL.quick })))
      .toBe(true)
  })

  it('keeps detail a quick refresh did not ask for', () => {
    const newer = {
      ...makeEmptySnapshot({ address }),
      liquidityUsd: 90_000,
      sources: { liquidityUsd: from(MULTI) },
      answered: [MULTI]
    }

    const merged = withEarlierData(newer, olderWithPool())

    expect(merged.liquidityUsd).toBe(90_000)
    expect(merged.gtScore).toBe(70)
    expect(merged.sources.gtScore.endpoint).toBe(INFO)
    expect(merged.sellPressure).toEqual(olderWithPool().sellPressure)
    expect(merged.change.h1).toBe(olderWithPool().change.h1)
  })

  it('drops detail when its own endpoint answered without it', () => {
    const newer = { ...makeEmptySnapshot({ address }), sources: {}, answered: [INFO, TRADES] }
    const merged = withEarlierData(newer, olderWithPool())

    expect(merged.gtScore).toBeNull()
    expect(merged.sellPressure).toBeNull()
    expect(merged.liquidityUsd).toBe(80_000)
  })

  it('always keeps a palette, which comes from the logo', () => {
    const older = makeSnapshot({
      address,
      palette: ['#111111', '#222222', '#333333'],
      sources: { palette: from(MULTI) }
    })

    const newer = { ...makeEmptySnapshot({ address }), sources: {}, answered: [MULTI] }

    expect(withEarlierData(newer, older).palette).toEqual(older.palette)
  })

  it('keeps the description and categories when token info did not answer', () => {
    const older = makeSnapshot({
      address,
      description: 'A dog-themed memecoin.',
      categories: ['Dog'],
      sources: { description: from(INFO), categories: from(INFO) }
    })

    const poll = { ...makeEmptySnapshot({ address }), sources: {}, answered: [MULTI] }
    const kept = withEarlierData(poll, older)

    expect(kept.description).toBe('A dog-themed memecoin.')
    expect(kept.categories).toEqual(['Dog'])
  })

  it('keeps old news only when the news call did not answer', () => {
    const NEWS = '/news'
    const item = { title: 'Big news', url: 'https://example.com', publishedAt: 1 }
    const older = makeSnapshot({ address, news: [item], sources: { news: from(NEWS) } })
    const quiet = { ...makeEmptySnapshot({ address }), sources: {}, answered: [] }
    const answered = { ...quiet, answered: [NEWS] }

    expect(withEarlierData(quiet, older).news).toEqual([item])
    expect(withEarlierData(answered, older).news).toEqual([])
  })
})

describe('keepPalettes', () => {
  it('keeps colours a pet already had', () => {
    const before = { pets: [{ state: { address: 'a', palette: ['#111', '#222'] } }], ghosts: [] }
    const after = { pets: [{ state: { address: 'a', palette: null } }], ghosts: [] }

    expect(keepPalettes(before, after).pets[0].state.palette).toEqual(['#111', '#222'])
    expect(keepPalettes(null, after)).toBe(after)
  })

  it('keeps a logo picture a pet already had', () => {
    const logo = { size: 4, colours: ['#111111'], rows: ['.00.', '0000', '0000', '.00.'] }
    const petWith = (logoPixels) => ({ state: { address: 'a', palette: null, logoPixels } })
    const before = { pets: [petWith(logo)], ghosts: [] }
    const after = { pets: [petWith(null)], ghosts: [] }

    expect(keepPalettes(before, after).pets[0].state.logoPixels).toBe(logo)
  })

  it('prefers new colours when there are some', () => {
    const before = { state: { address: 'a', palette: ['#111', '#222'] } }
    const after = { state: { address: 'a', palette: ['#333', '#444'] } }

    expect(keepCardPalette(before, after)).toBe(after)
  })

  it('keeps a kind the pet already had when a later answer has none', () => {
    const dog = { species: 'dog', items: ['hat'] }
    const plain = { species: null, items: [] }
    const before = { pets: [{ state: { address: 'a', palette: null, kind: dog } }], ghosts: [] }
    const after = { pets: [{ state: { address: 'a', palette: null, kind: plain } }], ghosts: [] }
    const frog = { state: { address: 'a', palette: null, kind: { species: 'frog', items: [] } } }

    expect(keepPalettes(before, after).pets[0].state.kind).toEqual(dog)
    expect(keepCardPalette(before.pets[0], frog)).toBe(frog)
  })
})
