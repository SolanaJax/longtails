import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { DAY } from '@/app/lib/format'
import {
  APPETITES,
  CONDITIONS,
  MOODS,
  STAGES
} from '@/app/lib/pet/contract'
import {
  FIXTURE_NOW,
  SCENARIOS,
  makeEmptySnapshot,
  makeHolding,
  makeSnapshot
} from '@/app/lib/pet/fixtures'
import { derivePetState, isDead } from '@/app/lib/pet/engine'

const now = FIXTURE_NOW

const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }

  return value
}

const PET_FIELDS = [
  'address',
  'name',
  'symbol',
  'imageUrl',
  'palette',
  'logoPixels',
  'seed',
  'kind',
  'stage',
  'mood',
  'energy',
  'energyText',
  'isStablecoin',
  'backing',
  'rwa',
  'priceUsd',
  'dailyPrices',
  'sampleMonth',
  'hasPool',
  'health',
  'healthParts',
  'conditions',
  'vitals',
  'headline',
  'holding',
  'updatedAt',
  'appetite'
]

afterEach(() => {
  vi.restoreAllMocks()
})

describe('derivePetState', () => {
  it('returns every PetState field with the right kind of value', () => {
    const pet = derivePetState(SCENARIOS.slowRug.input)

    expect(Object.keys(pet).sort()).toEqual([...PET_FIELDS].sort())
    expect(STAGES).toContain(pet.stage)
    expect(MOODS).toContain(pet.mood)
    expect(pet.conditions.every((condition) => condition in CONDITIONS)).toBe(true)
    expect(pet.energy).toBeGreaterThanOrEqual(0)
    expect(pet.energy).toBeLessThanOrEqual(100)
    expect(pet.health).toBeGreaterThanOrEqual(0)
    expect(pet.health).toBeLessThanOrEqual(100)
    expect(pet.headline.length).toBeGreaterThan(0)
    expect(APPETITES).toContain(pet.appetite.level)
    expect(pet.appetite.reason.length).toBeGreaterThan(0)
  })

  it('passes the token info to kindOf and gives no kind before it is in', () => {
    const pet = derivePetState(SCENARIOS.slowRug.input)

    expect(pet.kind).toEqual({ species: null, items: [] })
  })

  it('is pure: same input, same output, input untouched', () => {
    const input = deepFreeze(structuredClone(SCENARIOS.slowRug.input))

    expect(derivePetState(input)).toEqual(derivePetState(input))
  })

  it('never reads the clock or uses randomness', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Date.now called')
    })

    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random called')
    })

    for (const scenario of Object.values(SCENARIOS)) {
      expect(() => derivePetState(scenario.input)).not.toThrow()
    }
  })

  it('shows the short address for a symbol with no letter or digit in it', () => {
    const address = 'So11111111111111111111111111111111111111112'
    const symbolOf = (symbol) => {
      return derivePetState({ snapshot: makeSnapshot({ address, symbol }), now })
    }


    expect(symbolOf('◎').symbol).toBe('So11…1112')
    expect(symbolOf('  ').symbol).toBe('So11…1112')
    expect(symbolOf('').symbol).toBe('So11…1112')
    expect(symbolOf('$WIF').symbol).toBe('$WIF')
    expect(symbolOf('猫').symbol).toBe('猫')
  })

  it('copes with a snapshot that has nothing in it', () => {
    const empty = [
      makeEmptySnapshot({ address: 'x' }),
      { address: 'x' },
      {},
      null
    ]

    for (const snapshot of empty) {
      const pet = derivePetState({ snapshot, now })

      expect(pet).toMatchObject({
        stage: 'adult',
        mood: 'calm',
        energy: 50,
        health: 100,
        conditions: []
      })
    }
  })

  it('turns a dead token into a ghost with no mood, conditions, energy or health', () => {
    const pet = derivePetState(SCENARIOS.deadToken.input)

    expect(pet).toMatchObject({
      stage: 'ghost',
      mood: 'calm',
      conditions: [],
      energy: 0,
      health: 0
    })

    expect(pet.vitals.length).toBeGreaterThan(0)
  })

  it('keeps the holding with a worked-out value', () => {
    const holding = makeHolding({ address: 'x', amount: 1000, valueUsd: null, heldFor: 3 * DAY })
    const pet = derivePetState({ snapshot: makeSnapshot({ priceUsd: 0.5 }), holding, now })

    expect(pet.holding).toEqual({
      amount: 1000,
      valueUsd: 500,
      listedValueUsd: 500,
      acquiredAt: now - 3 * DAY
    })

    expect(pet.stage).toBe('baby')
  })

  it('has no holding for a token opened without a wallet', () => {
    expect(derivePetState({ snapshot: makeSnapshot(), now }).holding).toBeNull()
  })

  it('counts the stage from firstSeenAt when the purchase date is unknown', () => {
    const holding = makeHolding({ address: 'x', amount: 1, valueUsd: 1, heldFor: null })
    const input = { snapshot: makeSnapshot(), holding, now, firstSeenAt: now - 40 * DAY }

    expect(derivePetState(input).stage).toBe('adult')
  })

  it('dates the pet by when the data was fetched', () => {
    const fetchedAt = now - 45 * 1000
    const updatedAt = (snapshot) => derivePetState({ snapshot, now }).updatedAt

    expect(updatedAt(makeSnapshot({ fetchedAt }))).toBe(fetchedAt)
    expect(updatedAt(makeSnapshot({ fetchedAt: null }))).toBe(now)
  })

  it('passes the look through', () => {
    const pet = derivePetState(SCENARIOS.healthyLarge.input)

    expect(pet.address).toBe(SCENARIOS.healthyLarge.input.snapshot.address)
    expect(pet.palette).toEqual(['#f2a93b', '#3b6ef2', '#1d1d1f'])
    expect(Number.isInteger(pet.seed)).toBe(true)
  })
})

