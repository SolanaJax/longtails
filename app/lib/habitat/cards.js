import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { maskName } from '@/app/lib/format'
import { valueKindOf } from '@/app/lib/bag'
import { bagSaleOf, cantSellOf, copycatOf } from '@/app/lib/habitat/copycats'
import { WSOL } from '@/app/lib/holdings/parse'
import { derivePetState } from '@/app/lib/pet/engine'
import { isFreshNews } from '@/app/lib/pet/engine/signals'
import { STAGE } from '@/app/lib/pet/engine/names'

// A pet card is what the API sends for one token: the engine's PetState plus the few extra
// facts the pet sheet needs (where the chart comes from, links, news, whether it can be sold).
// The state also says when the token is a copycat of a well-known coin (`copycat: { of }`).

const NEWS_SHOWN = 3

// The stories the sheet's News row lists: every one from the last 24 hours, the same ones the
// headline counts ("SOL is in the news. 7 new stories in the last 24 hours." next to "News 7
// stories", not 3), else the 3 newest.
const newsShownOf = (snapshot, now) => {
  const news = snapshot?.news ?? []
  const fresh = news.filter(isFreshNews(now))

  return fresh.length > 0 ? fresh : news.slice(0, NEWS_SHOWN)
}

const WRAPPED_SOL_2022 = '9pan9bMn5HatX4EJdBwg9VgCa7Uz5HL8N1m5D3NdXejP'

// The sell code refuses these, so the sheet hides trim and sell for them and says why.
export const NOT_SOLD_HERE = {
  [USDC]: 'USDC is the food bowl, so it is never sold here.',
  [WSOL]: 'SOL pays the network fees, so it is never sold here.',
  [WRAPPED_SOL_2022]: 'SOL pays the network fees, so it is never sold here.'
}

// quick: batched data only. partial: full detail ran out of time, more is on its way.
export const DETAIL = {
  quick: 'quick',
  partial: 'partial',
  full: 'full'
}

const factsOf = (snapshot) => ({
  priceUsd: snapshot?.priceUsd ?? null,
  marketCapUsd: snapshot?.marketCapUsd ?? null,
  fdvUsd: snapshot?.fdvUsd ?? null,
  liquidityUsd: snapshot?.liquidityUsd ?? null
})

// What one sale of the bag fetches, from the share the sheet prints (bagSale.fetches) of the
// listed value, or null when bagSale says nothing.
const saleUsdOf = (holding, bagSale) => {
  const listed = holding?.listedValueUsd ?? holding?.valueUsd
  if (!bagSale || !Number.isFinite(listed)) return null

  return listed * bagSale.fetches / 100
}

// The tile and the wallet's total show one number for a big bag: the smaller of the pools cap
// (valueUsd) and what one sale fetches. `saleUsd` keeps the sale's own number, and
// `listedValueUsd` the listed one (a holding without it was not capped, so it is valueUsd).
// `valueKind` says which number `valueUsd` is (valueKindOf), so a tile can say "about" or "up to".
// A ghost's bag is 'ghost': it can't be sold, so the screens show no dollars for it.
const kindOfBag = (state) => {
  return state.stage === STAGE.GHOST
    ? 'ghost'
    : valueKindOf(state.holding)
}

const withValueKind = (state) => {
  if (!state.holding) return state

  return { ...state, holding: { ...state.holding, valueKind: kindOfBag(state) } }
}

const withSaleValue = (state, bagSale) => {
  const saleUsd = saleUsdOf(state.holding, bagSale)
  if (saleUsd === null) return withValueKind(state)

  const { valueUsd, listedValueUsd = valueUsd } = state.holding
  const smaller = Number.isFinite(valueUsd) ? Math.min(valueUsd, saleUsd) : saleUsd
  const holding = { ...state.holding, valueUsd: smaller, listedValueUsd, saleUsd }

  return withValueKind({ ...state, holding })
}

export const NO_POOL_CHART_LINE = 'No pool trades it, so there is no price line to draw.'

// The pet sheet's chart comes from the token's top pool. With no pool there are no candles, so
// the sheet can skip the call and print `line` in the Price row instead of a tap that opens
// nothing (a tester, TROLY).
const chartFieldOf = (snapshot) => {
  return snapshot?.topPoolAddress
    ? { can: true, why: null, line: null }
    : { can: false, why: 'noPool', line: NO_POOL_CHART_LINE }
}

