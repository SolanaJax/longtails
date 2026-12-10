import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetClient } from '@/app/lib/coingecko/client'
import { PRIORITY } from '@/app/lib/coingecko/queue'
import { fixture, mockFetch, ok } from '@/app/lib/coingecko/fixtures'
import { acquiredAtOf, resetAcquired } from '@/app/lib/holdings/acquired'
import {
  bowlUsdOf,
  fillValues,
  getHoldings,
  isWalletAddress,
  readHoldings,
  resetHoldings
} from '@/app/lib/holdings'
import {
  TOKEN_PROGRAMS,
  WSOL,
  capToLiquidity,
  holdingsFromAccounts,
  holdingsFromBalances,
  withNativeSol
} from '@/app/lib/holdings/parse'
import { rpcCall, resetRpc } from '@/app/lib/holdings/rpc'

const WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const DEAD = 'Dead111111111111111111111111111111111111111'
const NFT = 'Nft1111111111111111111111111111111111111111'
const NOW = Date.parse('2026-12-04T18:10:00Z')

const cacheDir = mkdtempSync(path.join(tmpdir(), 'longtails-holdings-'))

const account = ({ pubkey, mint, amount, decimals, program = 'spl-token' }) => ({
  pubkey,
  account: {
    data: {
      program,
      parsed: {
        info: {
          mint,
          owner: WALLET,
          tokenAmount: { amount: '0', decimals, uiAmount: amount, uiAmountString: String(amount) }
        }
      }
    }
  }
})

const classicAccounts = [
  account({ pubkey: 'AccBonk1', mint: BONK, amount: 1_000_000, decimals: 5 }),
  account({ pubkey: 'AccBonk2', mint: BONK, amount: 500_000, decimals: 5 }),
  account({ pubkey: 'AccDead', mint: DEAD, amount: 0, decimals: 6 }),
  account({ pubkey: 'AccNft', mint: NFT, amount: 1, decimals: 0 })
]

const token2022Accounts = [
  account({ pubkey: 'AccUsdc', mint: USDC, amount: 25, decimals: 6, program: 'spl-token-2022' })
]

const rpcRoutes = () => [
  {
    rpc: 'getTokenAccountsByOwner',
    respond: (url, init) => {
      const { programId } = JSON.parse(init.body).params[1]
      const value = programId === TOKEN_PROGRAMS.token
        ? classicAccounts
        : token2022Accounts

      return { status: 200, body: { result: { value } } }
    }
  },
  { rpc: 'getBalance', respond: ok({ result: { value: 2_500_000_000 } }) },
  { rpc: 'getSignaturesForAddress', respond: ok(fixture('rpc-signatures.json')) }
]

const BILLI = '37pz3aj8h2Ba59PipdxYu6G1UMreci3cXApXE31obHXF'
const MEME_LIFE = 'FMY5HjpXemw6pwRZQRQgdvwLorcYSyXEukVpLnM9pump'

const usePlan = (key, plan) => {
  vi.stubEnv('COINGECKO_API_KEY', key)
  vi.stubEnv('COINGECKO_API_PLAN', plan)
}

