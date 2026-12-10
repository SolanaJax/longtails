import { GHOST_LIQUIDITY_BELOW } from '@/app/lib/pet/engine/thresholds'
import { formatPercent } from '@/app/lib/format'
import { centsText } from '@/app/lib/solana/amounts'
import {
  FEED_LIMITS,
  LAY_TO_REST_LIMITS,
  QUOTE_LIFETIME_MS,
  SELL_LIMITS
} from '@/app/lib/solana/constants'

// Words shared by the money screens and the lab. A plain module, so server pages can use them.

const { maxValueUsd, maxLiquidityUsd, maxSupplyPercent } = LAY_TO_REST_LIMITS

// The same rule as ghostProof.js, the lay to rest route and layToRest.js, in plain words.
export const BURN_RULE = 'We only burn a token when all of this is true. CoinGecko knows the ' +
  `token, and its data shows no pool, or less than $${ GHOST_LIQUIDITY_BELOW } in its pools ` +
  `and no trades in the last 24 hours. What you hold is worth $${ maxValueUsd } or less ` +
  `(no pool counts as $0). Jupiter, a second source, has no price for it, or less than ` +
  `$${ maxLiquidityUsd } of liquidity and your tokens are worth $${ maxValueUsd } or less ` +
  'there too. Its mint is not controlled by a program, which rules out most pool shares and ' +
  `lending receipts. It is not an NFT, and you hold less than ${ maxSupplyPercent }% of all ` +
  'of it. If we are not sure, we leave it alone.'

// What the app cannot see, said on the confirm screen before anything is burned.
export const BURN_LIMITS = 'We only know what CoinGecko and Jupiter know. A token can still be ' +
  'worth money in places they do not see, so check each name and amount above before you burn.'

// Under "You get at least" on a sale quote. If the price drops past it, the network turns the
// sale down, and the fee is still paid unless the wallet stops it first.
export const PRICE_FLOOR_NOTE = 'if the price drops below this, the sale stops, and at most ' +
  'the small network fee is paid'

// A token amount for people. Small amounts keep enough digits to never show as 0.
export const tokenAmountText = (uiAmount) => {
  const amount = Number(uiAmount)
  const digits = amount >= 1
    ? { maximumFractionDigits: 3 }
    : { maximumSignificantDigits: 4 }

  return amount.toLocaleString('en-US', digits)
}

const SHARE_WORDS = {
  0.25: 'a quarter of your bag',
  0.5: 'half of your bag',
  1: 'all of it'
}

const MAIN_ACCOUNT_WORDS = {
  0.25: 'a quarter of your main account',
  0.5: 'half of your main account',
  1: 'all in your main account'
}

/**
 * How much of the token a sale takes, in words. A sale only spends the main token account, so
 * "your bag" is only said when we know nothing of this token sits in another account.
 * @param {{ fraction: number, elsewhereAmount?: string|null,
 *   elsewhereUiAmount?: string|null }} quote
 */
export const shareWordsOf = ({ fraction, elsewhereAmount, elsewhereUiAmount }) => {
  if (elsewhereAmount === '0') return SHARE_WORDS[fraction]

  const main = MAIN_ACCOUNT_WORDS[fraction]
  if (!elsewhereAmount) return main

  return `${ main }. ${ tokenAmountText(elsewhereUiAmount) } more sits in another account and is ` +
    'not sold'
}

// How a swap is named in the shared lines below, for a sale and for a feed.
const SWAP_NAMES = {
  sale: { noun: 'sale', verb: 'sell' },
  feed: { noun: 'feed', verb: 'buy' }
}

/**
 * The token accounts a swap opens in the wallet, and the SOL they hold until closed. Null when
 * it opens none.
 * @param {{ newAccounts?: number, newAccountsRentSol?: string }} quote
 * @param {'sale'|'feed'} kind
 */
