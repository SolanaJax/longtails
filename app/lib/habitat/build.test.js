import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetClient } from '@/app/lib/coingecko/client'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { fixture, mockFetch, ok } from '@/app/lib/coingecko/fixtures'
import { DAY } from '@/app/lib/format'
import { buildHabitat, buildTokenView, deadHoldingsOf } from '@/app/lib/habitat/build'
import { resetMemory } from '@/app/lib/habitat/memory'
import { resetHistory } from '@/app/lib/history'
import { resetAcquired } from '@/app/lib/holdings/acquired'
import { readHoldings, resetHoldings } from '@/app/lib/holdings'
import { MINT_ACCOUNT_SOURCE, resetMintAuthorities } from '@/app/lib/holdings/mint'
import { TOKEN_PROGRAMS } from '@/app/lib/holdings/parse'
import { resetRpc } from '@/app/lib/holdings/rpc'
import { isWaiting } from '@/app/lib/care/book'
import { paletteOf, resetPalettes } from '@/app/lib/palette'
import { isHealthKnown } from '@/app/lib/pet/engine/health'
import { kindOf as petKindOf } from '@/app/lib/pet/kind'
import {
  POPULAR_AUTHORITIES_AT,
  POPULAR_COINS,
  POPULAR_WALLET,
  popularDatesOf,
  popularHoldingsOf
} from '@/app/lib/popular'
import { burnProofProblemOf } from '@/app/lib/solana/ghostProof'

// kind.js is someone else's to fill in. Here any token whose info calls it a dog is a dog, so
// the tests see what reaches kindOf and where its answer ends up.
vi.mock('@/app/lib/pet/kind', async (importOriginal) => {
  const actual = await importOriginal()
  const isDogCoin = (token) => Boolean(token.description?.includes('dog-themed'))
  const dogOrPlain = (token) => isDogCoin(token)
    ? { species: 'dog', items: [] }
    : actual.NO_KIND

  return { ...actual, kindOf: vi.fn(dogOrPlain) }
})

// The habitat builder against a fake keyless API: which calls it makes, in which order, and
// what each streamed line holds.

const WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const NOW = Date.parse('2026-12-04T18:10:00Z')
const SOL_ID = 'solana_So11111111111111111111111111111111111111112'

const cacheRoot = mkdtempSync(path.join(tmpdir(), 'longtails-build-'))

const mintOf = (index) => `Mint${ String(index).padStart(3, '0') }`

// Tokens in `market` are listed: live ones have a price and a pool, `NO_POOL` ones are listed
// with no pool left, so they are ghosts. Coingecko does not know any other mint.
let market = {}

const NO_POOL = { price: null, liquidity: 0, noPool: true }

const topPoolsOf = (address) => {
  return market[address].noPool
    ? []
    : [{ id: `solana_Pool${ address }` }]
}

const LOGO_URL = 'https://img.test/logo.png'

const tokenOf = (address) => ({
  id: `solana_${ address }`,
  type: 'token',
  attributes: {
    address,
    name: market[address].name ?? `Token ${ address }`,
    symbol: market[address].symbol ?? address.slice(-3),
    image_url: market[address].logo ? LOGO_URL : null,
    price_usd: String(market[address].price),
    total_reserve_in_usd: String(market[address].liquidity),
    volume_usd: { h24: '20000' }
  },
  relationships: { top_pools: { data: topPoolsOf(address) } }
})

const txns = (buys, sells) => ({ buys, sells, buyers: buys, sellers: sells })

// A quiet token had no trades today: with little liquidity left, that makes it a ghost.
const poolOf = (address) => ({
  id: `solana_Pool${ address }`,
  type: 'pool',
  attributes: {
    address: `Pool${ address }`,
    reserve_in_usd: String(market[address].liquidity),
    price_change_percentage: { m5: '0', h1: '1', h6: '2', h24: '3' },
    transactions: market[address].quiet
      ? { h1: txns(0, 0), h24: txns(0, 0) }
      : { h1: txns(5, 5), h24: txns(120, 100) },
    volume_usd: market[address].quiet
      ? { h1: '0', h24: '0' }
      : { h1: '500', h24: '20000' }
  },
  relationships: {
    base_token: { data: { id: `solana_${ address }` } },
    quote_token: { data: { id: SOL_ID } }
  }
})

const addressesIn = (url) => {
  const list = url.split('/multi/')[1] ?? url.split('/token_price/')[1]

  return decodeURIComponent(list).split('?')[0].split(',')
}

const isLive = (address) => Boolean(market[address])

const hasPool = (address) => isLive(address) && !market[address].noPool

const multiReply = (url) => {
  const live = addressesIn(url).filter(isLive)
  const pools = live.filter(hasPool).map(poolOf)

  return { status: 200, body: { data: live.map(tokenOf), included: pools } }
}