describe('isDead', () => {
  it('agrees with the ghost stage', () => {
    for (const scenario of Object.values(SCENARIOS)) {
      const ghost = derivePetState(scenario.input).stage === 'ghost'

      expect(isDead(scenario.input.snapshot)).toBe(ghost)
    }
  })
})

describe('realistic cases', () => {
  it.each([
    ['healthyLarge', 'OAK is calm today, up 3%.'],
    ['pumpingMeme', 'PCAT is pumping, up 64%.'],
    ['slowRug', 'MRKT looks unwell. Health 0 out of 100. Liquidity is down 59% since yesterday.'],
    ['whaleDump', 'Big sellers on BISK. 3 wallets sold $520K in the last hour.'],
    ['thinToken', 'DRIP\'s pools are draining. Liquidity is down 34% since yesterday.'],
    ['deadToken', 'This one is gone. Only $120 left in its pool and nobody traded today.'],
    ['noPoolToken', 'This one is gone. No liquidity left.'],
    ['stablecoin', 'STDY is holding steady at $0.9998.'],
    ['depeggedStablecoin', 'SUSD should be worth $1 but is at $0.962, 3.8% away.'],
    ['almostNoData', 'Not enough price data on MYST yet.']
  ])('%s reads: %s', (key, headline) => {
    expect(derivePetState(SCENARIOS[key].input).headline).toBe(headline)
  })

  it('shows the slow rug for what it is', () => {
    const pet = derivePetState(SCENARIOS.slowRug.input)

    expect(pet.conditions).toEqual(['packing', 'thin', 'leash'])
    expect(pet.mood).toBe('worried')
    expect(pet.health).toBe(0)
  })
})

describe('health parts', () => {
  const partsOf = (input) => derivePetState(input).healthParts
  const sumOf = (parts) => parts.reduce((total, part) => total + part.points, 0)

  it('lists every check that cost points, biggest first, adding up to the health', () => {
    const snapshot = makeSnapshot({ gtScore: 50, hasMintAuthority: true, liquidityUsd: 40_000 })
    const pet = derivePetState({ snapshot, now })

    expect(pet.health).toBe(50)
    expect(pet.healthParts).toEqual([
      {
        key: 'liquidity',
        label: 'Liquidity',
        points: -15,
        text: 'Only $40K in its pools to trade against.'
      },
      {
        key: 'marketCap',
        label: 'Market cap',
        points: -15,
        text: 'At $42M it is a mid-size coin, so its price can swing harder than a coin worth ' +
          'over $1B.'
      },
      {
        key: 'gtScore',
        label: 'GT Score',
        points: -10,
        text: 'GT Score, a safety rating, is 50 out of 100.'
      },
      {
        key: 'mintAuthority',
        label: 'Can more be minted?',
        points: -10,
        text: 'Someone can still mint more of it.'
      }
    ])
  })

  it('gives big sellers their share of the pools and the line that counts as dumping', () => {
    const part = partsOf(SCENARIOS.whaleDump.input).find((row) => row.key === 'sellers')

    expect(part.text).toBe(
      'In the last hour, 3 wallets sold 2.5% of the money in its pools, and its price fell. ' +
        'Selling 2% or more of its pools that fast counts as dumping.'
    )
  })

  it('uses the key and label of the check-up row it points to', () => {
    for (const scenario of Object.values(SCENARIOS)) {
      const pet = derivePetState(scenario.input)

      for (const part of pet.healthParts) {
        const row = pet.vitals.find((vital) => vital.key === part.key)

        expect(row.label).toBe(part.label)
        expect(Number.isInteger(part.points)).toBe(true)
        expect(part.points).toBeLessThan(0)
        expect(part.text).toMatch(/^[A-Z].*\.$/)
      }
    }
  })

  it('adds up to the health in every sample, also when the points pass 100', () => {
    for (const scenario of Object.values(SCENARIOS)) {
      const pet = derivePetState(scenario.input)
      const ghost = pet.stage === 'ghost'

      expect(ghost ? 0 : 100 + sumOf(pet.healthParts)).toBe(pet.health)
    }

    expect(sumOf(partsOf(SCENARIOS.slowRug.input))).toBe(-100)
  })

  it('is empty when nothing cost anything, and for a ghost', () => {
    expect(partsOf(SCENARIOS.healthyLarge.input)).toEqual([])
    expect(partsOf(SCENARIOS.deadToken.input)).toEqual([])
  })
})