beforeEach(() => {
  resetClient({ gapMs: 0, backoffMs: 1 })
  resetRpc({ gapMs: 0 })
  resetAcquired()
  resetHoldings()
  vi.stubEnv('LONGTAILS_CACHE_DIR', mkdtempSync(path.join(cacheDir, 'run-')))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

afterAll(() => rmSync(cacheDir, { recursive: true, force: true }))

const isSignaturesCall = (call) => {
  const body = call.init?.body ?? ''

  return body.includes('getSignaturesForAddress')
}

describe('parsing', () => {
  it('reads real token accounts, keeps empty ones and skips NFTs', () => {
    const holdings = holdingsFromAccounts(fixture('rpc-token-accounts.json').result.value, 'token')

    expect(holdings).toHaveLength(4)
    expect(holdings.every((holding) => holding.decimals > 0)).toBe(true)
    expect(holdings.some((holding) => holding.amount === 0)).toBe(true)
    expect(holdings[0].tokenProgram).toBe('token')
    expect(holdings[0].tokenAccount).toBe('8bEuDbtVPQ9mD16iCiwcEvmkNMNUECrCin6tzkCKmrjs')
  })

  it('reads token-2022 accounts', () => {
    const accounts = fixture('rpc-token-accounts-2022.json').result.value
    const holdings = holdingsFromAccounts(accounts, 'token-2022')

    expect(holdings[0]).toMatchObject({
      address: 'mcDJJPLYuRVqfMYsdUnMK5bg1VEFi2jP97vXM6Tpump',
      amount: 100000000,
      tokenProgram: 'token-2022'
    })
  })

  it('adds native SOL under the wrapped SOL mint, merged with wrapped SOL', () => {
    const wrapped = holdingsFromAccounts([
      account({ pubkey: 'AccWsol', mint: WSOL, amount: 0.5, decimals: 9 })
    ], 'token')

    const [sol] = withNativeSol(wrapped, 1_500_000_000)

    expect(sol).toMatchObject({ address: WSOL, amount: 2, tokenAccount: null, tokenProgram: null })
    expect(withNativeSol([], 0)).toEqual([])
  })

  it('reads Coingecko balances, mapping native SOL and the raw balance', () => {
    const holdings = holdingsFromBalances(fixture('docs-wallet-balances.json'))

    expect(holdings).toHaveLength(2)
    expect(holdings[0]).toMatchObject({ address: WSOL, amount: 10, valueUsd: 630 })
    expect(holdings[1]).toMatchObject({ address: BONK, amount: 444000000, valueUsd: 870.24 })
  })

  it('checks wallet addresses', () => {
    expect(isWalletAddress(WALLET)).toBe(true)
    expect(isWalletAddress('not-a-wallet')).toBe(false)
    expect(isWalletAddress('0OIl0OIl0OIl0OIl0OIl0OIl0OIl0OIl')).toBe(false)
  })
})

describe('getHoldings on the keyless plan', () => {
  it('lists every fungible token with values, most valuable first', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      ...rpcRoutes(),
      { url: '/token_price/', respond: ok(fixture('simple-token-price.json')) }
    ])

    const holdings = await getHoldings(WALLET)

    expect(holdings.map((holding) => holding.address)).toEqual([WSOL, USDC, BONK, DEAD])

    const [sol, usdc, bonk, dead] = holdings
    expect(sol.amount).toBe(2.5)
    expect(sol.valueUsd).toBeCloseTo(2.5 * 63.268, 1)
    expect(usdc).toMatchObject({ tokenProgram: 'token-2022', tokenAccount: 'AccUsdc' })
    expect(bonk).toMatchObject({
      amount: 1_500_000,
      tokenAccount: 'AccBonk1',
      tokenProgram: 'token'
    })

    expect(bonk.valueUsd).toBeCloseTo(1_500_000 * 0.00000195898, 3)
    expect(dead).toMatchObject({ amount: 0, valueUsd: 0, acquiredAt: null })

    const created = fixture('rpc-signatures.json').result[0].blockTime * 1000
    expect(bonk.acquiredAt).toBe(created)

    const priceCall = calls.find((call) => call.url.includes('token_price'))
    expect(priceCall.url).not.toContain(DEAD)
    expect(calls.some((call) => call.url.includes('/wallets/'))).toBe(false)
  })

  it('caches the acquired date', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      ...rpcRoutes(),
      { url: '/simple/', respond: ok(fixture('simple-token-price.json')) }
    ])

    await getHoldings(WALLET)
    const first = calls.filter(isSignaturesCall)

    await getHoldings(WALLET)
    const second = calls.filter(isSignaturesCall)

    expect(first.length).toBeGreaterThan(0)
    expect(second.length).toBe(first.length)
  })

  it('skips the acquired date walk when asked', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      ...rpcRoutes(),
      { url: '/token_price/', respond: ok(fixture('simple-token-price.json')) }
    ])

    const holdings = await getHoldings(WALLET, { withAcquiredAt: false })
    const walked = calls.some(isSignaturesCall)

    expect(holdings).toHaveLength(4)
    expect(holdings.every((holding) => holding.acquiredAt === null)).toBe(true)
    expect(walked).toBe(false)
  })

  it('still lists holdings without values when pricing fails', async () => {
    usePlan('', '')
    mockFetch([...rpcRoutes(), { url: '/simple/', respond: () => ({ status: 500 }) }])

    const holdings = await getHoldings(WALLET)
    const bonk = holdings.find((holding) => holding.address === BONK)

    expect(holdings).toHaveLength(4)
    expect(bonk.valueUsd).toBeNull()
  })

  it('throws for a bad address or when no source answers', async () => {
    usePlan('', '')
    mockFetch([])

    await expect(getHoldings('nope')).rejects.toThrow('Not a Solana wallet address')
    await expect(getHoldings(WALLET)).rejects.toThrow('Could not load this wallet')
  })
})

