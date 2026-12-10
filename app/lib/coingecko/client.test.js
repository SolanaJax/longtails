import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callApi, isPlanError, resetClient } from '@/app/lib/coingecko/client'
import { ENDPOINTS, planOf, requestOf } from '@/app/lib/coingecko/config'
import { mockFetch, ok } from '@/app/lib/coingecko/fixtures'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

const usePlan = (key, plan) => {
  vi.stubEnv('COINGECKO_API_KEY', key)
  vi.stubEnv('COINGECKO_API_PLAN', plan)
}

beforeEach(() => resetClient({ gapMs: 0, backoffMs: 5 }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('planOf', () => {
  it('is public with no key, whatever the plan says', () => {
    usePlan('', 'pro')
    expect(planOf()).toBe('public')
  })

  it('is demo only when asked, and pro for any other key', () => {
    usePlan('CG-key', 'demo')
    expect(planOf()).toBe('demo')

    usePlan('CG-key', '')
    expect(planOf()).toBe('pro')

    usePlan('CG-key', 'PRO')
    expect(planOf()).toBe('pro')
  })
})

describe('requestOf', () => {
  it('uses the pro host and header with the /onchain prefix', () => {
    usePlan('secret', 'pro')
    const request = requestOf(ENDPOINTS.tokenInfo, { address: BONK })

    expect(request.url).toBe(
      `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${ BONK }/info`
    )

    expect(request.headers['x-cg-pro-api-key']).toBe('secret')
  })

  it('uses the demo host and header', () => {
    usePlan('secret', 'demo')
    const request = requestOf(ENDPOINTS.tokensMulti, { addresses: 'a,b' }, { include: 'top_pools' })

    expect(request.url).toBe(
      'https://api.coingecko.com/api/v3/onchain/networks/solana/tokens/multi/a,b?include=top_pools'
    )

    expect(request.headers['x-cg-demo-api-key']).toBe('secret')
  })

  it('drops /onchain and sends no key on the keyless API', () => {
    usePlan('', '')
    const request = requestOf(ENDPOINTS.tokenPrices, { addresses: BONK }, { x: true, y: null })

    expect(request.url).toBe(
      `https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price/${ BONK }?x=true`
    )

    expect(Object.keys(request.headers)).toEqual(['accept'])
  })

  it('refuses Analyst endpoints and non-onchain paths below the pro plan', () => {
    usePlan('', '')
    expect(requestOf(ENDPOINTS.news)).toBeNull()
    expect(requestOf(ENDPOINTS.holdersChart, { address: BONK })).toBeNull()

    usePlan('secret', 'demo')
    expect(requestOf(ENDPOINTS.walletBalances, { address: BONK })).toBeNull()

    usePlan('secret', 'pro')
    expect(requestOf(ENDPOINTS.news).url).toBe('https://pro-api.coingecko.com/api/v3/news')
  })
})

describe('callApi', () => {
  it('returns the body with its endpoint and time', async () => {
    usePlan('', '')
    mockFetch([{ url: '/info', respond: ok({ data: { id: 1 } }) }])

    const response = await callApi(ENDPOINTS.tokenInfo, { params: { address: BONK } })

    expect(response.body).toEqual({ data: { id: 1 } })
    expect(response.endpoint).toBe('/onchain/networks/solana/tokens/{address}/info')
    expect(response.fetchedAt).toBeTypeOf('number')
  })

  it('retries a 429 and honours Retry-After', async () => {
    usePlan('', '')
    let attempts = 0

    const { calls } = mockFetch([{
      url: '/info',
      respond: () => {
        attempts += 1

        return attempts === 1
          ? { status: 429, headers: { 'retry-after': '1' } }
          : { status: 200, body: { data: 'ok' } }
      }
    }])

    const started = Date.now()
    const response = await callApi(ENDPOINTS.tokenInfo, { params: { address: BONK } })

    expect(response.body.data).toBe('ok')
    expect(calls).toHaveLength(2)
    expect(Date.now() - started).toBeGreaterThanOrEqual(950)
  })

  it('treats Retry-After: 0 as missing and backs off', async () => {
    usePlan('', '')
    let attempts = 0

    const { calls } = mockFetch([{
      url: '/info',
      respond: () => {
        attempts += 1

        return attempts < 3
          ? { status: 429, headers: { 'retry-after': '0' } }
          : { status: 200, body: { data: 'ok' } }
      }
    }])

    await callApi(ENDPOINTS.tokenInfo, { params: { address: BONK } })

    expect(calls).toHaveLength(3)
  })

  it('gives up after three retries', async () => {
    usePlan('', '')
    const { calls } = mockFetch([{ url: '/info', respond: () => ({ status: 503 }) }])

    await expect(callApi(ENDPOINTS.tokenInfo, { params: { address: BONK } }))
      .rejects.toMatchObject({ status: 503 })

    expect(calls).toHaveLength(4)
  })

  it('remembers a plan error and stops calling that endpoint', async () => {
    usePlan('secret', 'pro')
    const { calls } = mockFetch([{
      url: '/holders_chart',
      respond: () => ({ status: 403, body: { status: { error_code: 10005 } } })
    }])

    const first = await callApi(ENDPOINTS.holdersChart, { params: { address: BONK } })
      .catch((error) => error)

    const second = await callApi(ENDPOINTS.holdersChart, { params: { address: 'other' } })
      .catch((error) => error)

    expect(isPlanError(first)).toBe(true)
    expect(isPlanError(second)).toBe(true)
    expect(calls).toHaveLength(1)
  })

  it('does not call Analyst endpoints at all on the keyless plan', async () => {
    usePlan('', '')
    const { calls } = mockFetch([])

    const error = await callApi(ENDPOINTS.news).catch((caught) => caught)

    expect(isPlanError(error)).toBe(true)
    expect(calls).toHaveLength(0)
  })

  it('does not retry a 404', async () => {
    usePlan('', '')
    const { calls } = mockFetch([])

    await expect(callApi(ENDPOINTS.tokenInfo, { params: { address: 'x' } }))
      .rejects.toMatchObject({ status: 404 })

    expect(calls).toHaveLength(1)
  })
})

describe('callApi and the key', () => {
  it('never puts the key in an error message', async () => {
    usePlan('CG-secret-key', 'pro')
    mockFetch([{
      url: '/info',
      respond: () => ({
        status: 401,
        body: { status: { error_message: 'Bad key CG-secret-key for this plan' } }
      })
    }])

    const error = await callApi(ENDPOINTS.tokenInfo, { params: { address: BONK } })
      .catch((caught) => caught)

    expect(error.message).not.toContain('CG-secret-key')
    expect(error.message).toContain('[key]')
  })

  it('drops a call whose page went away before it started', async () => {
    usePlan('', '')
    const { calls } = mockFetch([{ url: '/info', respond: ok({ data: 1 }) }])
    const controller = new AbortController()
    controller.abort()

    const error = await callApi(ENDPOINTS.tokenInfo, {
      params: { address: BONK },
      signal: controller.signal
    }).catch((caught) => caught)

    expect(error.name).toBe('AbortError')
    expect(calls).toHaveLength(0)
  })
})

describe('callApi under a rate limit', () => {
  it('waits longer with every 429 in a row, across calls', async () => {
    resetClient({ gapMs: 0, backoffMs: 40 })
    usePlan('', '')
    let replies = 0

    mockFetch([{
      url: '/info',
      respond: () => {
        replies += 1

        return replies <= 2
          ? { status: 429 }
          : { status: 200, body: { data: 'ok' } }
      }
    }])

    const started = Date.now()
    await Promise.all([
      callApi(ENDPOINTS.tokenInfo, { params: { address: 'a' } }),
      callApi(ENDPOINTS.tokenInfo, { params: { address: 'b' } })
    ])

    expect(Date.now() - started).toBeGreaterThanOrEqual(75)
  })
})
