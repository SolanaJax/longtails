import { describe, expect, it } from 'vitest'
import { createCache, createTokenCache, makeRoom } from '@/app/lib/coingecko/cache'

describe('makeRoom', () => {
  it('drops expired entries first, then the oldest', () => {
    const entries = new Map([
      ['old', { expiresAt: 100 }],
      ['gone', { expiresAt: 1 }],
      ['new', { expiresAt: 100 }]
    ])

    makeRoom(entries, 2, 50)
    expect([...entries.keys()]).toEqual(['old', 'new'])

    makeRoom(entries, 1, 50)
    expect([...entries.keys()]).toEqual(['new'])
  })
})

describe('createCache', () => {
  it('never holds more than its cap, even when nothing expired', async () => {
    const cache = createCache({ maxEntries: 3 })

    for (let index = 0; index < 10; index += 1) {
      await cache.remember(`key${ index }`, 60_000, () => index)
    }

    expect(cache.size()).toBeLessThanOrEqual(3)
    expect(await cache.remember('key9', 60_000, () => 'again')).toBe(9)
  })
})

describe('createTokenCache', () => {
  const loadBatch = async (keys) => new Map(keys.map((key) => [key, key.toUpperCase()]))

  it('stays under its cap and still answers every key asked for', async () => {
    const cache = createTokenCache({ maxEntries: 4 })
    const options = { batchSize: 2, ttlMs: 60_000, loadBatch }

    await cache.getMany(['a', 'b', 'c'], options)
    const found = await cache.getMany(['c', 'd', 'e'], options)

    expect([...found.values()]).toEqual(['C', 'D', 'E'])
    expect(cache.size()).toBeLessThanOrEqual(4)
  })

  it('forgets a failed batch so the next call asks again', async () => {
    const cache = createTokenCache()
    let calls = 0
    const flaky = async (keys) => {
      calls += 1
      if (calls === 1) throw new Error('429')

      return loadBatch(keys)
    }

    const options = { batchSize: 30, ttlMs: 60_000, loadBatch: flaky }

    expect((await cache.getMany(['a'], options)).size).toBe(0)
    expect((await cache.getMany(['a'], options)).get('a')).toBe('A')
  })
})

it('requests duplicate tokens only once and keeps its bound even for a large batch', async () => {
  const cache = createTokenCache({ maxEntries: 2 })
  const requested = []
  const loadBatch = async (keys) => {
    requested.push(...keys)

    return new Map(keys.map((key) => [key, key]))
  }

  const found = await cache.getMany(['a', 'b', 'a', 'c'], { batchSize: 2, ttlMs: 1000, loadBatch })
  expect([...found.keys()]).toEqual(['a', 'b', 'c'])
  expect(requested).toEqual(['a', 'b', 'c'])
  expect(cache.size()).toBe(2)
})
