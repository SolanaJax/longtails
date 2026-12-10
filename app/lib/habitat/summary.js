import { DETAIL, byValue, isGhostCard, isLivingCard } from '@/app/lib/habitat/cards'
import {
  bagShareOf,
  cantSellLineOf,
  cantSellOf,
  isCantSell,
  isNamesake
} from '@/app/lib/habitat/copycats'
import { STAGE } from '@/app/lib/pet/engine/names'
import { shortAddress } from '@/app/lib/pet/engine/words'

// What the user really misses below Coingecko's Analyst plan. The other Analyst calls have a
// stand-in on every plan: token info gives the top 10 share, the RPC gives balances and the
// purchase date, and the top pool's trades show who is selling.
export const ANALYST_FEATURES = [
  'Holder trend',
  'News'
]

const PLANS_WITHOUT_ANALYST = ['public', 'demo']

export const unavailableOn = (plan) => {
  return PLANS_WITHOUT_ANALYST.includes(plan)
    ? ANALYST_FEATURES
    : []
}

// A spam wallet can hold hundreds of ghosts, and copycats. Each line sends this many of each at
// most; the totals say how many there are in all.
export const MAX_GHOSTS_SENT = 40

const isCantSellCard = (card) => isCantSell(card.state)

const isSellableCard = (card) => !isCantSellCard(card)

const sumValues = (cards) => cards.reduce((total, card) => {
  return total + (card.state.holding?.valueUsd ?? 0)
}, 0)

// A bag nobody traded today has no buyer to sell to, so it stays out of what the pets are worth.
const isUntraded = (card) => card.tradedToday === false

const isTraded = (card) => !isUntraded(card)

const plainOf = (text) => (typeof text === 'string' ? text.trim().toLowerCase() : '')

const namesOf = (state) => [...new Set([state.symbol, state.name].map(plainOf).filter(Boolean))]

// How many coins of the wallet go by each ticker or name, in any case.
const nameCountsOf = (cards) => {
  const counts = new Map()

  for (const card of cards) {
    for (const name of namesOf(card.state)) counts.set(name, (counts.get(name) ?? 0) + 1)
  }

  return counts
}

// A coin in the pen has no dollar value next to it: its price says little about what it would
// sell for. `kind` is 'copycat' or 'stuck', and `of` the real coin's ticker for a copycat.
// `short` is its short address when another coin of the wallet (in the pen, a pet or a ghost)
// has the same ticker or name, so the rows can be told apart; else null.
const penEntryOf = (nameCounts) => (card) => {
  const { kind, line } = cantSellOf(card.state)
  const isShared = (name) => nameCounts.get(name) > 1
  const shared = namesOf(card.state).some(isShared)

  return {
    mint: card.state.address,
    symbol: card.state.symbol,
    why: line,
    kind,
    of: card.state.copycat?.of ?? null,
    short: shared ? shortAddress(card.state.address) : null
  }
}

const hasName = (card) => card.state.symbol !== shortAddress(card.state.address)

const hasLogo = (card) => Boolean(card.state.imageUrl)

const hasNameAndLogo = (card) => hasName(card) && hasLogo(card)

// Ghosts people can recognise come first. Sorting is stable, so ties keep the wallet's order.
const GHOST_TIERS = [
  { tier: 0, isMatch: hasNameAndLogo },
  { tier: 1, isMatch: hasName },
  { tier: 2, isMatch: () => true }
]

const ghostTierOf = (card) => GHOST_TIERS.find((row) => row.isMatch(card)).tier

const byGhostTier = (a, b) => ghostTierOf(a) - ghostTierOf(b)

// Most of a ghost card is its check-up. A slim ghost leaves the check-up and news out but
// keeps its stage, holding and headline; the pet sheet loads the rest from /api/token/{mint}
// when it opens.
const slimGhostOf = (card) => ({
  ...card,
  slim: true,
  news: [],
  state: { ...card.state, vitals: [] }
})

const NO_DATA_LINE = 'No data right now'

// A coin gets a pet place only once nothing can still move it out, so a pet never shows and
// then goes (a tester: Bonk, JUP and PUMP showed in the first line and were gone a second
// later). Until then it is still checking (`totals.checking`). The quick pass knows the pools
// only from the token-level total, which counts fake pools, so the pool list (any detail) is
// needed for a coin named like a well-known one (a copycat or not), and for a bag over 1% of
// that total (under it, the real pools would have to be 100 times smaller to make it stuck).
// Whether anyone traded it today can be unknown in the quick pass too.
const SURE_BAG_SHARE = 1

const isQuickCard = (card) => card.detail === DETAIL.quick

const isSmallBag = (card) => (bagShareOf(card.state) ?? Infinity) <= SURE_BAG_SHARE

const OPEN_CHECKS = [
  (card) => isNamesake(card.state),
  (card) => !isSmallBag(card),
  (card) => card.tradedToday === null
]

const isChecked = (card) => !isQuickCard(card) || !OPEN_CHECKS.some((isOpen) => isOpen(card))

const checkingEntryOf = (card) => ({ mint: card.state.address, symbol: card.state.symbol })

const walletValueOf = (holding) => holding.valueUsd ?? 0

const byWalletValue = (a, b) => walletValueOf(b) - walletValueOf(a)

