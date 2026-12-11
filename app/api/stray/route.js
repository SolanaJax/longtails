import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, jsonOk } from '@/app/lib/api/respond'
import { refreshRwaTokens } from '@/app/lib/coingecko/rwa'
import { utcDayOf } from '@/app/lib/pet/care'
import { strayOf } from '@/app/lib/stray/live'

const allow = createLimiter(LIMITS.stray)

const NO_STRAY = 'No stray came by today.'

// GET /api/stray: today's stray (UTC), one small coin on Solana picked by the date from
// CoinGecko's coin filter, with its pet and full check-up (stray/live.js strayOf). 404 when
// there is none: the plan has no coin filter, or CoinGecko did not answer. Then the habitat
// shows no stray. No coin is ever made up.
export const GET = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  refreshRwaTokens()

  const stray = await strayOf(utcDayOf(Date.now()))

  return stray ? jsonOk(stray) : jsonError(NO_STRAY, 404)
}
