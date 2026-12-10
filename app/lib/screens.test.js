import { describe, expect, it } from 'vitest'
import { agoText } from '@/app/lib/ago'
import {
  feedCautionOf,
  firstReasonOf,
  healthOf,
  isEnergyKnown,
  isHealthKnown,
  moodLineOf,
  needsALook,
  popOrder,
  skyOf
} from '@/app/lib/attention'
import { callingTitle } from '@/app/components/habitat/useTabTitle'
import { chartOf } from '@/app/lib/chart'
import { DEMO_CARDS, demoChart, demoHabitat } from '@/app/lib/demo'
import { MINUTE } from '@/app/lib/format'
import { plainMessage, readLines, serverError } from '@/app/lib/lines'
import { PETS } from '@/app/lib/pet/fixtures'

const stateOf = ({ address, mood = 'calm', conditions = [], health = 100, value = 1 }) => ({
  address,
  stage: 'adult',
  mood,
  conditions,
  health,
  vitals: [{ key: 'liquidity', verdict: 'good' }, { key: 'gtScore', verdict: 'good' }],
  holding: { valueUsd: value }
})

describe('health', () => {
  it('is unknown when no health check has data', () => {
    const state = { health: 100, vitals: [{ key: 'liquidity', verdict: 'unknown' }] }

    expect(isHealthKnown(state)).toBe(false)
    expect(healthOf(state)).toBe(null)
  })

  it('stays unknown with only the pool known, before the token info is in', () => {
    const state = { health: 100, vitals: [{ key: 'liquidity', verdict: 'good' }] }

    expect(healthOf(state)).toBe(null)
  })

  it('is the engine number once the token info has answered', () => {
    expect(healthOf(stateOf({ address: 'a', health: 70 }))).toBe(70)
  })
})

describe('energy', () => {
  const vitalsOf = (rows) => rows.map(([key, verdict, value]) => ({ key, verdict, value }))

  it('needs both the volume and the pool', () => {
    const both = { vitals: vitalsOf([['volume', 'good', 900], ['liquidity', 'bad', 500]]) }
    const one = { vitals: vitalsOf([['volume', 'good', 900], ['liquidity', 'unknown']]) }

    expect(isEnergyKnown(both)).toBe(true)
    expect(isEnergyKnown(one)).toBe(false)
  })

  it('is unknown when the pool holds no money, since energy divides by it', () => {
    const empty = { vitals: vitalsOf([['volume', 'good', 900], ['liquidity', 'bad', 0]]) }
    const noValue = { vitals: vitalsOf([['volume', 'good', 900], ['liquidity', 'bad']]) }

    expect(isEnergyKnown(empty)).toBe(false)
    expect(isEnergyKnown(noValue)).toBe(false)
  })
})

describe('feedCautionOf', () => {
  it('says a plain caution for a crash or a sick pet, and nothing on a dip', () => {
    expect(feedCautionOf(PETS.devastatedToken)).toBe('Careful: down 55% today. Nobody knows ' +
      'where it lands.')

    expect(feedCautionOf(PETS.slowRug)).toMatch(/^Too sick to eat\. /)
    expect(feedCautionOf(PETS.sadToken)).toBe(null)
    expect(feedCautionOf(PETS.moonToken)).toBe(null)
    expect(feedCautionOf({})).toBe(null)
  })
})

describe('popOrder', () => {
  it('puts the pet that most needs attention first, then the bigger bag', () => {
    const states = [
      stateOf({ address: 'fine-small', value: 1 }),
      stateOf({ address: 'sad', mood: 'sad' }),
      stateOf({ address: 'weak', health: 20 }),
      stateOf({ address: 'fine-big', value: 50 }),
      { ...stateOf({ address: 'ghost' }), stage: 'ghost' }
    ]

    const order = popOrder(states).map((state) => state.address)

    expect(order).toEqual(['weak', 'sad', 'fine-big', 'fine-small'])
  })

  it('counts a pet that asks for a check-up as needing a look, not a bad price day', () => {
    expect(needsALook(stateOf({ address: 'a', conditions: ['thin'] }))).toBe(true)
    expect(needsALook(stateOf({ address: 'a', health: 55 }))).toBe(true)
    expect(needsALook(stateOf({ address: 'a', mood: 'sad' }))).toBe(false)
    expect(needsALook(stateOf({ address: 'a', mood: 'worried' }))).toBe(false)
  })
})

