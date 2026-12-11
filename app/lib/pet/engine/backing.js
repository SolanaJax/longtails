// Some tokens are a claim on something else: staked SOL, a coin from another chain, dollars or
// a real stock. For those, minting more is how the token works (new ones are made when someone
// stakes or pays in), the issuer can often freeze, and the top wallets are mostly pools, apps
// and custodians. So those checks cost nothing for them.
//
// Read from the Coingecko coin id and the GeckoTerminal categories, never from the name, which
// anyone can pick: a memecoin called 'Staked Doge' is still a memecoin. Token info categories
// were empty for INF, cbBTC, JitoSOL and USDC on 2026-12-06, so the coin id does most of it.
// A tokenized stock, fund or commodity is read from Coingecko's real world asset data
// (`rwa` on the snapshot, see coingecko/rwa.js), which knows every issuer's tokens: by coin id
// alone, SpaceX xStock ('spacex-xstocks') and every Backpack or Ondo stock were missed.

export const BACKING = {
  stablecoin: 'stablecoin',
  bridged: 'bridged',
  wrapped: 'wrapped',
  staking: 'staking',
  tokenized: 'tokenized'
}

const STAKING_COINS = new Set(['msol', 'bsol', 'jitosol'])
const TOKENIZED_COINS = new Set(['pax-gold', 'tether-gold'])

const coinIdMatches = (pattern) => (token) => pattern.test(token.coinId ?? '')

const categoryMatches = (pattern) => (token) => {
  return (token.categories ?? []).some((category) => pattern.test(category))
}

const isStable = (token) => token.isStablecoin === true

const isBridged = coinIdMatches(/bridged|wormhole/)

const isWrapped = (token) => Boolean(token.asset) || coinIdMatches(/wrapped/)(token)

const isStaking = (token) => {
  return STAKING_COINS.has(token.coinId) ||
    coinIdMatches(/staked|liquid-staking/)(token) ||
    categoryMatches(/liquid staking/i)(token)
}

const isTokenized = (token) => {
  return Boolean(token.rwa) ||
    TOKENIZED_COINS.has(token.coinId) ||
    coinIdMatches(/-xstock$/)(token) ||
    categoryMatches(/tokenized/i)(token)
}

// First match wins: a bridged stablecoin is a stablecoin, a bridged wrapped coin is bridged.
const BACKING_ROWS = [
  { kind: BACKING.stablecoin, isMatch: isStable },
  { kind: BACKING.bridged, isMatch: isBridged },
  { kind: BACKING.wrapped, isMatch: isWrapped },
  { kind: BACKING.staking, isMatch: isStaking },
  { kind: BACKING.tokenized, isMatch: isTokenized }
]

/**
 * What backs the token, a key of BACKING, or null for a token backed by nothing but demand.
 * Takes a TokenSnapshot.
 */
export const backingOf = (snapshot) => {
  const row = BACKING_ROWS.find((candidate) => candidate.isMatch(snapshot ?? {}))

  return row ? row.kind : null
}
