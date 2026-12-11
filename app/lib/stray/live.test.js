import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchCoin, fetchSmallCoins } from '@/app/lib/coingecko/endpoints'
import { buildTokenView } from '@/app/lib/habitat'
import { resetStray, strayOf } from '@/app/lib/stray/live'
import { strayOrderOf } from '@/app/lib/stray/pick'

vi.mock('@/app/lib/coingecko/endpoints', () => ({ fetchCoin: vi.fn(), fetchSmallCoins: vi.fn() }))
vi.mock('@/app/lib/habitat', () => ({ buildTokenView: vi.fn() }))

const DAY = '2026-12-11'
const FETCHED_AT = Date.parse('2026-12-11T12:00:00Z')

const rowOf = (id) => ({
  id,
  symbol: id.slice(0, 3),
  name: id,
  market_cap: 2_000_000,
  total_volume: 500_000,
  price_change_percentage_24h: 4
})

const ROWS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'].map(rowOf)
const ORDER = strayOrderOf(ROWS, DAY).map((row) => row.id)

const mintOf = (id) => `mint-${ id }`

const coinPageOf = (id, born = 'solana') => ({
  body: { id, asset_platform_id: born, platforms: { solana: mintOf(id) }, categories: [] }
})

const stateOf = (address, changes = {}) => ({
  address,
  symbol: 'PET',
  stage: 'adult',
  hasPool: true,
  health: 60,
  vitals: [],
  ...changes
})

// What the token page's builder sends: the quick pet first, then the full one.
const sendsPets = (stateFor = stateOf) => {
  buildTokenView.mockImplementation(async ({ address, onPhase }) => {
    await onPhase({ phase: 'quick', card: { state: stateFor(address, { quick: true }) } })
    await onPhase({ phase: 'full', card: { state: stateFor(address) } })
  })
}

const listAnswers = (rows = ROWS) => {
  fetchSmallCoins.mockResolvedValue({ body: rows, fetchedAt: FETCHED_AT })
}

beforeEach(() => {
  vi.clearAllMocks()
  resetStray()
  listAnswers()
  fetchCoin.mockImplementation(async (id) => coinPageOf(id))
  sendsPets()
})

describe('strayOf', () => {
  it('gives the first coin of the day\'s order, with its numbers and its full pet', async () => {
    const stray = await strayOf(DAY)
    const [first] = ORDER

    expect(stray).toMatchObject({
      day: DAY,
      mint: mintOf(first),
      coinId: first,
      marketCapUsd: 2_000_000,
      volume24hUsd: 500_000,
      change24h: 4,
      source: { endpoints: ['/coins/megafilter', '/coins/{id}'], fetchedAt: FETCHED_AT }
    })

    expect(stray.state).toEqual(stateOf(mintOf(first)))
    expect(fetchCoin).toHaveBeenCalledTimes(1)
  })

  it('skips a coin born on another chain and one the app cannot show', async () => {
    const [first, second, third] = ORDER

    fetchCoin.mockImplementation(async (id) => coinPageOf(id, id === first ? 'ethereum' : 'solana'))
    sendsPets((address, changes) => {
      return stateOf(address, { ...changes, hasPool: address !== mintOf(second) })
    })

    const stray = await strayOf(DAY)

    expect(stray.coinId).toBe(third)
  })

  it('skips an egg, a ghost and a token CoinGecko does not list', async () => {
    const [first, second, third, fourth] = ORDER
    const stages = { [mintOf(first)]: 'egg', [mintOf(second)]: 'ghost' }

    buildTokenView.mockImplementation(async ({ address, onPhase }) => {
      const listed = address !== mintOf(third)
      const state = stateOf(address, { stage: stages[address] ?? 'adult' })

      await onPhase({ phase: 'full', card: { listed, state } })
    })

    const stray = await strayOf(DAY)

    expect(stray.coinId).toBe(fourth)
  })

  it('keeps the day\'s pick when the list changes, and reads its numbers again', async () => {
    const first = await strayOf(DAY)
    const others = ROWS.filter((row) => row.id !== first.coinId)

    listAnswers([{ ...rowOf(first.coinId), market_cap: 3_000_000 }, rowOf('zulu')])
    const later = await strayOf(DAY)

    listAnswers([rowOf('zulu'), ...others])
    const gone = await strayOf(DAY)

    expect(later.coinId).toBe(first.coinId)
    expect(later.marketCapUsd).toBe(3_000_000)
    expect(gone.coinId).toBe(first.coinId)
    expect(gone.marketCapUsd).toBe(3_000_000)
  })

  it('is null when the filter does not answer, and never makes a coin up', async () => {
    fetchSmallCoins.mockRejectedValue(new Error('Not available on the public plan'))

    expect(await strayOf(DAY)).toBeNull()
    expect(fetchCoin).not.toHaveBeenCalled()
  })

  it('gives up after six tries', async () => {
    fetchCoin.mockImplementation(async (id) => coinPageOf(id, 'ethereum'))

    expect(await strayOf(DAY)).toBeNull()
    expect(fetchCoin).toHaveBeenCalledTimes(6)
  })

  it('is null when the pet\'s builder fails', async () => {
    buildTokenView.mockRejectedValue(new Error('down'))

    expect(await strayOf(DAY)).toBeNull()
  })
})