describe('skyOf', () => {
  it('follows the overall mood', () => {
    const happy = [stateOf({ address: 'a', mood: 'ecstatic' })]
    const gloomy = [stateOf({ address: 'a', mood: 'devastated' })]

    expect(skyOf(happy)).toBe('sunny')
    expect(skyOf(gloomy)).toBe('stormy')
  })

  it('darkens when many pets need a look, even when their prices are calm', () => {
    const half = [
      stateOf({ address: 'a' }),
      stateOf({ address: 'b' }),
      stateOf({ address: 'c', health: 20 }),
      stateOf({ address: 'd', conditions: ['packing'] })
    ]

    expect(skyOf(half)).not.toBe('clear')
    expect(skyOf(half)).not.toBe('sunny')
  })

  it('lets one big bag in trouble weigh more than many small fine ones', () => {
    const small = ['a', 'b', 'c'].map((address) => stateOf({ address, value: 1 }))
    const bigTrouble = stateOf({ address: 'big', mood: 'devastated', value: 10_000 })
    const smallTrouble = stateOf({ address: 'small', mood: 'devastated', value: 1 })

    expect(skyOf([...small, bigTrouble])).toBe('rainy')
    expect(skyOf([...small, smallTrouble])).toBe('cloudy')
  })

  it('is clear with only ghosts', () => {
    expect(skyOf([{ ...stateOf({ address: 'a' }), stage: 'ghost' }])).toBe('clear')
  })
})

describe('moodLineOf', () => {
  const fine = stateOf({ address: 'a' })
  const happy = stateOf({ address: 'b', mood: 'ecstatic' })
  const weak = stateOf({ address: 'c', health: 20 })
  const ghost = { ...stateOf({ address: 'g' }), stage: 'ghost' }

  it('says "your" only to the owner', () => {
    expect(moodLineOf([fine], 'owner')).toBe('Calm day in your wallet')
    expect(moodLineOf([fine], 'other')).toBe('Calm day in this wallet')
    expect(moodLineOf([fine], 'sample')).toBe('Calm day in the sample wallet')
    expect(moodLineOf([fine], 'popular')).toBe('Calm day in the popular coins')
  })

  it('names the mix when a bright sky hides pets in trouble', () => {
    const many = [happy, happy, happy, happy, happy, weak].map((state, index) => ({
      ...state,
      address: String(index)
    }))

    expect(moodLineOf(many, 'owner')).toBe('Mostly sunny in your wallet, 1 unwell')

    const two = [...many, { ...weak, address: 'second' }]

    expect(moodLineOf(two, 'owner')).toBe('Mostly sunny in your wallet, 2 unwell')
  })

  it('calls a cloudy sky with happy pets in it a mixed day', () => {
    expect(moodLineOf([happy, weak], 'other')).toBe('Mixed day in this wallet')
  })

  it('handles wallets with only ghosts or nothing at all', () => {
    expect(moodLineOf([ghost], 'owner')).toBe('Only ghosts in your wallet')
    expect(moodLineOf([], 'other')).toBe('Nobody lives in this wallet yet')
    expect(moodLineOf([ghost], 'owner', { checking: true })).toBe('Still checking your wallet')
    expect(moodLineOf([fine], 'other', { checking: true })).toBe('Calm day in this wallet')
  })

  it('gets stormy when everything is crashing', () => {
    const crashing = stateOf({ address: 'x', mood: 'devastated' })

    expect(moodLineOf([crashing], 'other')).toBe('Stormy day in this wallet')
  })
})