export const newAccountsText = ({ newAccounts, newAccountsRentSol }, kind = 'sale') => {
  if (!newAccounts) return null

  const sol = tokenAmountText(newAccountsRentSol)
  const { noun } = SWAP_NAMES[kind]

  return newAccounts === 1
    ? `This ${ noun } opens 1 new token account in your wallet. It holds about ${ sol } SOL, ` +
      'which you get back if you ever close it.'
    : `This ${ noun } opens ${ newAccounts } new token accounts in your wallet. Together they ` +
      `hold about ${ sol } SOL, which you get back if you ever close them.`
}

/**
 * SOL the swap's test run spent past the network fee and new token accounts, when it is worth
 * saying. Null below SELL_LIMITS.showOtherSolAboveLamports or when unknown.
 * @param {{ otherSolCostLamports?: string, otherSolCostSol?: string }} quote
 * @param {'sale'|'feed'} kind
 */
export const otherSolText = ({ otherSolCostLamports, otherSolCostSol }, kind = 'sale') => {
  if (!otherSolCostLamports) return null
  if (BigInt(otherSolCostLamports) <= SELL_LIMITS.showOtherSolAboveLamports) return null

  const { noun, verb } = SWAP_NAMES[kind]

  return `This ${ noun } also costs about ${ tokenAmountText(otherSolCostSol) } SOL on top of ` +
    'the network fee. Most likely the exchange opens an account for your wallet the first time ' +
    `you ${ verb } there.`
}

// Feeding: buying a little more of a pet's token with the USDC in the wallet, the "bowl".

export const FEED_INTRO = 'Buys a little more of this token with the USDC in your wallet, ' +
  'through Jupiter. You see the price first, and nothing happens until you say yes in your wallet.'

export const FEED_AMOUNT_RULE = `A feed is $${ centsText(FEED_LIMITS.minUsdCents) } to ` +
  `$${ centsText(FEED_LIMITS.maxUsdCents) }.`

export const FEED_QUOTE_LIFETIME = 'Prices move, so this price holds for about ' +
  `${ QUOTE_LIFETIME_MS / 1000 } seconds. Once your wallet sends the feed, it can't be undone.`

// Under "You get at least" on a feed quote. If the price rises past it, the network turns the
// buy down, and the fee is still paid unless the wallet stops it first.
export const FEED_PRICE_FLOOR_NOTE = 'if the price rises so you would get fewer than this, the ' +
  'buy stops, and at most the small network fee is paid'

/**
 * The warnings on a feed quote, in the order they are shown. Empty when there is nothing to say.
 * @param {{ priceImpactWarning?: boolean, priceImpactPct?: number, transferFeeBps?: number,
 *   newAccounts?: number, newAccountsRentSol?: string, otherSolCostLamports?: string,
 *   otherSolCostSol?: string }} quote
 * @returns {string[]}
 */
export const feedWarningsOf = (quote) => [
  quote.priceImpactWarning &&
    `This buy pushes the price up by about ${ formatPercent(quote.priceImpactPct) }. A smaller ` +
    'feed would most likely get a better price per token.',
  quote.transferFeeBps > 0 &&
    `This token keeps ${ formatPercent(quote.transferFeeBps / 100) } of every transfer. The ` +
    'amounts above already take that off.',
  newAccountsText(quote, 'feed'),
  otherSolText(quote, 'feed')
].filter(Boolean)

// What happened to a sent feed, by outcome. `quote` is the one the person said yes to.
export const FEED_OUTCOME_WORDS = {
  confirmed: (quote) => `Fed. You got at least ${ tokenAmountText(quote.minimumReceivedUi) } ` +
    `for $${ quote.usd }.`,
  failed: () => 'The network turned this feed down, so your USDC did not move. Only the small ' +
    'network fee was paid. You can try again.',
  expired: () => 'This feed most likely did not go through. Check Solscan before you try again.',
  unknown: () => 'We could not confirm the feed yet. Open it on Solscan before you try again, so ' +
    'you do not feed twice.'
}