const tradeCountOf = (txns) => {
  if (!txns) return null

  return (txns.buys ?? 0) + (txns.sells ?? 0)
}

// A coin Coingecko lists also trades off Solana, so $0 in its Solana pools does not mean nobody
// traded it. Only Coingecko's own volume for the coin can say that.
const isPoolsOnlyZero = (snapshot) => {
  const source = snapshot?.sources?.['volumeUsd.h24']?.endpoint ?? null

  return Boolean(snapshot?.coinId) && source !== ENDPOINTS.coinMarkets
}

// CULTURE had $0 traded in a day and no trade count, next to a $403 bag: nobody was buying.
// A missing volume is not a $0 one: it stays unknown.
const tradedTodayOf = (snapshot) => {
  const volume = snapshot?.volumeUsd?.h24 ?? null
  const trades = tradeCountOf(snapshot?.txns?.h24)
  if (volume > 0 || trades > 0) return true

  const knownZero = volume === 0 && !isPoolsOnlyZero(snapshot)

  return knownZero
    ? false
    : null
}

/**
 * `acquiredAtStatus` says how sure the stage is: 'known' (from the purchase date), 'loading'
 * (the date is still being looked up) or 'unknown'. Null for a token with no holding.
 * `listed` is false when CoinGecko does not know the token (its numbers are all unknown), true
 * when it does, null when the market call did not answer. `cantSell` says why the token likely
 * can't be sold (cantSellOf), or is null. `bagSale` says what one sale of a bag from 10% to 100%
 * of its pools would fetch (bagSaleOf), or is null. For such a bag `state.holding.valueUsd` is
 * the smaller of the pools cap and what that one sale fetches, and `state.holding.saleUsd` the
 * sale's own number, so the tile and the wallet's total show what the sheet says. Every holding
 * has `valueKind`: 'sale' (say "about"), 'pools' (say "up to"), 'listed', or 'ghost' for a
 * ghost's bag, which shows "Can't be sold" and no dollars (bag.js).
 * `chart` says whether the sheet can draw a price chart: `{ can: true, why: null }`, or
 * `{ can: false, why: 'noPool' }` for a token with no pool to read candles from.
 * `tradedToday` is false when nobody traded the token in the last 24 hours ($0 volume), true
 * when someone did, null when not known (no volume, or $0 in the Solana pools of a coin that
 * Coingecko lists). The wallet's worth total leaves the false ones out.
 * @param {Object} input
 * @param {import('@/app/lib/pet/contract').TokenSnapshot} input.snapshot
 * @param {import('@/app/lib/pet/contract').Holding|null} input.holding
 * @param {import('@/app/lib/pet/contract').HistoryPoint[]} input.history
 * @param {number} input.now
 * @param {'quick'|'partial'|'full'} input.detail
 */
export const cardOf = ({ snapshot, holding = null, history = [], now, detail }) => {
  const derived = derivePetState({ snapshot, holding, history, now })

  // Anyone can name a token anything, so rude names are starred out once, here, for every screen.
  const named = {
    ...derived,
    symbol: maskName(derived.symbol),
    name: maskName(derived.name),
    copycat: copycatOf({ ...derived, liquidityUsd: snapshot?.liquidityUsd ?? null })
  }

  const bagSale = bagSaleOf(named)
  const state = withSaleValue(named, bagSale)

  return {
    state,
    detail,
    acquiredAtStatus: holding?.acquiredAtStatus ?? null,
    listed: snapshot?.listed ?? null,
    pool: snapshot?.topPoolAddress ?? null,
    chart: chartFieldOf(snapshot),
    tradedToday: tradedTodayOf(snapshot),
    coinId: snapshot?.coinId ?? null,
    news: newsShownOf(snapshot, now),
    facts: factsOf(snapshot),
    notSoldReason: NOT_SOLD_HERE[snapshot?.address] ?? null,
    cantSell: cantSellOf(named),
    bagSale
  }
}

export const isGhostCard = (card) => card.state.stage === STAGE.GHOST

export const isLivingCard = (card) => !isGhostCard(card)

export const addressOf = (card) => card.state.address

const valueOf = (card) => card.state.holding?.valueUsd ?? -1

export const byValue = (a, b) => valueOf(b) - valueOf(a)

// Cards from a later, more detailed pass replace the earlier ones with the same address.
export const mergeCards = (cards, newer) => {
  const byAddress = new Map(newer.map((card) => [addressOf(card), card]))

  return cards.map((card) => byAddress.get(addressOf(card)) ?? card)
}