const windowOf = (url) => {
  const query = new URL(url).searchParams

  return { from: Date.parse(`${ query.get('from') }Z`), to: Date.parse(`${ query.get('to') }Z`) }
}

// Answers each transfers window with only the transfers that fall inside it, like the real API
const transfersRoute = (transfers, nextCursor = null) => ({
  url: '/transfers',
  respond: (url) => {
    const { from, to } = windowOf(url)

    const inWindow = (transfer) => {
      const at = Date.parse(transfer.attributes.block_timestamp)

      return at >= from && at <= to
    }

    const body = { data: transfers.filter(inWindow), meta: { next_cursor: nextCursor } }

    return { status: 200, body }
  }
})

const incoming = (at) => ({
  attributes: { direction: 'in', block_timestamp: new Date(at).toISOString() }
})

describe('getHoldings on the Analyst plan', () => {
  it('prices RPC amounts with Coingecko balances and dates them from the RPC', async () => {
    usePlan('test-key', 'pro')
    const { calls } = mockFetch([
      ...rpcRoutes(),
      { url: '/onchain/wallets/', respond: ok(fixture('docs-wallet-balances.json')) },
      transfersRoute(fixture('docs-wallet-transfers.json').data),
      { url: '/simple/', respond: ok(fixture('simple-token-price.json')) }
    ])

    const holdings = await getHoldings(WALLET)
    const sol = holdings.find((holding) => holding.address === WSOL)
    const bonk = holdings.find((holding) => holding.address === BONK)

    expect(sol.amount).toBe(2.5)
    expect(sol.valueUsd).toBeCloseTo(2.5 * 63)
    expect(bonk.valueUsd).toBeCloseTo(1_500_000 * (870.24 / 444_000_000), 6)
    expect(bonk.tokenAccount).toBe('AccBonk1')
    expect(bonk.acquiredAt).toBe(fixture('rpc-signatures.json').result[0].blockTime * 1000)

    const balancesCall = calls.find((call) => call.url.includes('/onchain/wallets/'))
    expect(balancesCall.url).toContain('networks=solana')
    expect(calls.filter((call) => call.url.includes('/transfers'))).toHaveLength(0)
  })

  it('reads every balances page, the later ones together after the first', async () => {
    usePlan('test-key', 'pro')
    const real = fixture('wallet-balances.json')
    const rows = real.data.attributes.balances
    const pageOf = (url) => Number(new URL(url).searchParams.get('page'))

    const pageWith = (balances) => {
      const attributes = { ...real.data.attributes, total_holdings: 250, balances }

      return { data: { ...real.data, attributes } }
    }

    const fullPage = pageWith(Array.from({ length: 100 }, () => rows[0]))
    const lastPage = pageWith(rows.slice(1))

    const balancesRoute = {
      url: '/onchain/wallets/',
      respond: (url) => ({ status: 200, body: pageOf(url) === 3 ? lastPage : fullPage })
    }

    const { calls } = mockFetch([...rpcRoutes(), balancesRoute])
    const holdings = await getHoldings(WALLET, { withAcquiredAt: false })
    const pages = calls.filter((call) => call.url.includes('/onchain/wallets/')).map((call) => {
      return pageOf(call.url)
    })

    expect(pages).toEqual([1, 2, 3])
    expect(holdings.some((holding) => holding.address === BILLI)).toBe(true)
  })

  it('caps a bag bigger than its pools at half what they hold, and says the listed value', async () => {
    usePlan('test-key', 'pro')
    mockFetch([
      ...rpcRoutes(),
      { url: '/onchain/wallets/', respond: ok(fixture('wallet-balances.json')) }
    ])

    const holdings = await getHoldings(WALLET, { withAcquiredAt: false })
    const billi = holdings.find((holding) => holding.address === BILLI)
    const memeLife = holdings.find((holding) => holding.address === MEME_LIFE)

    // Coingecko leaves value_usd empty for billi: 800M at its price is more than its pools.
    // Its total of $6,537.56 is its own side of them, so the other side holds about that much.
    expect(billi.valueUsd).toBeCloseTo(6_537.56, 1)
    expect(billi.listedValueUsd).toBeCloseTo(800_000_000 * 0.000032921367330883, 0)

    // Its $4,193 bag is under the $5,537 on the other side of its pools, so it is not capped.
    expect(memeLife.valueUsd).toBeCloseTo(4_193.04, 1)
    expect(memeLife.listedValueUsd).toBeCloseTo(4_193.04, 1)
    expect(holdings.some((holding) => holding.decimals === 0)).toBe(false)
  })

  it('falls back to the RPC when the balances endpoint is not on the plan', async () => {
    usePlan('test-key', 'pro')
    mockFetch([
      ...rpcRoutes(),
      { url: '/onchain/wallets/', respond: () => ({ status: 403 }) },
      { url: '/transfers', respond: () => ({ status: 403 }) },
      { url: '/simple/', respond: ok(fixture('simple-token-price.json')) }
    ])

    const holdings = await getHoldings(WALLET)
    const bonk = holdings.find((holding) => holding.address === BONK)

    expect(holdings).toHaveLength(4)
    expect(bonk.valueUsd).toBeGreaterThan(0)
    expect(bonk.acquiredAt).toBe(fixture('rpc-signatures.json').result[0].blockTime * 1000)
  })
})

