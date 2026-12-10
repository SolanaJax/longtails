import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAddress } from '@/app/lib/solana/testAddresses'

// The route with the real burn proof and a stubbed data layer and builder: what reaches the
// builder is exactly what would be burned.
const { deadHoldingsOf, buildLayToRestTransaction } = vi.hoisted(() => ({
  deadHoldingsOf: vi.fn(),
  buildLayToRestTransaction: vi.fn()
}))

vi.mock('@/app/lib/habitat', () => ({ deadHoldingsOf }))

vi.mock('@/app/lib/solana', async () => {
  const ghostProof = await import('@/app/lib/solana/ghostProof')
  const layToRest = await import('@/app/lib/solana/layToRest')
  const errors = await import('@/app/lib/solana/errors')

  return {
    burnProofProblemOf: ghostProof.burnProofProblemOf,
    checkedValueOf: ghostProof.checkedValueOf,
    emptyPlanOf: layToRest.emptyPlanOf,
    isPlainError: errors.isPlainError,
    buildLayToRestTransaction
  }
})

const { POST } = await import('@/app/api/lay-to-rest/route')
const { plainError } = await import('@/app/lib/solana/errors')

const OWNER = fakeAddress(1)
const SOURCE = { endpoint: '/onchain/networks/solana/tokens/multi', fetchedAt: 1 }
const QUIET = {
  volumeUsd: { h1: 0, h24: 0 },
  txns: { h1: { buys: 0, sells: 0 }, h24: { buys: 0, sells: 0 } }
}

// Shaped like deadHoldingsOf: the holding valued from a real price (or null), and its snapshot
const ghostOf = (seed, { valueUsd = null, ...snapshot } = {}) => ({
  holding: { address: fakeAddress(seed), tokenAccount: fakeAddress(seed + 100), valueUsd },
  snapshot: {
    address: fakeAddress(seed),
    symbol: `T${ seed }`,
    liquidityUsd: 0,
    topPoolAddress: null,
    answered: [SOURCE.endpoint],
    listed: true,
    sources: { topPoolAddress: SOURCE },
    ...QUIET,
    ...snapshot
  }
})

const noPool = ghostOf(10)
const drainedCheap = ghostOf(11, { liquidityUsd: 120, topPoolAddress: 'pool', valueUsd: 0.2 })
const tinyNoPrice = ghostOf(12, { liquidityUsd: 0.3 })
const noPrice = ghostOf(13, { liquidityUsd: 490 })
const tooRich = ghostOf(14, { liquidityUsd: 120, topPoolAddress: 'pool', valueUsd: 3 })
const unclear = ghostOf(15, { sources: {} })

let visitor = 0

const post = async (body) => {
  visitor += 1

  const response = await POST(new Request('http://local/api/lay-to-rest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${ visitor }` },
    body: JSON.stringify(body)
  }))

  return { status: response.status, body: await response.json() }
}

const builtHoldings = () => buildLayToRestTransaction.mock.calls[0][0].holdings

const planOf = ({ holdings }) => ({
  transactions: [],
  skipped: [],
  rentLamports: '0',
  holdingsSeen: holdings.length
})

beforeEach(() => {
  deadHoldingsOf.mockReset()
  buildLayToRestTransaction.mockReset()
  buildLayToRestTransaction.mockImplementation(async (input) => planOf(input))
})

