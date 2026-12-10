import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { historyOf, recordSnapshots, resetHistory } from '@/app/lib/history'
import { cacheFile, isMemoryOnly, resetStore } from '@/app/lib/history/store'

const HOUR_MS = 3_600_000
const START = Date.parse('2026-12-04T00:00:00Z')
const root = mkdtempSync(path.join(tmpdir(), 'longtails-history-'))

let dir

const snapshot = (address, t, liquidityUsd, extra = {}) => ({
  address,
  fetchedAt: t,
  liquidityUsd,
  priceUsd: 1,
  holders: { count: 100, top10Percent: null },
  ...extra
})

beforeEach(() => {
  dir = mkdtempSync(path.join(root, 'run-'))
  vi.stubEnv('LONGTAILS_CACHE_DIR', dir)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(START)
  resetHistory()
  resetStore()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('history', () => {
  it('records readings oldest first and keeps them in the file', async () => {
    await recordSnapshots([snapshot('A', START, 1000)])
    vi.setSystemTime(START + HOUR_MS)
    await recordSnapshots([snapshot('A', START + HOUR_MS, 800)])

    expect(await historyOf('A')).toEqual([
      { t: START, liquidityUsd: 1000, liquidityFrom: 'token', holdersCount: 100, priceUsd: 1 },
      {
        t: START + HOUR_MS,
        liquidityUsd: 800,
        liquidityFrom: 'token',
        holdersCount: 100,
        priceUsd: 1
      }
    ])

    const saved = JSON.parse(readFileSync(path.join(dir, 'history.json'), 'utf8'))
    expect(saved.A).toHaveLength(2)

    resetHistory()
    expect(await historyOf('A')).toHaveLength(2)
  })

  it('says when a reading\'s liquidity came from the pools that look real', async () => {
    const fromPools = { ...snapshot('A', START, 50), liquidityPools: { counted: [], leftOut: [] } }

    await recordSnapshots([fromPools])

    expect((await historyOf('A'))[0].liquidityFrom).toBe('pools')
  })

  it('keeps the 5 minute gap per kind, so the pools reading follows the total', async () => {
    const liquidityPools = { counted: [], leftOut: [] }

    await recordSnapshots([snapshot('A', START, 16e9)])
    await recordSnapshots([snapshot('A', START + 10_000, 50e6, { liquidityPools })])
    await recordSnapshots([snapshot('A', START + 20_000, 51e6, { liquidityPools })])

    const kinds = (await historyOf('A')).map((point) => point.liquidityFrom)

    expect(kinds).toEqual(['token', 'pools'])
  })

  it('skips readings closer than 5 minutes and readings with no data', async () => {
    await recordSnapshots([snapshot('A', START, 1000)])
    await recordSnapshots([snapshot('A', START + 60_000, 900)])

    const empty = {
      address: 'B',
      fetchedAt: START,
      liquidityUsd: null,
      priceUsd: null,
      holders: {}
    }

    await recordSnapshots([empty])

    expect(await historyOf('A')).toHaveLength(1)
    expect(await historyOf('B')).toEqual([])
  })

  it('drops readings older than 48 hours', async () => {
    await recordSnapshots([snapshot('A', START, 1000), snapshot('B', START, 5)])

    vi.setSystemTime(START + 47 * HOUR_MS)
    await recordSnapshots([snapshot('A', START + 47 * HOUR_MS, 500)])
    expect(await historyOf('A')).toHaveLength(2)

    vi.setSystemTime(START + 49 * HOUR_MS)
    await recordSnapshots([snapshot('A', START + 49 * HOUR_MS, 400)])

    expect((await historyOf('A')).map((point) => point.liquidityUsd)).toEqual([500, 400])
    expect(await historyOf('B')).toEqual([])

    const saved = JSON.parse(readFileSync(path.join(dir, 'history.json'), 'utf8'))
    expect(Object.keys(saved)).toEqual(['A'])
  })

  it('returns copies, ignores bad input and starts empty without a file', async () => {
    expect(await historyOf('missing')).toEqual([])

    await recordSnapshots([null, {}, snapshot('A', START, 10)])
    const [point] = await historyOf('A')
    point.liquidityUsd = 0

    expect((await historyOf('A'))[0].liquidityUsd).toBe(10)
  })
})

describe('the cache folder', () => {
  it('uses LONGTAILS_CACHE_DIR when it is set, else .cache in the app folder', () => {
    expect(cacheFile('history.json')).toBe(path.join(dir, 'history.json'))

    vi.stubEnv('LONGTAILS_CACHE_DIR', '')
    expect(cacheFile('history.json')).toBe(path.join(process.cwd(), '.cache', 'history.json'))
  })

  it('keeps working in memory when the folder cannot be written, and says so once', async () => {
    const blocker = path.join(dir, 'blocker')
    writeFileSync(blocker, 'not a folder')
    vi.stubEnv('LONGTAILS_CACHE_DIR', path.join(blocker, 'cache'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await recordSnapshots([snapshot('A', START, 1000)])
    vi.setSystemTime(START + HOUR_MS)
    await recordSnapshots([snapshot('A', START + HOUR_MS, 900)])

    expect(await historyOf('A')).toHaveLength(2)
    expect(isMemoryOnly()).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(existsSync(path.join(blocker, 'cache'))).toBe(false)
  })
})

describe('history size', () => {
  it('keeps the tokens recorded most recently when there are too many', async () => {
    const many = Array.from({ length: 650 }, (_, index) => snapshot(`T${ index }`, START, 10))
    await recordSnapshots(many)

    expect(await historyOf('T0')).toEqual([])
    expect(await historyOf('T649')).toHaveLength(1)
  })
})
