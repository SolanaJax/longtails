import { createCache } from '@/app/lib/coingecko/cache'
import { rpcCall } from '@/app/lib/holdings/rpc'

// Coingecko's token info says null for both authorities of some tokens: cbBTC and LIT on
// 2026-12-06, which both have a mint authority, and cbBTC a freeze authority too. Solana
// itself always knows, so for those the mint account is read instead.

// What the check-up shows as the call behind the value.
export const MINT_ACCOUNT_SOURCE = 'Solana RPC getAccountInfo'

// Authorities are set when a token is made and rarely change after.
const TTL_MS = 6 * 3_600_000

const cache = createCache({ maxEntries: 5_000 })

const authoritiesOf = async (mint) => {
  const result = await rpcCall('getAccountInfo', [mint, { encoding: 'jsonParsed' }])
  const info = result?.value?.data?.parsed?.info
  if (!info) throw new Error('Not a mint account')

  return {
    hasMintAuthority: Boolean(info.mintAuthority),
    hasFreezeAuthority: Boolean(info.freezeAuthority),
    source: { endpoint: MINT_ACCOUNT_SOURCE, fetchedAt: Date.now() }
  }
}

/**
 * Whether more of a token can be minted and whether it can be frozen, read from its mint
 * account on Solana: { hasMintAuthority, hasFreezeAuthority, source }. Throws when the
 * account cannot be read.
 * @param {string} mint
 */
export const loadMintAuthorities = (mint) => cache.remember(mint, TTL_MS, () => authoritiesOf(mint))

// For tests.
export const resetMintAuthorities = () => cache.clear()