describe('chartOf', () => {
  const points = [
    { t: 0, close: 1 },
    { t: 50, close: 3 },
    { t: 100, close: 2 }
  ]

  it('fits the prices into the box', () => {
    const chart = chartOf(points, { width: 100, height: 50, pad: 5 })

    expect(chart.line).toBe('M0 45 L50 5 L100 25')
    expect(chart.area).toBe('M0 45 L50 5 L100 25 L100 50 L0 50 Z')
    expect(chart.change).toBe(100)
    expect(chart.end).toEqual({ x: 100, y: 25 })
  })

  it('draws a flat price through the middle', () => {
    const flat = chartOf([{ t: 0, close: 2 }, { t: 1, close: 2 }], { width: 10, height: 20 })

    expect(flat.line).toBe('M0 10 L10 10')
  })

  it('needs two usable points', () => {
    expect(chartOf([{ t: 0, close: 1 }, { t: 1, close: null }], { width: 1, height: 1 })).toBe(null)
    expect(chartOf(null, { width: 1, height: 1 })).toBe(null)
  })
})

describe('readLines', () => {
  it('reads objects split across chunks', async () => {
    const encoder = new TextEncoder()
    const parts = ['{"a":1}\n{"b"', ':2}\n', '{"c":3}']
    const body = new ReadableStream({
      start: (controller) => {
        parts.forEach((part) => controller.enqueue(encoder.encode(part)))
        controller.close()
      }
    })

    const seen = []
    await readLines(new Response(body), (line) => seen.push(line))

    expect(seen).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }])
  })
})

describe('agoText', () => {
  it('says just now, then minutes', () => {
    expect(agoText(0, 30_000)).toBe('just now')
    expect(agoText(0, 3 * MINUTE)).toMatch(/ago$/)
    expect(agoText(null, 1)).toBe(null)
  })
})

describe('demo', () => {
  it('builds a sample habitat with no network', () => {
    const habitat = demoHabitat()

    expect(habitat.pets.length).toBeGreaterThan(3)
    expect(habitat.ghosts.length).toBeGreaterThan(0)
    expect(habitat.plan).toBe('sample')
  })

  it('draws the same chart every time, ending at the price', () => {
    const card = DEMO_CARDS.healthyLarge
    const first = demoChart(card, '24h')

    expect(demoChart(card, '24h')).toEqual(first)
    expect(first.at(-1).close).toBe(card.facts.priceUsd)
  })

  it('gives sample pets different colours', () => {
    const palettes = Object.values(DEMO_CARDS).map((card) => String(card.state.palette))

    expect(new Set(palettes).size).toBeGreaterThan(3)
    expect(PETS.healthyLarge).toBeTruthy()
  })
})

describe('callingTitle', () => {
  it('counts the pets that need you', () => {
    expect(callingTitle(1)).toBe('1 pet needs you · Longtails')
    expect(callingTitle(3)).toBe('3 pets need you · Longtails')
  })
})

describe('plainMessage', () => {
  it('keeps words from our own server and hides raw browser errors', () => {
    const fromServer = serverError('Coingecko did not answer.')

    expect(plainMessage(fromServer, 'Plain')).toBe('Coingecko did not answer.')
    expect(plainMessage(new TypeError('Failed to fetch'), 'Plain')).toBe('Plain')
    expect(plainMessage(new SyntaxError('Unexpected token <'), 'Plain')).toBe('Plain')
    expect(plainMessage(serverError(''), 'Plain')).toBe('Plain')
  })
})

describe('firstReasonOf', () => {
  it('gives the same reason the pop-out order uses', () => {
    const unwell = stateOf({ address: 'a', health: 50 })
    const packing = stateOf({ address: 'a', conditions: ['packing'] })
    const fine = stateOf({ address: 'a' })

    expect(firstReasonOf(unwell)).toBe('First because its health is 50 / 100.')
    expect(firstReasonOf(packing)).toBe('First because a few wallets are selling a lot of it.')
    expect(firstReasonOf(fine))
      .toBe('First because nothing needs a look, so the biggest bag goes first.')
  })
})