// `dropsTo` with `dropAfter`: the token price call gives that price from its call after
// `dropAfter` of them for that token on, as when the detail pass prices a coin lower.
const priceCalls = new Map()

const tokenPriceOf = (address) => {
  const calls = (priceCalls.get(address) ?? 0) + 1
  priceCalls.set(address, calls)

  const { dropsTo, dropAfter = Infinity, tokenPrice, price } = market[address]

  return calls > dropAfter ? dropsTo : tokenPrice ?? price
}

const pricesReply = (url) => {
  const live = addressesIn(url).filter(isLive)
  const priceOf = (address) => String(tokenPriceOf(address))
  const prices = Object.fromEntries(live.map((address) => [address, priceOf(address)]))
  const reserveOf = (address) => market[address].priceLiquidity ?? null
  const reserves = Object.fromEntries(live.map((address) => [address, reserveOf(address)]))
  const attributes = { token_prices: prices, total_reserve_in_usd: reserves }

  return { status: 200, body: { data: { attributes } } }
}

const account = (mint, index) => ({
  pubkey: `Acc${ mint }`,
  account: {
    data: {
      parsed: {
        info: {
          mint,
          tokenAmount: { decimals: 6, uiAmountString: String(10 + index) }
        }
      }
    }
  }
})

let mints = []

// One account was opened an hour ago, so that pet is a real egg. The rest are months old.
const signaturesReply = (url, init) => {
  const [address] = JSON.parse(init.body).params
  const seconds = address === `Acc${ mintOf(0) }`
    ? NOW / 1000 - 3_600
    : fixture('rpc-signatures.json').result[0].blockTime

  return { status: 200, body: { result: [{ signature: 'sig', blockTime: seconds }] } }
}

const routes = ({ multi = multiReply } = {}) => [
  {
    rpc: 'getTokenAccountsByOwner',
    respond: (url, init) => {
      const { programId } = JSON.parse(init.body).params[1]
      const value = programId === TOKEN_PROGRAMS.token
        ? mints.map(account)
        : []

      return { status: 200, body: { result: { value } } }
    }
  },
  { rpc: 'getBalance', respond: ok({ result: { value: 0 } }) },
  { rpc: 'getSignaturesForAddress', respond: signaturesReply },
  { url: '/tokens/multi/', respond: multi },
  { url: '/token_price/', respond: pricesReply },
  { url: '/info', respond: ok(fixture('token-info-bonk.json')) },
  { url: '/trades', respond: ok(fixture('pool-trades.json')) }
]

const kindOf = (call) => {
  const kinds = ['/tokens/multi/', '/token_price/', '/info', '/trades']

  return kinds.find((kind) => call.url.includes(kind)) ?? 'rpc'
}

const apiCalls = (calls) => calls.map(kindOf).filter((kind) => kind !== 'rpc')

const isSignatures = (call) => call.init?.body?.includes('getSignaturesForAddress')

const build = async ({ lastOnly = false, signal = null } = {}) => {
  const lines = []
  const { holdings } = await readHoldings(WALLET)
  const onPhase = (line) => lines.push(line)

  await buildHabitat({ wallet: WALLET, holdings, onPhase, lastOnly, signal })

  return lines
}

const addressesOf = (cards) => cards.map((card) => card.state.address)

const isSlimGhost = (card) => card.slim === true && card.state.vitals.length === 0

const speciesOf = (card) => card.state.kind.species

