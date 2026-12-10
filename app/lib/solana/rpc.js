import { createDefaultRpcTransport, createSolanaRpcFromTransport } from '@solana/kit'

const DEFAULT_RPC_URL = 'https://api.mainnet-beta.solana.com'
const MAX_ATTEMPTS = 5
const FIRST_WAIT_MS = 500

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const backoffMs = (attempt) => FIRST_WAIT_MS * 2 ** attempt

const isRateLimited = (error) => error?.context?.statusCode === 429

// The public RPC answers 429 quickly when busy. Wait and try again instead of failing the user.
const withRetryOn429 = (transport) => async (config) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await transport(config)
    } catch (error) {
      const giveUp = !isRateLimited(error) || attempt === MAX_ATTEMPTS - 1
      if (giveUp) throw error

      await sleep(backoffMs(attempt))
    }
  }
}

// The URL may hold a private API key, so it is read here on the server and never returned.
const rpcUrl = () => process.env.SOLANA_RPC_URL || DEFAULT_RPC_URL

let cached = null

export const getRpc = () => {
  const url = rpcUrl()
  if (cached?.url === url) return cached.rpc

  const transport = withRetryOn429(createDefaultRpcTransport({ url }))
  const rpc = createSolanaRpcFromTransport(transport)
  cached = { url, rpc }

  return rpc
}

export const fetchWithRetry = async (url, init) => {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, init)
    const giveUp = response.status !== 429 || attempt === MAX_ATTEMPTS - 1
    if (giveUp) return response

    await sleep(backoffMs(attempt))
  }
}