describe('bowlUsdOf', () => {
  it('is the wallet\'s USDC, one to the dollar', () => {
    const holdings = [
      { address: BONK, amount: 10, valueUsd: 20 },
      { address: USDC, amount: 48.5, valueUsd: 48.4 }
    ]

    expect(bowlUsdOf(holdings)).toBe(48.5)
  })

  it('is 0 when the wallet holds no USDC, and null when the amount is broken', () => {
    expect(bowlUsdOf([{ address: BONK, amount: 10 }])).toBe(0)
    expect(bowlUsdOf([])).toBe(0)
    expect(bowlUsdOf(null)).toBe(0)
    expect(bowlUsdOf([{ address: USDC, amount: null }])).toBeNull()
  })
})

describe('fillValues', () => {
  it('prices holdings from snapshots and keeps the old value otherwise', () => {
    const holdings = [
      { address: BONK, amount: 10, valueUsd: null },
      { address: USDC, amount: 5, valueUsd: 4.9 }
    ]

    const snapshots = [
      { address: BONK, priceUsd: 2 },
      { address: USDC, priceUsd: null }
    ]

    expect(fillValues(holdings, snapshots)).toEqual([
      { address: BONK, amount: 10, valueUsd: 20, listedValueUsd: 20 },
      { address: USDC, amount: 5, valueUsd: 4.9 }
    ])
  })

  it('keeps the listed value before the cap, for a bag bigger than the pools', () => {
    const spdr = { address: BONK, amount: 500_000_000, valueUsd: null }
    const snapshot = { address: BONK, priceUsd: 0.0016066, liquidityUsd: 86_866 }

    const [filled] = fillValues([spdr], [snapshot])

    expect(filled.valueUsd).toBe(43_433)
    expect(filled.listedValueUsd).toBeCloseTo(803_300, 0)
  })

  it('caps the value at the other side of the pools, half the token liquidity', () => {
    const holdings = [{ address: DEAD, amount: 9_000_000, valueUsd: null }]
    const snapshots = [{ address: DEAD, priceUsd: 15.9, liquidityUsd: 340 }]

    expect(fillValues(holdings, snapshots)[0].valueUsd).toBe(170)
    expect(capToLiquidity(50, 340)).toBe(50)
    expect(capToLiquidity(300, 340)).toBe(170)
    expect(capToLiquidity(50, null)).toBe(50)
    expect(capToLiquidity(null, 340)).toBeNull()
  })
})

