import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, streamLines } from '@/app/lib/api/respond'
import { cleanAddress } from '@/app/lib/api/validate'
import { refreshRwaTokens } from '@/app/lib/coingecko/rwa'
import { buildHabitat } from '@/app/lib/habitat'
import { stopWhenGone } from '@/app/lib/habitat/stream'
import { readHoldings } from '@/app/lib/holdings'
import {
  POPULAR_WALLET,
  isPopularWallet,
  popularDatesOf,
  popularHoldingsOf
} from '@/app/lib/popular'

const BAD_WALLET = 'That does not look like a Solana wallet address.'
const WALLET_FAILED = 'We could not read this wallet right now. Please try again in a minute.'

const allow = createLimiter(LIMITS.habitat)

const holdingsOrNull = async (wallet, fresh) => {
  try {
    return (await readHoldings(wallet, { fresh })).holdings
  } catch {
    return null
  }
}

// The popular coins (popular.js) are a list of pretend bags, not a wallet: the list takes the
// place of the wallet read and of the purchase date lookups.
const popularInput = () => {
  const now = Date.now()

  return {
    wallet: POPULAR_WALLET,
    holdings: popularHoldingsOf(now),
    knownDates: popularDatesOf(now)
  }
}

const walletInput = async (address, fresh) => {
  const wallet = cleanAddress(address)
  if (!wallet) return { error: jsonError(BAD_WALLET, 400) }

  const holdings = await holdingsOrNull(wallet, fresh)
  if (!holdings) return { error: jsonError(WALLET_FAILED, 502) }

  return { wallet, holdings, knownDates: null }
}

// GET /api/habitat/{wallet}: NDJSON, one habitat per pass. ?poll=1 sends only the last one.
// ?fresh=1 reads the wallet's tokens again instead of using the copy from the last few
// minutes, for example right after a sell. /api/habitat/popular is the popular coins.
export const GET = async (request, { params }) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const { address } = await params
  const query = new URL(request.url).searchParams
  const fresh = query.get('fresh') === '1'

  const input = isPopularWallet(address)
    ? popularInput()
    : await walletInput(address, fresh)

  if (input.error) return input.error

  refreshRwaTokens()

  const lastOnly = query.get('poll') === '1'

  return streamLines((send, cancelled) => {
    const { signal, sendWhileOpen } = stopWhenGone(request, send, cancelled)

    return buildHabitat({ ...input, onPhase: sendWhileOpen, lastOnly, signal })
  })
}