describe('energy', () => {
  const usualVolume = (todayUsd, basis = 'coin') => {
    return { usualUsd: 1_000_000, todayUsd, days: 30, basis }
  }

  const UP = 'Energy is 50 on a usual day and goes up 20 each time trading doubles'
  const DOWN = 'Energy is 50 on a usual day and goes down 20 each time trading halves'
  const TOP = '90 is the top of the scale, so it shows 90.'
  const BOTTOM = '10 is the bottom of the scale, so it shows 10.'

  it.each([
    [1_000_000, 50, 'Trading is about the same as its usual day.'],
    [2_000_000, 70, `Trading is about twice its usual day. ${ UP }.`],
    [4_000_000, 90, `Trading is about 4 times its usual day. ${ UP }. ${ TOP }`],
    [1_800_000_000, 90, `Trading is over 10 times its usual day. ${ UP }. ${ TOP }`],
    [1_400_000, 60, `Trading is about 1.4 times its usual day. ${ UP }.`],
    [500_000, 30, `Trading is about 50% of its usual day. ${ DOWN }.`],
    [100_000, 10, `Trading is about 10% of its usual day. ${ DOWN }. ${ BOTTOM }`],
    [50_000, 10, `Trading is under a tenth of its usual day. ${ DOWN }. ${ BOTTOM }`],

    // The tester's OAK showed 20 next to "about 40%", where 40% gives 24: the score comes from
    // the share as printed, 50 + 20 × log2(0.35) = 19.7.
    [354_000, 20, `Trading is about 35% of its usual day. ${ DOWN }.`],
    [372_000, 21, `Trading is about 37% of its usual day. ${ DOWN }.`]
  ])('$%s against a usual $1M day is %s: %s', (todayUsd, energy, text) => {
    const snapshot = makeSnapshot({ usualVolume: usualVolume(todayUsd) })
    const pet = derivePetState({ snapshot, now })

    expect(pet.energy).toBe(energy)
    expect(pet.energyText).toBe(text)
  })

  it('says when it compares one pool with itself', () => {
    const snapshot = makeSnapshot({ usualVolume: usualVolume(2_000_000, 'pool') })

    expect(derivePetState({ snapshot, now }).energyText)
      .toBe(`Trading in its main pool is about twice its usual day. ${ UP }.`)
  })

  it('falls back to the money in its pools without a usual day', () => {
    const pet = derivePetState({ snapshot: makeSnapshot(), now })

    expect(pet.energy).toBe(58)
    expect(pet.energyText).toBe(
      'Without a typical day to compare, energy is an estimate. In 24 hours, trading totaled ' +
        'about 30% of the money available for swaps.'
    )
  })

  // The tester's SUSD: $360K traded against $4.2M in its pools is 8.6%, which read "about 10%".
  it.each([
    [360_000, 4_200_000, 'about 9%'],
    [1_500_000, 10_000_000, 'about 15%'],
    [20_000, 4_200_000, 'under 1%']
  ])('prints $%s against $%s in its pools as %s', (volume, pools, words) => {
    const snapshot = makeSnapshot({ volumeUsd: { h24: volume }, liquidityUsd: pools })
    const { energyText } = derivePetState({ snapshot, now })
    const shown = Number(energyText.match(/about (\d+)%/)?.[1] ?? 0)

    expect(energyText).toContain(`trading totaled ${ words } of the money available for swaps`)
    expect(Math.abs(shown - volume / pools * 100)).toBeLessThanOrEqual(0.5)
  })

  it('explains why high trading activity stops at 90 without a usual day', () => {
    const snapshot = makeSnapshot({ volumeUsd: { h24: 49_300_000 }, liquidityUsd: 1_000_000 })
    const pet = derivePetState({ snapshot, now })

    expect(pet.energy).toBe(90)
    expect(pet.energyText).toContain('49.3 times the money available for swaps')
    expect(pet.energyText).toContain('maximum of 90')
  })

  it('says how little traded for an asleep coin, never a ratio', () => {
    const usual = { usualUsd: 200, todayUsd: 800, days: 30, basis: 'coin' }
    const asleepWith = (fields) => {
      return derivePetState({ snapshot: makeSnapshot({ usualVolume: usual, ...fields }), now })
    }

    expect(asleepWith({ volumeUsd: { h24: 800 } }).energyText)
      .toBe('Only $800 traded in the last 24 hours, so it is asleep.')

    expect(asleepWith({ volumeUsd: { h24: 0 } }).energyText)
      .toBe('Nothing traded in the last 24 hours, so it is asleep.')
  })

  it('has a sentence for a ghost and for no data', () => {
    expect(derivePetState(SCENARIOS.deadToken.input).energyText).toBe('Nobody trades it any more.')
    expect(derivePetState({ snapshot: null, now }).energyText)
      .toBe('Couldn\'t see how much it traded yet.')
  })
})
