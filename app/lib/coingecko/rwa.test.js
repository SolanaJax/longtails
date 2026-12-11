import { afterEach, describe, expect, it, vi } from 'vitest'
import BUNDLE from '@/app/lib/coingecko/rwa-tokens.json' with { type: 'json' }
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import {
  refreshRwaTokens,
  resetRwaTokens,
  rwaBundleOf,
  rwaLiveOf,
  rwaOf
} from '@/app/lib/coingecko/rwa'
import { isSolanaAddress } from '@/app/lib/solana/address'

const TSLAX = 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const TYPES = ['stock', 'etf', 'commodity']

// Shaped like /rwas/{id}?tokens=true.
const GOLD = {
  id: 'gold',
  symbol: 'xau',
  name: 'Gold',
  asset_type: 'commodity',
  tokens: [
    {
      id: 'tether-gold',
      platforms: { ethereum: '0x68749665ff8d2d112fa859aa293f07a622782f38' },
      issuer_details: { id: 'tether-ecosystem', name: 'Tether' }
    },
    {
      id: 'pax-gold',
      platforms: { ethereum: '0x45804880de22913dafe09f4980848ece6ecbaf78', solana: 'goldMint' },
      issuer_details: { id: 'paxos-ecosystem', name: 'Paxos Global' }
    }
  ]
}

// Shaped like /rwas/issuers/{id}.
const XSTOCKS = {
  id: 'xstocks-ecosystem',
  name: 'xStocks',
  tokens: [
    { id: 'alphabet-xstock', platforms: { ethereum: '0xe92f', solana: 'alphabetMint' } },
    { id: 'evm-only-xstock', platforms: { ethereum: '0x3557' } }
  ]
}

afterEach(() => {
  resetRwaTokens()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('rwaBundleOf', () => {
  it('keeps the tokens on Solana, with the real asset and the issuer of each', () => {
    expect(rwaBundleOf([GOLD])).toEqual({
      goldMint: { issuer: 'Paxos Global', name: 'Gold', symbol: 'XAU', type: 'commodity' }
    })
  })

  it('is empty for an asset with no tokens', () => {
    const ibm = { id: 'ibm', symbol: 'ibm', name: 'IBM', asset_type: 'stock' }

    expect(rwaBundleOf([ibm])).toEqual({})
  })
})

describe('rwaLiveOf', () => {
  it('keeps the tokens on Solana with their issuer and where that came from', () => {
    const answer = { body: XSTOCKS, endpoint: ENDPOINTS.rwaIssuer, fetchedAt: 5 }

    expect([...rwaLiveOf([answer])]).toEqual([
      ['alphabetMint', {
        issuer: 'xStocks',
        name: null,
        symbol: null,
        type: null,
        source: { endpoint: ENDPOINTS.rwaIssuer, fetchedAt: 5 }
      }]
    ])
  })
})

describe('the bundled list', () => {
  const rows = Object.entries(BUNDLE.tokens)

  it('holds over a thousand tokens, each a Solana mint with an issuer, an asset and a type', () => {
    expect(rows.length).toBeGreaterThan(1000)

    for (const [mint, row] of rows) {
      expect(isSolanaAddress(mint), mint).toBe(true)
      expect(row.issuer, mint).toBeTruthy()
      expect(row.name, mint).toBeTruthy()
      expect(row.symbol, mint).toBe(row.symbol.toUpperCase())
      expect(TYPES, mint).toContain(row.type)
    }
  })

  it('says when it was built', () => {
    expect(Number.isFinite(Date.parse(BUNDLE.fetchedAt))).toBe(true)
  })
})

describe('rwaOf', () => {
  it('knows a bundled token, with the call and the day the list was built', () => {
    expect(rwaOf(TSLAX)).toEqual({
      issuer: 'xStocks',
      name: 'Tesla',
      symbol: 'TSLA',
      type: 'stock',
      source: { endpoint: ENDPOINTS.rwaAsset, fetchedAt: Date.parse(BUNDLE.fetchedAt) }
    })
  })

  it('is null for a coin that is not a tokenized asset', () => {
    expect(rwaOf(BONK)).toBeNull()
  })
})

describe('refreshRwaTokens', () => {
  const answerOf = (url) => {
    const body = url.endsWith('/rwas/issuers/list')
      ? [{ id: 'xstocks-ecosystem', name: 'xStocks' }]
      : XSTOCKS

    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  }

  it('asks for nothing without a key', () => {
    vi.stubEnv('COINGECKO_API_KEY', '')

    const fetchMock = vi.spyOn(globalThis, 'fetch')

    refreshRwaTokens()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('adds the tokens the issuers have made since, once a day', async () => {
    vi.stubEnv('COINGECKO_API_KEY', 'test-key')
    vi.stubEnv('COINGECKO_API_PLAN', 'pro')

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      return answerOf(String(url))
    })

    expect(rwaOf('alphabetMint')).toBeNull()

    refreshRwaTokens()
    await vi.waitFor(() => expect(rwaOf('alphabetMint')).not.toBeNull())

    expect(rwaOf('alphabetMint')).toMatchObject({ issuer: 'xStocks', name: null, type: null })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    refreshRwaTokens()

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
