import { isUnlistedCard } from '@/app/lib/care/book'
import { orNull } from '@/app/lib/coingecko/client'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { fetchCoin, fetchSmallCoins } from '@/app/lib/coingecko/endpoints'
import { rwaOf } from '@/app/lib/coingecko/rwa'
import { isStablecoin } from '@/app/lib/coingecko/stablecoins'
import { buildTokenView } from '@/app/lib/habitat'
import { STAGE } from '@/app/lib/pet/engine/names'
import { STRAY_POOL, strayFactsOf, strayMintOf, strayOrderOf } from '@/app/lib/stray/pick'

// The day's stray from Coingecko, server only: the filter's list, then the day's order down
// to the first coin that was born on Solana, is no stablecoin or tokenized stock, and that the
// app can draw and check. The pick is kept for the day. Its numbers and its pet are read again
// on every ask, from calls that are cached.

// How far down the day's order the search goes. Each try is one /coins/{id} call.
const TRIES = 6

const picks = new Map()

const mintOf = async (coinId) => {
  const answer = await orNull(fetchCoin(coinId))
  const mint = answer ? strayMintOf(answer.body) : null
  if (!mint || rwaOf(mint) || isStablecoin(mint, coinId)) return null

  return mint
}

const NO_FACE = [STAGE.EGG, STAGE.GHOST]

// The token's pet with its full check-up, or null when the app cannot show one: Coingecko's
// onchain data does not list it, it has no pool, or it is an egg or a ghost.
const petOf = async (mint) => {
  let last = null

  try {
    await buildTokenView({ address: mint, onPhase: (view) => { last = view } })
  } catch {
    return null
  }

  const card = last?.card
  if (!card || isUnlistedCard(card)) return null

  const { state } = card
  const usable = state.hasPool && !NO_FACE.includes(state.stage)

  return usable ? state : null
}

const firstUsable = async (coins) => {
  for (const coin of coins) {
    const mint = await mintOf(coin.id)
    const state = mint ? await petOf(mint) : null
    if (state) return { coin, mint, state }
  }

  return null
}

const keepOnly = (day, pick) => {
  picks.clear()
  picks.set(day, pick)
}

/**
 * The stray of UTC day `day`: { day, mint, coinId, symbol, name, marketCapUsd, volume24hUsd,
 * change24h, pool, state, source }. `state` is the stray's full PetState, `pool` what the
 * filter was asked for. Null when the plan has no coin filter (it needs a paid key), a call
 * failed or no coin in the day's order can be shown.
 * @param {string} day
 */
export const strayOf = async (day) => {
  const list = await orNull(fetchSmallCoins(STRAY_POOL))
  if (!Array.isArray(list?.body)) return null

  const kept = picks.get(day) ?? null
  const listed = kept && list.body.find((coin) => coin.id === kept.coin.id)
  const found = kept
    ? { coin: listed ?? kept.coin, mint: kept.mint, state: await petOf(kept.mint) }
    : await firstUsable(strayOrderOf(list.body, day).slice(0, TRIES))

  if (!found?.state) return null

  keepOnly(day, { coin: found.coin, mint: found.mint })

  return {
    day,
    mint: found.mint,
    ...strayFactsOf(found.coin),
    pool: STRAY_POOL,
    state: found.state,
    source: { endpoints: [ENDPOINTS.megafilter, ENDPOINTS.coin], fetchedAt: list.fetchedAt }
  }
}

// For tests.
export const resetStray = () => picks.clear()
