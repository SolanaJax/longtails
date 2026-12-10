import { jsonError, jsonOk, plainMessageOf } from '@/app/lib/api/respond'
import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { cleanBlockHeight, cleanSignatureList } from '@/app/lib/api/validate'
import { checkSignatures } from '@/app/lib/solana'

const BAD_REQUEST = 'That does not look like a transaction signature.'

// The money screens ask every 2 seconds while they wait, so this leaves plenty of room.
const allow = createLimiter(LIMITS.status)

/**
 * GET ?signatures=a,b&until=<lastValidBlockHeight>: where each sent transaction stands.
 * Answers { results: [{ signature, outcome }] } with outcome confirmed, failed, pending or
 * expired. Shared by the sell and lay to rest status routes.
 */
export const signatureStatusResponse = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const { searchParams } = new URL(request.url)
  const signatures = cleanSignatureList(searchParams.get('signatures'))
  const lastValidBlockHeight = cleanBlockHeight(searchParams.get('until'))
  if (!signatures) return jsonError(BAD_REQUEST, 400)

  try {
    return jsonOk({ results: await checkSignatures({ signatures, lastValidBlockHeight }) })
  } catch (error) {
    return jsonError(plainMessageOf(error), 502)
  }
}
