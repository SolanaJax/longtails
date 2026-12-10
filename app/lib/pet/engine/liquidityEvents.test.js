import { describe, expect, it } from 'vitest'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { parseLiquidityEvents } from '@/app/lib/coingecko/parse'
import { HOUR } from '@/app/lib/format'
import { derivePetState } from '@/app/lib/pet/engine'
import {
  liquidityMovesDisplayOf,
  liquidityMovesOf,
  liquidityMovesVerdictOf,
  liquidityMovesWordsOf
} from '@/app/lib/pet/engine/liquidityEvents'
import { FIXTURE_NOW, makeHolding, makeSnapshot } from '@/app/lib/pet/fixtures'

const NOW = FIXTURE_NOW
const POOL = 'HpHVgYFGpr7oH5v3w8DEJP2GiyRAyWa4xe77T51LNd9E'

const add = (usd, hoursAgo = 1) => ({ kind: 'add', usd, at: NOW - hoursAgo * HOUR })
const remove = (usd, hoursAgo = 1) => ({ kind: 'remove', usd, at: NOW - hoursAgo * HOUR })

const dataOf = (events, poolUsd = 195_000) => ({ pool: POOL, poolUsd, events })

const rowOf = (events, poolUsd) => {
  const moves = liquidityMovesOf(dataOf(events, poolUsd), NOW)
  const verdict = liquidityMovesVerdictOf(moves)

  return {
    moves,
    verdict,
    words: liquidityMovesWordsOf(moves, verdict),
    display: liquidityMovesDisplayOf(moves)
  }
}

// The real pool on 2026-12-10: four adds and one removal in the last day.
const REAL_DAY = [add(60_000, 2), add(50_000, 3), remove(51_000, 4), add(33_000, 5), add(45_000, 6)]

describe('the last 24 hours of a pool', () => {
  it('says nothing moved when there are no events', () => {
    const { moves, verdict, words, display } = rowOf([])

    expect(moves).toEqual({ takenUsd: 0, takes: 0, putUsd: 0, puts: 0, takenShare: 0 })
    expect(verdict).toBe('good')
    expect(display).toBe('Nothing moved')
    expect(words).toBe(
      'Nobody put money into or took money out of its main pool in the last 24 hours.'
    )
  })

  it('is calm when money only came in', () => {
    const { moves, verdict, words, display } = rowOf([add(60_000), add(40_000, 20)])

    expect(moves).toMatchObject({ putUsd: 100_000, puts: 2, takes: 0 })
    expect(verdict).toBe('good')
    expect(display).toBe('$100K in')
    expect(words).toBe(
      '$100K was put into its main pool in the last 24 hours, and nothing was taken out.'
    )
  })

  it('sums the real day: one removal of about a fifth of the pool, more put in', () => {
    const { moves, verdict, words } = rowOf(REAL_DAY)

    expect(moves).toMatchObject({ takenUsd: 51_000, takes: 1, putUsd: 188_000, puts: 4 })
    expect(moves.takenShare).toBeCloseTo(51_000 / 246_000 * 100)
    expect(verdict).toBe('watch')
    expect(words).toBe('$51K was taken out of its main pool in the last 24 hours in 1 go, ' +
      'about 21% of the pool. $188K was put in.')
  })

  it('is bad when half the pool left in one go and less came back', () => {
    const { verdict, words } = rowOf([remove(150_000), add(10_000)], 100_000)

    expect(verdict).toBe('bad')
    expect(words).toMatch(/^\$150K was taken out .* in 1 go, about 60% of the pool\. \$10K was/)
    expect(words).toMatch(/much harder to sell\.$/)
  })

  it('only watches half the pool leaving when more came in', () => {
    expect(rowOf([remove(150_000), add(200_000)], 100_000).verdict).toBe('watch')
  })

  it('adds up many small removals', () => {
    const small = Array.from({ length: 12 }, (_, index) => remove(1_000, index + 1))
    const { moves, verdict, words, display } = rowOf(small, 50_000)

    expect(moves).toMatchObject({ takenUsd: 12_000, takes: 12 })
    expect(display).toBe('$12K out')
    expect(verdict).toBe('watch')
    expect(words).toMatch(/in 12 goes, about 19% of the pool\. Nothing was put in\.$/)
  })

  it('is calm for a small removal', () => {
    expect(rowOf([remove(5_000)]).verdict).toBe('good')
  })

  it('leaves out events older than 24 hours and in the future', () => {
    const { moves } = rowOf([remove(90_000, 25), add(5_000, 30), remove(1_000, -2), add(2_000)])

    expect(moves).toMatchObject({ takenUsd: 0, takes: 0, putUsd: 2_000, puts: 1 })
  })

  it('leaves out events whose numbers do not read', () => {
    const bad = [
      { kind: 'remove', usd: Number.NaN, at: NOW - HOUR },
      { kind: 'remove', usd: -5, at: NOW - HOUR },
      { kind: 'burn', usd: 9_000, at: NOW - HOUR },
      { kind: 'remove', usd: 9_000, at: null },
      null,
      remove(1_000)
    ]

    expect(rowOf(bad).moves).toMatchObject({ takenUsd: 1_000, takes: 1 })
    expect(liquidityMovesOf(null, NOW)).toBeNull()
    expect(liquidityMovesOf({ events: 'x' }, NOW)).toBeNull()
  })

  it('watches money taken out of a pool of unknown size when more left than came', () => {
    const { moves, verdict, words } = rowOf([remove(5_000)], null)

    expect(moves.takenShare).toBeNull()
    expect(verdict).toBe('watch')
    expect(words).toBe('$5K was taken out of its main pool in the last 24 hours in 1 go. ' +
      'Nothing was put in.')
  })
})

