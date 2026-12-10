import { describe, expect, it } from 'vitest'
import { DAY, HOUR } from '@/app/lib/format'
import { MINTS } from '@/app/lib/solana/constants'
import { appetiteOf } from '@/app/lib/pet/engine/appetite'
import { derivePetState } from '@/app/lib/pet/engine'
import { moodOf } from '@/app/lib/pet/engine/mood'
import { readSignals } from '@/app/lib/pet/engine/signals'
import { APPETITE_LIMITS } from '@/app/lib/pet/engine/thresholds'
import {
  FIXTURE_NOW,
  PETS,
  SCENARIOS,
  makeHistory,
  makeHolding,
  makeSnapshot
} from '@/app/lib/pet/fixtures'

const ADDRESS = 'Samp1eMint11111111111111111111111111111111'

// A healthy small coin (market cap $42M, so no scaling, and health 85 for its size) held for a
// month, with a small bag.
const inputOf = (overrides = {}, { heldFor = 30 * DAY, valueUsd = 100, history = [] } = {}) => {
  const snapshot = makeSnapshot({ address: ADDRESS, ...overrides })
  const holding = makeHolding({ address: snapshot.address, amount: 1000, valueUsd, heldFor })

  return { snapshot, holding, history, now: FIXTURE_NOW }
}

const appetiteFor = (overrides, options) => derivePetState(inputOf(overrides, options)).appetite

const levelFor = (overrides, options) => appetiteFor(overrides, options).level

const changes = (h24, h1 = 0) => ({ change: { m5: 0, h1, h6: 0, h24 } })

// The token info call has not answered, so health means nothing yet.
const UNCHECKED = {
  gtScore: null,
  holders: { count: null, top10Percent: null },
  hasMintAuthority: null,
  hasFreezeAuthority: null
}

// GT Score under 30 takes 25 points, the top 10 owning over 50% takes 10 and the size 15:
// health 50.
const HEALTH_50 = { gtScore: 20, holders: { top10Percent: 60 } }

// The same with an active mint authority: health 40.
const HEALTH_40 = { ...HEALTH_50, hasMintAuthority: true }

const STEADY_POOLS = makeHistory({ from: 1_400_000, to: 1_400_000 })
const DRAINING_POOLS = makeHistory({ from: 2_000_000, to: 1_400_000 })

const DUMPING = {
  volumeUsd: { h24: 200_000 },
  sellPressure: {
    windowMinutes: 60,
    buyCount: 9,
    sellCount: 31,
    buyVolumeUsd: 4_000,
    sellVolumeUsd: 41_200,
    topSellersCount: 3,
    topSellersVolumeUsd: 32_100,
    topSellersShare: 0.78
  }
}

// The pet as the engine made it, with some fields swapped, for limits the inputs cannot reach.
const contextWith = (input, petOverrides) => {
  const signals = readSignals(input)

  return {
    pet: { ...derivePetState(input), ...petOverrides },
    signals,
    mood: moodOf(signals)
  }
}

const DIP_REASON = 'Down 14% today, so a meal buys more coins than yesterday. It can still fall ' +
  'further.'

const reasonFor = (overrides, options) => appetiteFor(overrides, options).reason

