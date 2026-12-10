import { ENDPOINTS } from '@/app/lib/coingecko'
import { fetchWalletPnl } from '@/app/lib/coingecko/endpoints'
import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, jsonOk, plainMessageOf } from '@/app/lib/api/respond'
import { cleanAddress } from '@/app/lib/api/validate'
import { tradeRowsOf } from '@/app/lib/bought'

const BAD_WALLET = 'That does not look like a Solana wallet address.'

const allow = createLimiter(LIMITS.bought)

// GET /api/bought/{wallet}: how the wallet bought and sold each token on exchanges (tradeRowsOf),
// for the pet sheet's "How it was bought". One CoinGecko call at detail priority, kept 10
// minutes, asked only once a pet sheet opens, so it never slows the habitat. Any failure
// (no Analyst plan, a timeout) is a 502 and the sheet shows no section.
export const GET = async (request, { params }) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const { address: raw } = await params
  const address = cleanAddress(raw)
  if (!address) return jsonError(BAD_WALLET, 400)

  try {
    const { body, fetchedAt } = await fetchWalletPnl(address)

    return jsonOk({
      tokens: tradeRowsOf(body),
      source: { endpoint: ENDPOINTS.walletPnl, fetchedAt }
    })
  } catch (error) {
    return jsonError(plainMessageOf(error), 502)
  }
}
