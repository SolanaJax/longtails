import { PRIORITY, createQueue, retryDelayMs, sendWithRetries } from '@/app/lib/coingecko/queue'

const DEFAULT_RPC_URL = 'https://api.mainnet-beta.solana.com'
const MAX_RETRIES = 3
const TIMEOUT_MS = 20_000

// The public RPC allows about 40 calls of one method per 10 seconds per IP.
const RPC_GAP_MS = 260

let queue = createQueue({ gapMs: RPC_GAP_MS })

// For tests: a fresh queue, optionally with other spacing.
export const resetRpc = ({ gapMs = RPC_GAP_MS } = {}) => {
  queue = createQueue({ gapMs })
}

const rpcUrl = () => process.env.SOLANA_RPC_URL || DEFAULT_RPC_URL

const post = async (body) => {
  try {
    return await fetch(rpcUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
  } catch {
    return { ok: false, status: 0, headers: null }
  }
}

/**
 * One Solana JSON-RPC call with retries on 429, 5xx and network errors. Calls with a lower
 * `priority` start first: a wallet's purchase dates are many calls, so they go as
 * PRIORITY.background and a pet's mint check never waits behind them (it waited 22 s).
 * @param {string} method
 * @param {unknown[]} params
 * @param {{ priority?: number }} [options]
 */
export const rpcCall = async (method, params, { priority = PRIORITY.market } = {}) => {
  const body = { jsonrpc: '2.0', id: 1, method, params }
  const response = await sendWithRetries({
    queue,
    send: () => post(body),
    maxRetries: MAX_RETRIES,
    waitAfter: retryDelayMs,
    priority
  })

  if (!response.ok) throw new Error(`RPC ${ method }: HTTP ${ response.status }`)

  const json = await response.json()
  if (json.error) throw new Error(`RPC ${ method }: ${ json.error.message }`)

  return json.result
}