// A price move never makes a pet ask for food: food comes from the meal plan. The move stays in
// the reason, with both sides.
describe('a dip', () => {
  it.each([-8, -14, -23.9, -60, 5, 38])('a 24h change of %s%% is only peckish', (change) => {
    expect(levelFor(changes(change))).toBe('peckish')
  })

  it('says both sides of a dip, never what to do', () => {
    expect(appetiteFor(changes(-14), { history: STEADY_POOLS }))
      .toEqual({ level: 'peckish', reason: DIP_REASON, caution: false })

    expect(appetiteFor(changes(-14)))
      .toEqual({ level: 'peckish', reason: DIP_REASON, caution: false })
  })

  it('starts the dip reason at the worried line, with the mood\'s market cap scaling', () => {
    const big = { marketCapUsd: 2e9 }

    expect(APPETITE_LIMITS.hungryAtOrBelow).toBe(-8)
    expect(reasonFor(changes(-8))).toMatch(/a meal buys more coins/)
    expect(reasonFor(changes(-7.99))).toBe('Down 8% today. It eats any day.')
    expect(reasonFor({ ...big, ...changes(-4.8) })).toMatch(/a meal buys more coins/)
    expect(reasonFor({ ...big, ...changes(-4.7) })).toMatch(/It eats any day/)
  })

  it('says the price is swinging while the last hour moves 10% or more, scaled', () => {
    const big = { marketCapUsd: 20e9 }

    expect(reasonFor(changes(-20, -12)))
      .toBe('Down 20% today and down 12% in the last hour. The price is swinging.')

    expect(reasonFor(changes(-20, -9.99))).toMatch(/a meal buys more coins/)
    expect(reasonFor({ ...big, ...changes(-8, -4) })).toMatch(/swinging/)
  })

  it('says a crash is a crash, with a caution: a scaled day of -24% or worse', () => {
    const big = { marketCapUsd: 20e9 }

    expect(APPETITE_LIMITS.crashAtOrBelow).toBe(-24)

    expect(appetiteFor(changes(-55))).toEqual({
      level: 'peckish',
      reason: 'Down 55% today. Nobody knows where it lands.',
      caution: true
    })

    expect(appetiteFor({ ...big, ...changes(-9.6) }).caution).toBe(true)
    expect(appetiteFor({ ...big, ...changes(-9.5) }).caution).toBe(false)
  })

  it('says when the last hour is not known', () => {
    const appetite = appetiteFor({ change: { m5: null, h1: null, h6: null, h24: -14 } })

    expect(appetite).toEqual({
      level: 'peckish',
      reason: 'Down 14% today. The last hour isn\'t known yet.',
      caution: false
    })
  })

  it('says it is still checking its health', () => {
    expect(reasonFor({ ...UNCHECKED, ...changes(-20) }))
      .toBe('Down 20% today. Still checking its health.')
  })

  // With no purchase date. A coin held longer than it has been around is never called new.
  it('says it is too new in its first day: the change is since launch', () => {
    const launched = { launchedAt: FIXTURE_NOW - 5 * HOUR, ...changes(-20, -2) }
    const noPurchaseDate = { heldFor: null }
    const reasonAfter = (overrides) => appetiteFor(overrides, noPurchaseDate).reason

    expect(reasonAfter(launched)).toBe('Launched 5 hours ago. Too new to ask for food.')
    expect(reasonAfter({ ...launched, launchedAt: FIXTURE_NOW - DAY })).toMatch(/a meal buys more/)
    expect(reasonFor(launched)).toMatch(/a meal buys more/)
  })

  it('is peckish when there is no 24 hour change', () => {
    const appetite = appetiteFor({ change: { m5: null, h1: null, h6: null, h24: null } })

    expect(appetite.level).toBe('peckish')
    expect(appetite.reason).toBe('No 24 hour price yet. It is at $0.042.')
  })
})

describe('sick: too sick to eat, whatever the price does', () => {
  it('when a few wallets are dumping it', () => {
    expect(appetiteFor({ ...DUMPING, ...changes(-14, -3) })).toEqual({
      level: 'sick',
      reason: 'Down 14% today, but 3 wallets sold $32.1K of it in the last hour.',
      caution: true
    })
  })

  it('when its pools are draining', () => {
    expect(appetiteFor(changes(-14), { history: DRAINING_POOLS })).toEqual({
      level: 'sick',
      reason: 'Down 14% today, but its liquidity is down 30% since yesterday.',
      caution: true
    })
  })

  it('when its health is under 50', () => {
    expect(levelFor({ ...HEALTH_50, ...changes(-14) })).toBe('peckish')

    expect(appetiteFor({ ...HEALTH_40, ...changes(-14) })).toEqual({
      level: 'sick',
      reason: 'Down 14% today, but its health is only 40 out of 100.',
      caution: true
    })
  })

  it('draws the line at health 50', () => {
    const input = inputOf(changes(-14))
    const sick = APPETITE_LIMITS.sickHealthBelow

    expect(appetiteOf(contextWith(input, { health: sick })).level).toBe('peckish')
    expect(appetiteOf(contextWith(input, { health: sick - 1 })).level).toBe('sick')
  })

  it('reads a low health number only once the health checks are in', () => {
    const input = inputOf({ ...UNCHECKED, ...changes(-14) })

    expect(appetiteOf(contextWith(input, { health: 10 })).level).toBe('peckish')
  })

  it('on a calm day too, without the dip in the reason', () => {
    expect(appetiteFor({ ...HEALTH_40, ...changes(1) })).toEqual({
      level: 'sick',
      reason: 'Its health is only 40 out of 100.',
      caution: true
    })
  })

  it('wins over a jump', () => {
    expect(levelFor({ ...DUMPING, ...changes(40, -3) })).toBe('sick')
  })

  // Spam tokens with a fake pool often have no price: what is wrong with them says more.
  it('wins over having no price', () => {
    expect(levelFor({ ...HEALTH_40, priceUsd: null })).toBe('sick')
    expect(levelFor({ priceUsd: null })).toBe('none')
  })
})

