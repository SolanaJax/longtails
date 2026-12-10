import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { failureResponse, jsonError, jsonOk, readJsonBody } from '@/app/lib/api/respond'
import { cleanAddress, fractionOfPercent } from '@/app/lib/api/validate'
import { buildSellTransaction } from '@/app/lib/solana'

const BAD_REQUEST = 'A sale needs your wallet, the token, and 25, 50 or 100 percent.'

const allow = createLimiter(LIMITS.sell)

// POST /api/sell { owner, mint, percent }: an unsigned, test-run sale into USDC and its
// quote. The browser shows the quote, and only signs after the person says yes.
export const POST = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const body = await readJsonBody(request)
  const { owner: rawOwner, mint: rawMint, percent } = body ?? {}
  const owner = cleanAddress(rawOwner)
  const mint = cleanAddress(rawMint)
  const fraction = fractionOfPercent(percent)
  if (!owner || !mint || !fraction) return jsonError(BAD_REQUEST, 400)

  try {
    return jsonOk(await buildSellTransaction({ owner, mint, fraction }))
  } catch (error) {
    return failureResponse(error)
  }
}