beforeEach(() => {
  resetClient({ gapMs: 0, backoffMs: 1 })
  resetRpc({ gapMs: 0 })
  resetAcquired()
  resetHoldings()
  resetMemory()
  resetHistory()
  vi.stubEnv('COINGECKO_API_KEY', '')
  vi.stubEnv('LONGTAILS_CACHE_DIR', mkdtempSync(path.join(cacheRoot, 'run-')))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)

  priceCalls.clear()
  mints = Array.from({ length: 70 }, (_, index) => mintOf(index))
  market = Object.fromEntries(mints.map((mint, index) => {
    const live = { price: 1 + index, liquidity: 1_000_000 }

    return [mint, index < 50 ? live : NO_POOL]
  }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

afterAll(() => rmSync(cacheRoot, { recursive: true, force: true }))

describe('first visit to a wallet', () => {
  // A place that tokens not priced yet could take is held back, so no pet shows and then goes.
  it('sends a line after one batched call, then shows pets once their places are sure', async () => {
    const { calls } = mockFetch(routes())
    const lines = await build()
    const priced = lines.find((line) => line.totals.unchecked === 0)

    const firstApiCall = apiCalls(calls)[0]
    expect(firstApiCall).toBe('/tokens/multi/')
    expect(lines[0].phase).toBe('quick')
    expect(lines[0].totals.unchecked).toBeGreaterThan(0)
    expect(lines[0].pets).toEqual([])
    expect(lines[0].totals.checking).toBe(20)
    expect(priced.pets.length).toBeGreaterThan(0)
    expect(lines.at(-1).phase).toBe('full')

    const last = lines.at(-1)
    expect(last.ghosts).toHaveLength(20)
    expect(last.totals.unchecked).toBe(0)
    expect(last.pets.every((card) => card.detail === 'full')).toBe(true)
    expect(addressesOf(last.pets).slice(0, 2)).toEqual([mintOf(49), mintOf(48)])
  })

  // A tester: a coin that moved into the places after the detail passes went out with no
  // detail, and "Still loading their full check-ups" stayed until the next poll.
  it('gives a coin that moves into the pet places after the detail passes its detail', async () => {
    const thinPool = {
      id: `solana_Pool${ mintOf(49) }`,
      type: 'pool',
      attributes: {
        address: `Pool${ mintOf(49) }`,
        name: 'THIN / SOL',
        pool_created_at: '2026-01-01T00:00:00Z',
        reserve_in_usd: '40',
        volume_usd: { h1: '1', h24: '20' },
        transactions: { h24: { buys: 3, sells: 3, buyers: 3, sellers: 3 } }
      },
      relationships: {
        base_token: { data: { id: `solana_${ mintOf(49) }`, type: 'token' } },
        quote_token: { data: { id: SOL_ID, type: 'token' } }
      }
    }

    // Its pool list says its pools hold $40: one sale fetches little, so it drops out of the
    // places only once the detail pass has run.
    const poolsRoute = { url: `/tokens/${ mintOf(49) }/pools`, respond: ok({ data: [thinPool] }) }
    mockFetch([poolsRoute, ...routes()])

    const last = (await build()).at(-1)

    expect(addressesOf(last.pets)).not.toContain(mintOf(49))
    expect(addressesOf(last.pets)).toContain(mintOf(29))
    expect(last.pets.every((card) => card.detail === 'full')).toBe(true)
  })

  it('puts the wallet\'s USDC in the bowl on every line, and 0 when it holds none', async () => {
    mints = [...mints, USDC]
    mockFetch(routes())

    const lines = await build()
    expect(lines.map((line) => line.totals.bowlUsd)).toEqual(lines.map(() => 80))

    mints = mints.slice(0, -1)
    resetHoldings()
    const [noUsdc] = await build({ lastOnly: true })
    expect(noUsdc.totals.bowlUsd).toBe(0)
  })

  it('gives quick cards no kind and full cards the kind their token info gives', async () => {
    mockFetch(routes())
    const lines = await build()
    const last = lines.at(-1)

    expect(lines[0].pets.every((card) => speciesOf(card) === null)).toBe(true)
    expect(last.pets.every((card) => speciesOf(card) === 'dog')).toBe(true)
    expect(last.ghosts.every((card) => Array.isArray(card.state.kind.items))).toBe(true)
    expect(petKindOf).toHaveBeenCalledWith({
      name: `Token ${ mintOf(49) }`,
      symbol: mintOf(49).slice(-3),
      description: expect.stringMatching(/^Bonk is a dog-themed memecoin/),
      categories: ['Bonk Flippers', 'Charms Character']
    })
  })

  it('shows a logo that finished after the pass on the next card, from memory', async () => {
    resetPalettes()
    market[mintOf(49)] = { price: 1_000, liquidity: 1_000_000, logo: true }

    const png = await sharp({
      create: { width: 4, height: 4, channels: 3, background: { r: 240, g: 140, b: 0 } }
    }).png().toBuffer()

    let logoUp = false
    const logoRoute = {
      url: 'img.test',
      respond: () => logoUp
        ? new Response(png)
        : { status: 404 }
    }

    mockFetch([logoRoute, ...routes()])
    const last = (await build()).at(-1)
    const before = last.pets.find((card) => card.state.address === mintOf(49))

    resetPalettes()
    logoUp = true
    await paletteOf(LOGO_URL)

    const views = []
    await buildTokenView({ address: mintOf(49), onPhase: (view) => views.push(view) })

    expect(before.state.palette).toBeNull()
    expect(views[0].card.state.palette[0]).toBe('#f08c00')
    expect(views[0].card.state.logoPixels.colours[0]).toBe('#f08c00')
  })

  it('never shows a pet as an egg while its purchase date is loading', async () => {
    mockFetch(routes())
    const lines = await build()

    const shown = lines.find((line) => line.pets.length > 0)
    const loading = shown.pets.filter((card) => card.acquiredAtStatus === 'loading')
    expect(loading.length).toBeGreaterThan(0)
    expect(loading.every((card) => card.state.stage !== 'egg')).toBe(true)

    const last = lines.at(-1)
    expect(last.pets.every((card) => card.acquiredAtStatus === 'known')).toBe(true)
  })

  it('looks up purchase dates only for coins that can be sold', async () => {
    const copycat = { price: 1_000_000, liquidity: 50_000, name: 'Solana', symbol: 'SOL' }
    market[mintOf(10)] = copycat

    const { calls } = mockFetch(routes())
    const last = (await build()).at(-1)

    const accountOf = (call) => JSON.parse(call.init.body).params[0]
    const looked = new Set(calls.filter(isSignatures).map(accountOf))

    expect(last.pen.map((entry) => entry.mint)).toContain(mintOf(10))
    expect(looked.has(`Acc${ mintOf(10) }`)).toBe(false)
    expect(last.pets.every((card) => looked.has(`Acc${ card.state.address }`))).toBe(true)
  })

  // The popular coins (popular.js) are pretend bags with their purchase dates given: nothing is
  // looked up, and every pet has its age from the first line on.
  it('takes given purchase dates instead of looking them up', async () => {
    const { calls } = mockFetch(routes())
    const { holdings } = await readHoldings(WALLET)
    const heldFor = (index) => (index % 3 === 0 ? 3 : 200) * DAY
    const knownDates = new Map(mints.map((mint, index) => [mint, NOW - heldFor(index)]))
    const lines = []

    await buildHabitat({
      wallet: 'popular',
      holdings,
      knownDates,
      onPhase: (line) => lines.push(line)
    })

    const stageOf = (card) => card.state.stage
    const isKnown = (card) => card.acquiredAtStatus === 'known'

    expect(calls.filter(isSignatures)).toEqual([])
    expect(lines[0].pets.every(isKnown)).toBe(true)
    expect(new Set(lines.at(-1).pets.map(stageOf))).toEqual(new Set(['baby', 'elder']))
  })

  it('makes an egg only of a token bought less than a day ago', async () => {
    market[mintOf(0)] = { price: 1_000, liquidity: 1_000_000 }
    mockFetch(routes())

    const last = (await build()).at(-1)
    const stages = new Map(last.pets.map((card) => [card.state.address, card.state.stage]))

    expect(stages.get(mintOf(0))).toBe('egg')
    expect(stages.get(mintOf(49))).toBe('adult')
  })

  it('asks a failed batch once more in the same load', async () => {
    let failures = 0
    const multi = (url) => {
      const first = addressesIn(url)[0]
      if (first === mintOf(30) && failures === 0) {
        failures += 1

        return { status: 404 }
      }

      return multiReply(url)
    }

    mockFetch(routes({ multi }))

    const last = (await build()).at(-1)
    expect(failures).toBe(1)
    expect(last.totals).toMatchObject({ unchecked: 0, noData: 0, partial: false })
    expect(last.pets.length + last.ghosts.length + last.totals.smallTokens).toBe(70)
  })

  it('backs off on 429s and still ends with every token', async () => {
    let limited = 0
    const multi = (url) => {
      if (limited < 3) {
        limited += 1

        return { status: 429 }
      }

      return multiReply(url)
    }

    mockFetch(routes({ multi }))

    const last = (await build()).at(-1)
    expect(limited).toBe(3)
    expect(last.totals).toMatchObject({ unchecked: 0, noData: 0, partial: false, counting: false })
    expect(last.pets.length + last.ghosts.length + last.totals.smallTokens).toBe(70)
  })

  it('lists a batch that keeps failing as no data right now, and asks again next time', async () => {
    let down = true
    const multi = (url) => {
      const first = addressesIn(url)[0]
      if (first === mintOf(30) && down) return { status: 500 }

      return multiReply(url)
    }

    mockFetch(routes({ multi }))

    const first = (await build()).at(-1)
    const missing = first.noData.map((row) => row.mint)
    expect(first.totals).toMatchObject({ unchecked: 0, noData: 30, partial: true, counting: false })
    expect(missing).toHaveLength(30)
    expect(first.noData.every((row) => row.why === 'No data right now')).toBe(true)
    expect(addressesOf(first.pets)).not.toContain(missing[0])

    down = false
    vi.setSystemTime(NOW + 61_000)
    const second = (await build({ lastOnly: true })).at(-1)
    expect(second.totals).toMatchObject({ unchecked: 0, noData: 0, partial: false })
    expect(second.pets.length + second.ghosts.length + second.totals.smallTokens).toBe(70)
  })
})

describe('polls', () => {
  it('only refresh market data for the pets on screen', async () => {
    const { calls } = mockFetch(routes())
    await build()

    vi.setSystemTime(NOW + 61_000)
    const before = calls.length
    const lines = await build({ lastOnly: true })

    expect(lines).toHaveLength(1)
    expect(lines[0].phase).toBe('full')
    expect(lines[0].pets.every((card) => card.detail === 'full')).toBe(true)
    expect(apiCalls(calls.slice(before)).sort()).toEqual(['/token_price/', '/tokens/multi/'])
  })

  it('ask again for trades that did not answer on the first load', async () => {
    let tradesUp = false
    const trades = () => {
      return tradesUp
        ? { status: 200, body: fixture('pool-trades.json') }
        : { status: 500 }
    }

    const withFlakyTrades = [{ url: '/trades', respond: trades }, ...routes()]
    const sellersOf = (line) => {
      const pet = line.pets[0]

      return pet.state.vitals.find((vital) => vital.key === 'sellers')
    }

    mockFetch(withFlakyTrades)
    const firstLines = await build()

    tradesUp = true
    vi.setSystemTime(NOW + 61_000)
    const { calls } = mockFetch(withFlakyTrades)
    const [poll] = await build({ lastOnly: true })

    expect(sellersOf(firstLines.at(-1)).verdict).toBe('unknown')
    expect(apiCalls(calls)).toContain('/trades')
    expect(sellersOf(poll).verdict).not.toBe('unknown')
  })

  it('turn a pet whose pool is gone into a ghost', async () => {
    mockFetch(routes())
    await build()

    market[mintOf(49)] = NO_POOL
    vi.setSystemTime(NOW + 61_000)
    const [line] = await build({ lastOnly: true })

    expect(addressesOf(line.ghosts)).toContain(mintOf(49))
    expect(addressesOf(line.pets)).not.toContain(mintOf(49))
  })

  it('drops a token Coingecko stops listing, and keeps it listed when a call fails', async () => {
    const { calls } = mockFetch(routes())
    await build()

    delete market[mintOf(49)]
    vi.setSystemTime(NOW + 61_000)
    const [unlisted] = await build({ lastOnly: true })
    const shown = [...addressesOf(unlisted.pets), ...addressesOf(unlisted.ghosts)]

    expect(shown).not.toContain(mintOf(49))
    expect(unlisted.totals.unlisted).toBe(1)

    mockFetch(routes({ multi: () => ({ status: 500 }) }))
    vi.setSystemTime(NOW + 122_000)
    const [failed] = await build({ lastOnly: true })

    expect(addressesOf(failed.pets)).toContain(mintOf(48))
    expect(failed.totals.unlisted).toBe(1)
    expect(calls.length).toBeGreaterThan(0)
  })

  it('check the rest of a big wallet, a wave per poll', async () => {
    mints = Array.from({ length: 200 }, (_, index) => mintOf(index))
    mints.slice(50).forEach((mint) => {
      market[mint] = NO_POOL
    })

    mockFetch(routes())

    const first = (await build()).at(-1)
    expect(first.totals.unchecked).toBe(50)
    expect(first.ghostsTotal).toBe(100)
    expect(first.ghosts).toHaveLength(40)
    expect(first.ghosts.every(isSlimGhost)).toBe(true)

    vi.setSystemTime(NOW + 61_000)
    const [second] = await build({ lastOnly: true })
    expect(second.totals.unchecked).toBe(20)

    vi.setSystemTime(NOW + 122_000)
    const [third] = await build({ lastOnly: true })
    expect(third.totals.unchecked).toBe(0)
    expect(third.ghostsTotal).toBe(150)
    expect(third.ghosts).toHaveLength(40)
  })

  it('are not needed on pro to finish checking a big wallet', async () => {
    vi.stubEnv('COINGECKO_API_KEY', 'test-key')
    vi.stubEnv('COINGECKO_API_PLAN', 'pro')
    mints = Array.from({ length: 832 }, (_, index) => mintOf(index))
    mints.slice(50).forEach((mint) => {
      market[mint] = NO_POOL
    })

    const { calls } = mockFetch(routes())

    const lines = await build()
    const [quick, ...rest] = lines
    const last = lines.at(-1)

    expect(quick.totals.counting).toBe(true)
    expect(rest.every((line) => line.totals.unchecked === 0)).toBe(true)
    expect(rest.every((line) => line.ghostsTotal === 782)).toBe(true)
    expect(last.totals).toMatchObject({ unchecked: 0, counting: false })
    expect(apiCalls(calls).filter((kind) => kind === '/tokens/multi/')).toHaveLength(17)
  })

  it('never check past the plan limit', async () => {
    mints = Array.from({ length: 610 }, (_, index) => mintOf(index))
    mockFetch(routes())

    const last = (await build()).at(-1)

    expect(last.totals.neverChecked).toBe(10)
    expect(last.totals.unchecked).toBe(460)
  })

  it('keep a pet\'s kind when the poll does not ask for token info', async () => {
    mockFetch(routes())
    const first = (await build()).at(-1)

    vi.setSystemTime(NOW + 61_000)
    const { calls } = mockFetch(routes())
    const [poll] = await build({ lastOnly: true })

    expect(first.pets.every((card) => speciesOf(card) === 'dog')).toBe(true)
    expect(apiCalls(calls)).not.toContain('/info')
    expect(poll.pets.every((card) => speciesOf(card) === 'dog')).toBe(true)
  })

  it('fill detail that ran out of time from what landed in the cache since', async () => {
    mockFetch(routes())
    await build()

    vi.setSystemTime(NOW + 11 * 60_000)
    const [line] = await build({ lastOnly: true })

    expect(line.pets.every((card) => card.detail === 'full')).toBe(true)
  })
})

describe('a health check that does not answer', () => {
  const MINT = mintOf(49)
  const HEALTH_KEYS = ['gtScore', 'topHolders', 'mintAuthority', 'freezeAuthority']

  // Token info answers for every coin but `mint` while `isDown()` says so.
  const infoDownFor = (mint, isDown) => ({
    url: '/info',
    respond: (url) => {
      return url.includes(`/${ mint }/`) && isDown()
        ? { status: 500 }
        : { status: 200, body: fixture('token-info-bonk.json') }
    }
  })

  const cardIn = (line, mint = MINT) => line.pets.find((card) => card.state.address === mint)

  const infoCallsFor = (calls, mint = MINT) => {
    return calls.filter((call) => call.url.includes(`/${ mint }/info`)).length
  }

  const healthVerdictsOf = (card) => HEALTH_KEYS.map((key) => {
    return card.state.vitals.find((vital) => vital.key === key)?.verdict
  })

  // A poll refreshes only a few old check-ups, a load all of them.
  const pollAt = async (ms, routeList, { lastOnly = true } = {}) => {
    vi.setSystemTime(NOW + ms)
    const { calls } = mockFetch(routeList)
    const line = (await build({ lastOnly })).at(-1)

    return { card: cardIn(line), asked: infoCallsFor(calls) }
  }

  it('shows the pet as still being checked and asks again in seconds, then later', async () => {
    let down = true
    const flaky = [infoDownFor(MINT, () => down), ...routes()]

    mockFetch(flaky)
    const first = cardIn((await build()).at(-1))

    expect(isHealthKnown(first.state)).toBe(false)
    expect(isWaiting(first)).toBe(true)

    // Waits 5 s after the first miss, then 15 s after the second.
    const early = await pollAt(3_000, flaky)
    const second = await pollAt(6_000, flaky)
    const tooSoon = await pollAt(16_000, flaky)

    down = false
    const back = await pollAt(22_000, flaky)

    expect(early).toMatchObject({ asked: 0 })
    expect(isWaiting(early.card)).toBe(true)
    expect(second.asked).toBeGreaterThan(0)
    expect(isWaiting(second.card)).toBe(true)
    expect(tooSoon.asked).toBe(0)
    expect(isWaiting(tooSoon.card)).toBe(true)
    expect(back.asked).toBeGreaterThan(0)
    expect(isWaiting(back.card)).toBe(false)
    expect(isHealthKnown(back.card.state)).toBe(true)
  })

  it('says it was not checked only after the last try, then asks with the old detail', async () => {
    const down = [infoDownFor(MINT, () => true), ...routes()]
    const triedAt = [5_000, 20_000, 50_000, 110_000, 230_000]

    mockFetch(down)
    await build()

    const tries = []
    for (const at of triedAt) tries.push(await pollAt(at, down))

    const resting = await pollAt(230_000 + 9 * 60_000, down)
    const later = await pollAt(230_000 + 11 * 60_000, down, { lastOnly: false })

    expect(tries.map(({ asked }) => asked > 0)).toEqual([true, true, true, true, true])
    expect(tries.slice(0, -1).every(({ card }) => isWaiting(card))).toBe(true)
    expect(isWaiting(tries.at(-1).card)).toBe(false)
    expect(isHealthKnown(tries.at(-1).card.state)).toBe(false)
    expect(resting.asked).toBe(0)
    expect(later.asked).toBeGreaterThan(0)
    expect(isWaiting(later.card)).toBe(false)
  })

  it('never turns a known health check back into unknown, and asks again soon', async () => {
    let down = false
    const flaky = [infoDownFor(MINT, () => down), ...routes()]

    mockFetch(flaky)
    const before = cardIn((await build()).at(-1))

    down = true
    const failed = await pollAt(11 * 60_000, flaky, { lastOnly: false })

    down = false
    const next = await pollAt(12 * 60_000, flaky)

    expect(healthVerdictsOf(before).includes('unknown')).toBe(false)
    expect(failed.asked).toBeGreaterThan(0)
    expect(healthVerdictsOf(failed.card)).toEqual(healthVerdictsOf(before))
    expect(isWaiting(failed.card)).toBe(false)
    expect(next.asked).toBeGreaterThan(0)
  })
})

describe('the popular coins', () => {
  // USDC goes in the bowl, so the pet with a mint authority is JitoSOL or ORCA.
  const isMintOnly = (coin) => coin.hasMintAuthority && !coin.hasFreezeAuthority
  const MINT_AUTHORITY = POPULAR_COINS.find(isMintOnly).mint

  const buildPopular = async () => {
    const lines = []

    await buildHabitat({
      wallet: POPULAR_WALLET,
      holdings: popularHoldingsOf(NOW),
      knownDates: popularDatesOf(NOW),
      onPhase: (line) => lines.push(line)
    })

    return lines.at(-1)
  }

  const vitalOf = (card, key) => card.state.vitals.find((vital) => vital.key === key)

  beforeEach(() => {
    const live = (coin, index) => [coin.mint, { price: 1 + index, liquidity: 1_000_000 }]

    market = Object.fromEntries(POPULAR_COINS.map(live))
    resetMintAuthorities()
  })

  it('keep their mint and freeze answers when token info and Solana both fail', async () => {
    const rpcCalls = []
    const noMintCheck = {
      rpc: 'getAccountInfo',
      respond: (url, init) => {
        rpcCalls.push(init)

        return { status: 500 }
      }
    }

    mockFetch([noMintCheck, { url: '/info', respond: () => ({ status: 500 }) }, ...routes()])
    const line = await buildPopular()
    const card = line.pets.find((pet) => pet.state.address === MINT_AUTHORITY)
    const mint = vitalOf(card, 'mintAuthority')

    expect(line.pets).toHaveLength(POPULAR_COINS.length - 1)
    expect(line.pets.every((pet) => isHealthKnown(pet.state))).toBe(true)
    expect(mint.verdict).not.toBe('unknown')
    expect(mint.source).toMatchObject({
      endpoint: MINT_ACCOUNT_SOURCE,
      fetchedAt: POPULAR_AUTHORITIES_AT
    })
  })

  it('take a new token info answer over the pinned one', async () => {
    mockFetch(routes())
    const line = await buildPopular()
    const card = line.pets.find((pet) => pet.state.address === MINT_AUTHORITY)

    expect(vitalOf(card, 'mintAuthority').source.endpoint).not.toBe(MINT_ACCOUNT_SOURCE)
  })
})

describe('when the page goes away', () => {
  it('stops before the next step and sends nothing more', async () => {
    const { calls } = mockFetch(routes())
    const controller = new AbortController()
    const lines = []
    const { holdings } = await readHoldings(WALLET)

    await buildHabitat({
      wallet: WALLET,
      holdings,
      signal: controller.signal,
      onPhase: (line) => {
        lines.push(line)
        controller.abort()
      }
    })

    expect(lines).toHaveLength(1)
    expect(apiCalls(calls)).not.toContain('/info')
  })
})

describe('deadHoldingsOf', () => {
  const multiCalls = (calls) => calls.filter((call) => kindOf(call) === '/tokens/multi/')

  const askedFor = (calls) => multiCalls(calls).flatMap((call) => addressesIn(call.url))

  it('asks only about cheap tokens, in batched calls, and proves each ghost', async () => {
    const { calls } = mockFetch(routes())
    const ghosts = await deadHoldingsOf(WALLET)

    expect(apiCalls(calls).every((kind) => kind === '/tokens/multi/')).toBe(true)
    expect(askedFor(calls)).toHaveLength(60)
    expect(ghosts.map((ghost) => ghost.holding.address)).toEqual(mints.slice(50, 60))
    expect(ghosts.every((ghost) => burnProofProblemOf(ghost) === null)).toBe(true)
  })

  it('checks the ghosts the habitat showed first', async () => {
    mockFetch(routes())
    await build()

    const ghosts = await deadHoldingsOf(WALLET)

    expect(ghosts).toHaveLength(20)
  })

  it('only narrows the check to the mints asked for', async () => {
    const { calls } = mockFetch(routes())
    const ghosts = await deadHoldingsOf(WALLET, { mints: [mintOf(65), mintOf(3), 'NotHeld'] })

    expect(askedFor(calls).sort()).toEqual([mintOf(3), mintOf(65)])
    expect(ghosts.map((ghost) => ghost.holding.address)).toEqual([mintOf(65)])
  })

  it('asks the token price call for drained ghosts the batch left without a price', async () => {
    market[mintOf(1)] = { price: null, tokenPrice: 0.001, liquidity: 100, quiet: true }
    market[mintOf(2)] = { price: null, tokenPrice: null, liquidity: 100, quiet: true }
    const { calls } = mockFetch(routes())

    const ghosts = await deadHoldingsOf(WALLET, { mints: [mintOf(1), mintOf(2)] })
    const byMint = new Map(ghosts.map((ghost) => [ghost.holding.address, ghost]))
    const priced = byMint.get(mintOf(1))
    const unpriced = byMint.get(mintOf(2))

    expect(apiCalls(calls)).toContain('/token_price/')
    expect(priced.holding.valueUsd).toBeCloseTo(11 * 0.001)
    expect(burnProofProblemOf(priced)).toBe(null)
    expect(unpriced.holding.valueUsd).toBe(null)
    expect(burnProofProblemOf(unpriced)).not.toBe(null)
  })

  it('drops a ghost when the token price call answers that it is alive again', async () => {
    const drained = { price: null, liquidity: 100, quiet: true }
    market[mintOf(1)] = { ...drained, tokenPrice: 0.001, priceLiquidity: 5_000 }
    market[mintOf(2)] = { ...drained, tokenPrice: 0.001 }
    const { calls } = mockFetch(routes())

    const ghosts = await deadHoldingsOf(WALLET, { mints: [mintOf(1), mintOf(2)] })

    expect(apiCalls(calls)).toContain('/token_price/')
    expect(ghosts.map((ghost) => ghost.holding.address)).toEqual([mintOf(2)])
  })

  it('never returns a token Coingecko does not list', async () => {
    delete market[mintOf(55)]
    mockFetch(routes())

    const ghosts = await deadHoldingsOf(WALLET, { mints: [mintOf(55), mintOf(56)] })

    expect(ghosts.map((ghost) => ghost.holding.address)).toEqual([mintOf(56)])
  })

  it('hands the burn proof a listed ghost, and drops one no longer listed', async () => {
    mockFetch(routes())
    await build()

    // Past the batch cache, so the burn check gets a new answer that no longer lists it
    vi.setSystemTime(NOW + 61_000)
    delete market[mintOf(55)]
    mockFetch(routes())

    const ghosts = await deadHoldingsOf(WALLET, { mints: [mintOf(55), mintOf(56)] })
    const [listedGhost] = ghosts

    expect(ghosts).toHaveLength(1)
    expect(listedGhost.snapshot.listed).toBe(true)
    expect(burnProofProblemOf(listedGhost)).toBe(null)

    const unlisted = { ...listedGhost, snapshot: { ...listedGhost.snapshot, listed: false } }

    expect(burnProofProblemOf(unlisted)).toContain('does not know this token')
  })

  it('never counts a token as dead when its batch failed', async () => {
    const failing = () => ({ status: 500 })
    mockFetch(routes({ multi: failing }))

    expect(await deadHoldingsOf(WALLET)).toEqual([])
  })

  it('gives up on batches that do not answer in time', async () => {
    const slow = (url) => new Promise((resolve) => setTimeout(() => resolve(multiReply(url)), 300))
    mockFetch(routes({ multi: slow }))

    const startedAt = performance.now()
    const ghosts = await deadHoldingsOf(WALLET, { timeoutMs: 30 })

    expect(ghosts).toEqual([])
    expect(performance.now() - startedAt).toBeLessThan(250)
  })
})

describe('buildTokenView', () => {
  it('sends the quick pet, then full detail, as an adult', async () => {
    mockFetch(routes())
    const views = []

    await buildTokenView({ address: mintOf(49), onPhase: (view) => views.push(view) })

    expect(views.map((view) => view.phase)).toEqual(['quick', 'full'])
    expect(views[1].card.detail).toBe('full')
    expect(views[1].card.state.stage).toBe('adult')
  })

  it('says when Coingecko does not list the address, never calling it a ghost', async () => {
    const { calls } = mockFetch(routes())
    const views = []

    await buildTokenView({ address: WALLET, onPhase: (view) => views.push(view) })

    expect(views.map((view) => view.phase)).toEqual(['full'])
    expect(views[0].card.listed).toBe(false)
    expect(views[0].card.state.stage).not.toBe('ghost')
    expect(views[0].card.state.headline).not.toMatch(/is gone/)
    expect(apiCalls(calls)).not.toContain('/info')
  })

  it('finishes a ghost with full detail, so its check-up never waits forever', async () => {
    mockFetch(routes())
    const views = []

    await buildTokenView({ address: mintOf(55), onPhase: (view) => views.push(view) })

    expect(views.map((view) => view.phase)).toEqual(['quick', 'full'])
    expect(views[1].card.state.stage).toBe('ghost')
    expect(views[1].card.detail).toBe('full')
    expect(speciesOf(views[1].card)).toBe('dog')
  })

  it('answers at once from fresh detail', async () => {
    const { calls } = mockFetch(routes())
    await buildTokenView({ address: mintOf(49), onPhase: () => {} })

    const before = calls.length
    const views = []
    await buildTokenView({ address: mintOf(49), onPhase: (view) => views.push(view) })

    expect(views.map((view) => view.phase)).toEqual(['quick', 'full'])
    expect(views[0].card.detail).toBe('full')
    expect(apiCalls(calls.slice(before))).not.toContain('/info')
  })

  it('sends a token the habitat already showed from memory, before any call', async () => {
    mockFetch(routes())
    await build()

    const { calls } = mockFetch(routes())
    const views = []
    const callsAtFirstView = []

    const onPhase = (view) => {
      callsAtFirstView.push(calls.length)
      views.push(view)
    }

    await buildTokenView({ address: mintOf(3), onPhase })

    expect(views.map((view) => view.phase)).toEqual(['quick', 'full'])
    expect(callsAtFirstView[0]).toBe(0)
    expect(views[0].card.state.address).toBe(mintOf(3))
    expect(views[1].card.detail).toBe('full')
  })
})
