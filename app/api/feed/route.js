import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { failureResponse, jsonError, jsonOk, readJsonBody } from '@/app/lib/api/respond'
import { cleanAddress, cleanUsdCents } from '@/app/lib/api/validate'
import { buildFeedTransaction } from '@/app/lib/solana'

const BAD_REQUEST = 'A feed needs your wallet, the token, and an amount in dollars like 5 or 2.50.'

const allow = createLimiter(LIMITS.feed)

// POST /api/feed { owner, mint, usd }: an unsigned, test-run buy of the token with the wallet's
// USDC, and its quote. The browser shows the quote, and only signs after the person says yes.
export const POST = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const body = await readJsonBody(request)
  const { owner: rawOwner, mint: rawMint, usd } = body ?? {}
  const owner = cleanAddress(rawOwner)
  const mint = cleanAddress(rawMint)
  const usdCents = cleanUsdCents(usd)
  if (!owner || !mint || usdCents === null) return jsonError(BAD_REQUEST, 400)

  try {
    return jsonOk(await buildFeedTransaction({ owner, mint, usdCents }))
  } catch (error) {
    return failureResponse(error)
  }
}
