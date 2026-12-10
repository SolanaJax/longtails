import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAddress } from '@/app/lib/solana/testAddresses'

const { fetchWalletPnl } = vi.hoisted(() => ({ fetchWalletPnl: vi.fn() }))

vi.mock('@/app/lib/coingecko/endpoints', () => ({ fetchWalletPnl }))

const { GET } = await import('@/app/api/bought/[address]/route')

const WALLET = fakeAddress(1)
const MINT = fakeAddress(2)

const call = (address, ip = 'visitor') => {
  const request = new Request(`http://localhost/api/bought/${ address }`, {
    headers: { 'x-real-ip': ip }
  })

  return GET(request, { params: Promise.resolve({ address }) })
}

const STATS = [
  {
    address: MINT,
    total_buy_count: 2,
    total_sell_count: 0,
    average_buy_price_usd: '0.5000000000001',
    average_sell_price_usd: '0.0'
  }
]

describe('GET /api/bought/{wallet}', () => {
  beforeEach(() => {
    fetchWalletPnl.mockReset()
  })

  it('answers the trade rows and where they came from', async () => {
    fetchWalletPnl.mockResolvedValue({
      body: { data: { attributes: { token_stats: STATS } } },
      fetchedAt: 123
    })

    const response = await call(WALLET, 'a')
    const answer = await response.json()

    expect(response.status).toBe(200)
    expect(fetchWalletPnl).toHaveBeenCalledWith(WALLET)
    expect(answer).toEqual({
      tokens: [
        { mint: MINT, buys: 2, sells: 0, averageBuyUsd: 0.5000000000001, averageSellUsd: null }
      ],
      source: { endpoint: '/onchain/wallets/{address}/pnl', fetchedAt: 123 }
    })
  })

  it('refuses something that is not a wallet address, without a call', async () => {
    const response = await call('not-a-wallet', 'b')

    expect(response.status).toBe(400)
    expect(fetchWalletPnl).not.toHaveBeenCalled()
  })

  it('answers a plain 502 when CoinGecko fails', async () => {
    fetchWalletPnl.mockRejectedValue(Object.assign(new Error('raw upstream text'), { status: 403 }))

    const response = await call(WALLET, 'c')
    const answer = await response.json()

    expect(response.status).toBe(502)
    expect(answer.error).not.toContain('raw upstream text')
  })

  it('slows down one visitor who asks too often', async () => {
    fetchWalletPnl.mockResolvedValue({ body: {}, fetchedAt: 1 })

    const statuses = []
    for (let index = 0; index < 21; index += 1) statuses.push((await call(WALLET, 'd')).status)

    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true)
    expect(statuses[20]).toBe(429)
  })
})