describe('POST /api/lay-to-rest', () => {
  it('names the wanted tokens to the dead check, or none for all of them', async () => {
    deadHoldingsOf.mockResolvedValue([noPool])

    await post({ owner: OWNER, mints: [noPool.holding.address] })
    await post({ owner: OWNER })

    expect(deadHoldingsOf.mock.calls).toEqual([
      [OWNER, { mints: [noPool.holding.address], timeoutMs: 15_000 }],
      [OWNER, { mints: null, timeoutMs: 15_000 }]
    ])
  })

  it('only passes proven ghosts to the builder, each with the value the rule checked', async () => {
    deadHoldingsOf.mockResolvedValue([noPool, drainedCheap, tinyNoPrice, noPrice, tooRich, unclear])

    const { status, body } = await post({ owner: OWNER })

    expect(status).toBe(200)
    expect(builtHoldings()).toEqual([
      { ...noPool.holding, valueUsd: 0 },
      { ...drainedCheap.holding, valueUsd: 0.2 },
      { ...tinyNoPrice.holding, valueUsd: 0.3 }
    ])

    expect(body.skipped.map((item) => [item.mint, item.reason])).toEqual([
      [noPrice.holding.address, expect.stringContaining('no price for this token')],
      [tooRich.holding.address, expect.stringContaining('Sell it instead')],
      [unclear.holding.address, expect.stringContaining('clear answer')]
    ])
  })

  it('never burns a token Coingecko does not know, like a pool share token', async () => {
    const poolShare = ghostOf(16, { listed: false })
    const noAnswer = ghostOf(17, { listed: null })
    const { listed, ...oldShape } = ghostOf(18).snapshot
    const beforeTheField = { holding: ghostOf(18).holding, snapshot: oldShape }
    deadHoldingsOf.mockResolvedValue([poolShare, noAnswer, beforeTheField, noPool])

    const { body } = await post({ owner: OWNER })

    expect(listed).toBe(true)
    expect(builtHoldings().map((item) => item.address)).toEqual([noPool.holding.address])
    expect(body.skipped.map((item) => item.reason)).toEqual([
      expect.stringContaining('does not know this token'),
      expect.stringContaining('does not know this token'),
      expect.stringContaining('does not know this token')
    ])
  })

  it('never builds anything when no ghost is proven', async () => {
    deadHoldingsOf.mockResolvedValue([noPrice, unclear])

    const { status, body } = await post({ owner: OWNER })

    expect(status).toBe(200)
    expect(buildLayToRestTransaction).not.toHaveBeenCalled()
    expect(body.transactions).toEqual([])
    expect(body.skipped).toHaveLength(2)
  })

  it('never adds a ghost the browser did not pick, even if the check returns it', async () => {
    deadHoldingsOf.mockResolvedValue([noPool, drainedCheap])

    await post({ owner: OWNER, mints: [drainedCheap.holding.address] })

    expect(builtHoldings().map((item) => item.address)).toEqual([drainedCheap.holding.address])
  })

  it('takes at most 40 ghosts per run and says when more are left', async () => {
    const many = Array.from({ length: 45 }, (_, index) => ghostOf(index + 20))
    deadHoldingsOf.mockResolvedValue(many)

    const { body } = await post({ owner: OWNER })

    expect(builtHoldings()).toHaveLength(40)
    expect(body).toMatchObject({ perRun: 40, more: true })

    deadHoldingsOf.mockResolvedValue(many.slice(0, 40))
    expect((await post({ owner: OWNER })).body.more).toBe(false)
  })

  it('gives the 40 slots to ghosts that pass the proof before the ones that fail it', async () => {
    const failing = Array.from({ length: 40 }, (_, index) => ghostOf(index + 100, {
      liquidityUsd: 120,
      topPoolAddress: 'pool',
      valueUsd: 3
    }))

    const passing = Array.from({ length: 5 }, (_, index) => ghostOf(index + 200))
    deadHoldingsOf.mockResolvedValue([...failing, ...passing])

    const { body } = await post({ owner: OWNER })

    expect(builtHoldings().map((item) => item.address))
      .toEqual(passing.map((ghost) => ghost.holding.address))

    expect(body.skipped).toHaveLength(35)
    expect(body.skipped.every((item) => item.reason.includes('Sell it instead'))).toBe(true)
    expect(Object.keys(body.tokens)).toHaveLength(40)
    expect(body.more).toBe(false)
  })

  it('says more are left only when a ghost that passes the proof was left out', async () => {
    const passing = Array.from({ length: 41 }, (_, index) => ghostOf(index + 300))
    deadHoldingsOf.mockResolvedValue([tooRich, ...passing])

    const { body } = await post({ owner: OWNER })

    expect(builtHoldings()).toHaveLength(40)
    expect(body.skipped).toEqual([])
    expect(body.more).toBe(true)
  })

  it('says it ran out of time, not that there are no ghosts, when the check timed out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    deadHoldingsOf.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 15_000)

      return []
    })

    const slow = await post({ owner: OWNER })
    vi.useRealTimers()

    expect(slow).toEqual({
      status: 503,
      body: { error: 'We could not check this wallet in time. Try again in a minute.' }
    })

    deadHoldingsOf.mockResolvedValue([])
    expect((await post({ owner: OWNER })).body.error).toBe(
      'We found no ghosts in this wallet to lay to rest.'
    )
  })

  it('answers plainly when there is nothing to do or something fails', async () => {
    deadHoldingsOf.mockResolvedValue([])
    expect((await post({ owner: OWNER })).status).toBe(404)

    deadHoldingsOf.mockRejectedValue(new Error('https://rpc.example/key failed'))
    expect(await post({ owner: OWNER })).toEqual({
      status: 502,
      body: { error: 'Something went wrong on our side. Please try again in a minute.' }
    })

    deadHoldingsOf.mockResolvedValue([noPool])
    buildLayToRestTransaction.mockRejectedValue(plainError('We could not double check.'))
    expect(await post({ owner: OWNER })).toEqual({
      status: 400,
      body: { error: 'We could not double check.' }
    })

    expect((await post({ owner: 'nope' })).status).toBe(400)
    expect((await post({ owner: OWNER, mints: ['nope'] })).status).toBe(400)
  })
})
