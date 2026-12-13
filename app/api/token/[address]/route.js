import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, streamLines } from '@/app/lib/api/respond'
import { cleanAddress } from '@/app/lib/api/validate'
import { refreshRwaTokens } from '@/app/lib/coingecko/rwa'
import { buildTokenView } from '@/app/lib/habitat'
import { stopWhenGone } from '@/app/lib/habitat/stream'

const BAD_TOKEN = 'That does not look like a Solana token address.'

const allow = createLimiter(LIMITS.token)

// GET /api/token/{mint}: NDJSON, the quick pet first, then the one with full detail.
export const GET = async (request, { params }) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const { address: raw } = await params
  const address = cleanAddress(raw)
  if (!address) return jsonError(BAD_TOKEN, 400)

  refreshRwaTokens()

  return streamLines((send, cancelled) => {
    const { signal, sendWhileOpen } = stopWhenGone(request, send, cancelled)

    return buildTokenView({ address, onPhase: sendWhileOpen, signal })
  })
}