describe('reading the call', () => {
  it('keeps kind, value and time, and drops what does not read', () => {
    const item = (kind, usd, time) => ({
      attributes: { kind, volume_in_usd: usd, block_timestamp: time }
    })

    const body = {
      data: [
        item('remove', '51234.5', '2026-12-10T08:00:00Z'),
        item('add', 'abc', '2026-12-10T08:00:00Z'),
        item('add', '100', 'not a time'),
        item('swap', '100', '2026-12-10T08:00:00Z')
      ]
    }

    expect(parseLiquidityEvents(body)).toEqual([
      { kind: 'remove', usd: 51_234.5, at: Date.parse('2026-12-10T08:00:00Z') }
    ])

    expect(parseLiquidityEvents(null)).toEqual([])
  })
})

describe('the check-up row', () => {
  const source = { endpoint: ENDPOINTS.liquidityEvents, fetchedAt: NOW }
  const holding = makeHolding({ address: 'x', amount: 1, valueUsd: 100, heldFor: 0 })

  const vitalsFor = (overrides) => {
    const snapshot = makeSnapshot(overrides)

    return derivePetState({ snapshot, holding, history: [], now: NOW }).vitals
  }

  const rowFor = (overrides) => {
    return vitalsFor(overrides).find((vital) => vital.key === 'liquidityEvents') ?? null
  }

  it('shows the sums after the liquidity rows, with the call as its source', () => {
    const sources = { ...makeSnapshot().sources, liquidityEvents: source }
    const overrides = { liquidityEvents: dataOf(REAL_DAY), sources }
    const keys = vitalsFor(overrides).map((vital) => vital.key)
    const row = rowFor(overrides)

    expect(row).toMatchObject({
      label: 'Liquidity in and out',
      display: '$51K out, $188K in',
      verdict: 'watch',
      source: { endpoint: '/onchain/networks/solana/pools/{pool}/liquidity_events' }
    })

    expect(row.workedOut).toMatch(/adding up the last 24 hours/)
    expect(keys.indexOf('liquidityEvents')).toBe(keys.indexOf('liquidityChange') + 1)
  })

  it('is left out when the call was not made or did not answer', () => {
    expect(rowFor({})).toBeNull()
    expect(rowFor({ liquidityEvents: dataOf(REAL_DAY) })).toBeNull()
  })
})