describe('a jump', () => {
  it('says how much it is up, and both sides, from the ecstatic line', () => {
    expect(appetiteFor(changes(38))).toEqual({
      level: 'peckish',
      reason: 'Up 38% today, so a meal buys fewer coins. It can still rise further.',
      caution: false
    })

    expect(reasonFor(changes(25))).toMatch(/fewer coins/)
    expect(reasonFor(changes(24.99))).toBe('Up 25% today. It eats any day.')
  })

  it('leaves the last hour out of the face, so a big hour does not make it full', () => {
    expect(reasonFor(changes(12, 11))).toBe('Up 12% today. It eats any day.')
  })
})

describe('full', () => {
  it('only when the bag is already too big for its pools', () => {
    expect(appetiteFor(changes(-14), { valueUsd: 210_000 })).toEqual({
      level: 'full',
      reason: 'Your bag is already 15% of the money in its pools. More would be harder to sell.',
      caution: false
    })
  })
})

describe('none: never fed', () => {
  it.each([
    ['wrapped SOL', MINTS.wrappedSol, 'SOL is never bought here.'],
    ['wrapped SOL on token-2022', MINTS.wrappedSol2022, 'SOL is never bought here.'],
    ['USDC', MINTS.usdc, 'USDC is never bought here.']
  ])('%s', (_, address, reason) => {
    const input = inputOf({ ...changes(-14), address })

    expect(derivePetState(input).appetite).toEqual({ level: 'none', reason, caution: false })
  })

  it('a stablecoin', () => {
    expect(PETS.stablecoin.appetite).toEqual({
      level: 'none',
      reason: 'STDY is pegged to $1, so its price hardly moves.',
      caution: false
    })

    expect(PETS.depeggedStablecoin.appetite.level).toBe('none')
  })

  it('a ghost', () => {
    expect(PETS.deadToken.appetite.level).toBe('none')
    expect(PETS.noPoolToken.appetite.level).toBe('none')
  })

  it('an egg, held under a day', () => {
    expect(levelFor(changes(-14), { heldFor: 2 * HOUR })).toBe('none')
  })

  it('a token with no price', () => {
    expect(PETS.almostNoData.appetite).toEqual({
      level: 'none',
      reason: 'No price for MYST, so it can\'t be fed.',
      caution: false
    })
  })

  it('wins over sick', () => {
    const input = inputOf({ ...DUMPING, ...changes(-14, -3), address: MINTS.wrappedSol })

    expect(derivePetState(input).appetite.level).toBe('none')
  })
})

describe('every sample pet', () => {
  it('is never hungry: a price move does not make it ask for food', () => {
    const levels = Object.values(SCENARIOS).map(({ input }) => derivePetState(input).appetite.level)

    expect(levels).not.toContain('hungry')
  })

  it('has an appetite with a plain reason', () => {
    for (const { input } of Object.values(SCENARIOS)) {
      const { reason } = derivePetState(input).appetite

      expect(reason.length).toBeGreaterThan(0)
      expect(reason.endsWith('.')).toBe(true)
    }
  })
})