// A coin whose batched call failed this load, even after a retry. It has no card: only what the
// wallet read said about it, so it never vanishes without a word.
const noDataEntryOf = (holding) => ({
  mint: holding.address,
  short: shortAddress(holding.address),
  valueUsd: holding.valueUsd ?? null,
  why: NO_DATA_LINE
})

/**
 * The habitat as the API sends it. `phase` says how far the data is: 'quick' has prices
 * only, 'partial' has full detail for the most valuable pets, 'full' is done.
 * `ghosts` holds at most `maxGhosts` cards, slim ones when `slimGhosts` is set, and
 * `ghostsTotal` counts every ghost found. `pen` lists the coins that likely can't be sold
 * (copycats and bags over 100% of their pools), at most `maxGhosts`, as
 * `{ mint, symbol, why, kind, of, short }` with no dollar value: they never take a pet place.
 * `short` is the short address of a row whose ticker or name another coin of the wallet has.
 * The pets are the `maxPets` most valuable coins that can be sold, each only once nothing can
 * still move it out: `totals.checking` counts the ones held back until then (a place that
 * tokens not priced yet could take, or a quick card whose pools or trades are not known well
 * enough to rule out a copycat, a stuck bag or no trades today), and `checking` lists them, most
 * valuable first, as `{ mint, symbol }`. `totals.unchecked` counts
 * held tokens not checked yet, and `totals.neverChecked` the part of them past the plan's
 * limit, never checked.
 * `totals.unlisted` counts held tokens Coingecko does not list, which are neither pets nor
 * ghosts. `totals.valueUsd` is what the pets shown are worth, leaving out the ones nobody
 * traded today: `totals.untraded` counts those and `totals.untradedValueUsd` adds up their bags.
 * The small tokens not shown as pets are in `totals.smallTokensValueUsd`. `totals.cantSell`
 * counts the whole pen and `totals.cantSellLine` says it ("plus 2 you likely can't sell").
 * `totals.bowlUsd` is the wallet's USDC in dollars, what feeds are paid from, or null when it is
 * not known. `totals.counting` is true while the counts can still move (the pets' value total,
 * `ghostsTotal`, `cantSell`, `unchecked`, `smallTokens`): the build is not done (`phase` is not
 * 'full') or tokens within the plan's limit are still unchecked. Show "counting" for them then.
 * `noData` lists the coins Coingecko gave no answer for this load (holdings, from `input.noData`),
 * most valuable first, at most `maxGhosts`, as `{ mint, short, valueUsd, why }`: `valueUsd` is
 * what the wallet read said, or null. They are not in `unchecked`. `totals.noData` counts them,
 * `totals.noDataValueUsd` adds up their known values, and `totals.partial` is true when there
 * is any: the value total is then missing them, so say so.
 */
export const habitatOf = (input) => {
  const { wallet, plan, phase, cards, maxPets, unchecked, now } = input
  const { unlisted = 0, neverChecked = 0, maxGhosts = MAX_GHOSTS_SENT } = input
  const { bowlUsd = null } = input
  const { slimGhosts = false, noData = [] } = input
  const living = cards.filter(isLivingCard).sort(byValue)
  const sellable = living.filter(isSellableCard)
  const allPen = living.filter(isCantSellCard)
  const allGhosts = cards.filter(isGhostCard).sort(byGhostTier)
  const top = sellable.slice(0, maxPets)
  const hidden = sellable.slice(maxPets)

  // Tokens not priced yet could all be worth more: a place is sure only when it would hold even
  // then.
  const unpriced = Math.max(0, unchecked - neverChecked)
  const isSure = (card, index) => index + unpriced < maxPets && isChecked(card)
  const pets = top.filter(isSure)
  const checking = top.filter((card, index) => !isSure(card, index))
  const sent = allGhosts.slice(0, maxGhosts)
  const cantSell = allPen.length
  const counting = phase !== 'full' || unchecked > neverChecked
  const untraded = pets.filter(isUntraded)
  const noDataByValue = [...noData].sort(byWalletValue)

  return {
    wallet,
    plan,
    unavailable: unavailableOn(plan),
    phase,
    pets,
    ghosts: slimGhosts ? sent.map(slimGhostOf) : sent,
    ghostsTotal: allGhosts.length,
    pen: allPen.slice(0, maxGhosts).map(penEntryOf(nameCountsOf(cards))),
    checking: checking.map(checkingEntryOf),
    noData: noDataByValue.slice(0, maxGhosts).map(noDataEntryOf),
    totals: {
      valueUsd: sumValues(pets.filter(isTraded)),
      untraded: untraded.length,
      untradedValueUsd: sumValues(untraded),
      smallTokens: hidden.length,
      smallTokensValueUsd: sumValues(hidden),
      checking: checking.length,
      unchecked,
      neverChecked,
      unlisted,
      cantSell,
      cantSellLine: cantSellLineOf(cantSell),
      bowlUsd,
      counting,
      noData: noData.length,
      noDataValueUsd: noData.reduce((total, holding) => total + walletValueOf(holding), 0),
      partial: noData.length > 0
    },
    updatedAt: now
  }
}

// A token on its own has no owner, so no hold time to grow up with. It shows as an adult, the
// stage where its mood is easiest to read.
const grownUp = (card) => {
  if (isGhostCard(card)) return card

  return { ...card, state: { ...card.state, stage: STAGE.ADULT } }
}

export const tokenViewOf = ({ plan, phase, card, now }) => ({
  plan,
  unavailable: unavailableOn(plan),
  phase,
  card: grownUp(card),
  updatedAt: now
})