describe('readHoldings', () => {
  const accountReads = (calls) => calls.filter((call) => {
    return call.init?.body?.includes('getTokenAccountsByOwner')
  }).length

  it('reads the wallet once for a few minutes, without pricing it', async () => {
    usePlan('', '')
    const { calls } = mockFetch(rpcRoutes())

    const first = await readHoldings(WALLET)
    await readHoldings(WALLET)

    expect(accountReads(calls)).toBe(2)
    expect(calls.some((call) => call.url.includes('token_price'))).toBe(false)
    expect(first.holdings.every((holding) => holding.valueUsd === null)).toBe(true)

    vi.setSystemTime(NOW + 4 * 60_000)
    await readHoldings(WALLET)
    expect(accountReads(calls)).toBe(4)
  })

  it('reads again when asked for fresh holdings, and getHoldings always does', async () => {
    usePlan('', '')
    const { calls } = mockFetch([
      ...rpcRoutes(),
      { url: '/token_price/', respond: ok(fixture('simple-token-price.json')) }
    ])

    await readHoldings(WALLET)
    await readHoldings(WALLET, { fresh: true })
    await getHoldings(WALLET, { withAcquiredAt: false })

    expect(accountReads(calls)).toBe(6)
  })

  it('does not keep a failed read', async () => {
    usePlan('', '')
    mockFetch([])
    await expect(readHoldings(WALLET)).rejects.toThrow('Could not load this wallet')

    mockFetch(rpcRoutes())
    expect((await readHoldings(WALLET)).holdings).toHaveLength(4)
  })
})

const page = (count, blockTime) => Array.from({ length: count }, (_, index) => ({
  signature: `sig${ index }`,
  blockTime
}))

const holding = { address: BONK, tokenAccount: 'AccBonk1' }

describe('acquiredAtOf', () => {
  it('does not trust a recent date from a walk that stopped before the start', async () => {
    usePlan('', '')
    mockFetch([{ rpc: 'getSignaturesForAddress', respond: ok({ result: page(1000, NOW / 1000) }) }])

    expect(await acquiredAtOf(WALLET, holding)).toBeNull()
  })

  it('trusts an old date from a walk that stopped early: held at least that long', async () => {
    usePlan('', '')
    const old = NOW / 1000 - 90 * 86_400
    mockFetch([{ rpc: 'getSignaturesForAddress', respond: ok({ result: page(1000, old) }) }])

    expect(await acquiredAtOf(WALLET, holding)).toBe(old * 1000)
  })
})

