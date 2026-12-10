import { describe, expect, it } from 'vitest'
import { DAY } from '@/app/lib/format'
import { FIXTURE_NOW } from '@/app/lib/pet/fixtures'
import { stageOf } from '@/app/lib/pet/engine/stage'
import { seedOf } from '@/app/lib/pet/engine/seed'

const now = FIXTURE_NOW
const heldFor = (ms) => ({ acquiredAt: now - ms })

describe('stage from hold time', () => {
  it.each([
    [0, 'egg'],
    [DAY - 1, 'egg'],
    [DAY, 'baby'],
    [7 * DAY - 1, 'baby'],
    [7 * DAY, 'kid'],
    [30 * DAY - 1, 'kid'],
    [30 * DAY, 'adult'],
    [180 * DAY - 1, 'adult'],
    [180 * DAY, 'elder'],
    [2000 * DAY, 'elder']
  ])('held for %s ms is %s', (ms, stage) => {
    expect(stageOf({ holding: heldFor(ms), now })).toBe(stage)
  })

  it('is an egg when bought in the future', () => {
    expect(stageOf({ holding: heldFor(-DAY), now })).toBe('egg')
  })

  it('is an adult while the purchase date is unknown or still loading', () => {
    const loading = { acquiredAt: null, acquiredAtStatus: 'loading' }
    const unknown = { acquiredAt: null, acquiredAtStatus: 'unknown' }

    expect(stageOf({ holding: loading, now })).toBe('adult')
    expect(stageOf({ holding: unknown, now })).toBe('adult')
    expect(stageOf({ holding: { acquiredAt: null }, now })).toBe('adult')
  })

  it('is never an egg just because this device saw it today', () => {
    const holding = { acquiredAt: null }

    expect(stageOf({ holding, firstSeenAt: now, now })).toBe('adult')
    expect(stageOf({ holding, firstSeenAt: now - 10 * DAY, now })).toBe('adult')
  })

  it('becomes an elder once this device has seen it for 180 days', () => {
    expect(stageOf({ holding: null, firstSeenAt: now - 180 * DAY + 1, now })).toBe('adult')
    expect(stageOf({ holding: null, firstSeenAt: now - 200 * DAY, now })).toBe('elder')
  })

  it('prefers the purchase date over the first sighting', () => {
    expect(stageOf({ holding: heldFor(DAY), firstSeenAt: now - 200 * DAY, now })).toBe('baby')
    expect(stageOf({ holding: heldFor(0), firstSeenAt: now - 200 * DAY, now })).toBe('egg')
  })

  it('is an adult with no dates at all', () => {
    expect(stageOf({ holding: null, now })).toBe('adult')
    expect(stageOf({ holding: { acquiredAt: NaN }, firstSeenAt: undefined, now })).toBe('adult')
  })
})

describe('seed', () => {
  it('is stable for an address', () => {
    const address = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

    expect(seedOf(address)).toBe(seedOf(address))
  })

  it('is an unsigned 32-bit number', () => {
    const seed = seedOf('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN')

    expect(Number.isInteger(seed)).toBe(true)
    expect(seed).toBeGreaterThanOrEqual(0)
    expect(seed).toBeLessThan(2 ** 32)
  })

  it('differs between addresses', () => {
    expect(seedOf('aaaa')).not.toBe(seedOf('aaab'))
  })

  it('handles a missing address', () => {
    expect(seedOf(null)).toBe(seedOf(''))
  })
})
