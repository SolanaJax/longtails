import { rngOf } from '@/app/lib/seeded'

// The day's stray: one small coin on Solana the player does not hold, which walks into the
// habitat and asks one question from its own check-up. It comes from Coingecko's coin filter
// (/coins/megafilter): the 20 small coins on Solana that traded the most in the last 24 hours.
// The date picks one, so nobody chooses it and it is no tip. Pure.

// What the filter is asked for. Small: a market cap in this range. Busy: at least this much
// traded in 24 hours, so the stray has real pools and a check-up worth reading.
export const STRAY_POOL = {
  minMarketCapUsd: 250_000,
  maxMarketCapUsd: 5_000_000,
  minVolumeUsd: 100_000
}

const numberOf = (value) => (Number.isFinite(value) ? value : null)

const isCoinRow = (coin) => typeof coin?.id === 'string' && coin.id.length > 0

/**
 * One row of the filter's answer as the facts the stray's card shows.
 * @param {Object} coin
 */
export const strayFactsOf = (coin) => ({
  coinId: coin.id,
  symbol: String(coin.symbol ?? '').toUpperCase(),
  name: String(coin.name ?? ''),
  marketCapUsd: numberOf(coin.market_cap),
  volume24hUsd: numberOf(coin.total_volume),
  change24h: numberOf(coin.price_change_percentage_24h)
})

/**
 * The filter's coins in the day's order, the stray first. Each coin gets its own number from
 * the day and its id, so a coin joining or leaving the list during the day moves no other coin.
 * @param {Object[]} coins
 * @param {string} day A UTC day like 2026-12-11
 */
export const strayOrderOf = (coins, day) => {
  const numberedOf = (coin) => ({ coin, number: rngOf(['stray', day, coin.id].join('|')).next() })
  const byNumber = (a, b) => a.number - b.number

  return coins
    .filter(isCoinRow)
    .map(numberedOf)
    .sort(byNumber)
    .map((row) => row.coin)
}

const STABLECOINS = 'Stablecoins'

/**
 * The Solana address of a coin born on Solana, from its own Coingecko page (/coins/{id}). Null
 * for a coin born on another chain (its Solana token is a bridged copy with thin pools, and
 * its check-up would say more about the bridge than the coin) and for a stablecoin.
 * @param {Object|null} coin
 */
export const strayMintOf = (coin) => {
  const mint = coin?.platforms?.solana
  const bornHere = coin?.asset_platform_id === 'solana'
  const stable = (coin?.categories ?? []).includes(STABLECOINS)
  const hasMint = typeof mint === 'string' && mint.length > 0

  return bornHere && hasMint && !stable ? mint : null
}