describe('acquiredAtOf on the Analyst plan', () => {
  const DAY = 86_400_000
  const signaturesAt = (at, count = 3) => ({
    rpc: 'getSignaturesForAddress',
    respond: ok({ result: page(count, at / 1000) })
  })

  const isSignatures = (call) => call.init?.body?.includes('getSignaturesForAddress')

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    usePlan('test-key', 'pro')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const isTransfers = (call) => call.url.includes('/transfers')

  it('takes the day the token account was opened, with no transfer calls', async () => {
    const opened = NOW - 400 * DAY
    const { calls } = mockFetch([transfersRoute([incoming(NOW - 40 * DAY)]), signaturesAt(opened)])

    expect(await acquiredAtOf(WALLET, holding)).toBe(opened)
    expect(calls.filter(isTransfers)).toHaveLength(0)
  })

  it('asks the transfers when the RPC walk stopped early, and keeps the older date', async () => {
    const heldSince = NOW - 20 * DAY
    const firstIn = NOW - 150 * DAY

    mockFetch([transfersRoute([incoming(firstIn)]), signaturesAt(heldSince, 1000)])
    expect(await acquiredAtOf(WALLET, holding)).toBe(firstIn)

    const other = { address: USDC, tokenAccount: 'AccUsdc' }

    mockFetch([transfersRoute([]), signaturesAt(heldSince, 1000)])
    expect(await acquiredAtOf(WALLET, other)).toBe(heldSince)
  })

  it('asks the transfers when the RPC fails or there is no token account', async () => {
    const firstIn = NOW - 60 * DAY
    const rpcDown = {
      rpc: 'getSignaturesForAddress',
      respond: ok({ error: { code: -32005, message: 'busy' } })
    }


    const first = mockFetch([transfersRoute([incoming(firstIn)]), rpcDown])
    expect(await acquiredAtOf(WALLET, holding)).toBe(firstIn)

    const transferCall = first.calls.find(isTransfers)
    expect(transferCall.url).toContain(`token=${ BONK }`)
    expect(transferCall.url).toContain('direction=in')
    expect(transferCall.url).toContain('from=2026-05-15T18%3A10&to=2026-06-13T18%3A10')

    const noAccount = { address: USDC, tokenAccount: null }
    const { calls } = mockFetch([transfersRoute([incoming(firstIn)])])

    expect(await acquiredAtOf(WALLET, noAccount)).toBe(firstIn)
    expect(calls.filter(isSignatures)).toHaveLength(0)
  })

  it('says unknown when neither answer can be trusted', async () => {
    const cutRecentWalk = signaturesAt(NOW - 3_600_000, 1000)

    mockFetch([transfersRoute([incoming(NOW - 3_600_000)], 'more'), cutRecentWalk])

    expect(await acquiredAtOf(WALLET, holding)).toBeNull()
  })

  it('uses an RPC walk that stopped early when no transfer turns up at all', async () => {
    mockFetch([transfersRoute([]), signaturesAt(NOW - 300 * DAY, 1000)])

    expect(await acquiredAtOf(WALLET, holding)).toBe(NOW - 300 * DAY)
  })
})

describe('the Solana RPC queue', () => {
  it('starts a mint check before the purchase date walks waiting ahead of it', async () => {
    resetRpc({ gapMs: 5 })

    const { calls } = mockFetch([
      { rpc: 'getSignaturesForAddress', respond: ok({ result: [] }) },
      { rpc: 'getAccountInfo', respond: ok({ result: { value: null } }) }
    ])

    const methodOf = (call) => JSON.parse(call.init.body).method
    const background = { priority: PRIORITY.background }
    const walk = () => rpcCall('getSignaturesForAddress', [DEAD], background)

    await Promise.all([walk(), walk(), walk(), rpcCall('getAccountInfo', [BONK])])

    expect(calls.map(methodOf)).toEqual([
      'getAccountInfo',
      'getSignaturesForAddress',
      'getSignaturesForAddress',
      'getSignaturesForAddress'
    ])
  })
})
