// What a money flow tells the page around it once a transaction has an answer. A plain module,
// so the rules can be tested without a browser.

// The steps where the wallet or the network is still working, so the sheet must stay open.
const BUSY_STEPS = ['signing', 'confirming']

export const holdsSheet = (step) => BUSY_STEPS.includes(step)

// A tick on "I understand" only counts for the plan it was given for. Every new plan, even one
// that looks the same, starts unticked, so a changed list is never burned with one tap.
export const isTickedFor = (tickedPlan, plan) => Boolean(plan) && tickedPlan === plan

// Outcomes worth telling the page: the transaction went out, or may have. A wallet that said no
// ('notSent') sent nothing, so there is nothing new to show.
const FINAL_OUTCOMES = ['confirmed', 'failed', 'expired', 'unknown']

export const isFinalOutcome = (outcome) => FINAL_OUTCOMES.includes(outcome)

/**
 * The answer for `onSold`. Only 'confirmed' means the sale went through.
 * @returns {{ outcome: 'confirmed'|'failed'|'expired'|'unknown', signature: string|null,
 *   mint: string }}
 */
export const saleResultOf = ({ outcome, signature, mint }) => ({
  outcome,
  signature: signature ?? null,
  mint
})

/**
 * The answer for `onDone`, one per lay to rest transaction. `mints` were in the transaction,
 * `closed` are the ones now burned and closed: all of them when confirmed, none otherwise.
 * @returns {{ outcome: 'confirmed'|'failed'|'expired'|'unknown', signature: string|null,
 *   mints: string[], closed: string[] }}
 */
export const burnResultOf = ({ outcome, signature, holdings }) => {
  const mints = holdings.map((item) => item.mint)

  return {
    outcome,
    signature: signature ?? null,
    mints,
    closed: outcome === 'confirmed' ? mints : []
  }
}

/**
 * The answer for `onFed`. Only 'confirmed' means the token was bought. `tokens` and `priceUsd`
 * are the quoted fill: what Jupiter expected the buy to get. The guaranteed amount is the
 * quote's minimumReceivedUi, so the real fill can be a little lower, never below it.
 * @returns {{ outcome: 'confirmed'|'failed'|'expired'|'unknown', signature: string|null,
 *   mint: string, usd: string, tokens: string, priceUsd: number }}
 */
export const feedResultOf = ({ outcome, signature, mint, quote }) => ({
  outcome,
  signature: signature ?? null,
  mint,
  usd: quote.usd,
  tokens: quote.outUiAmount,
  priceUsd: quote.pricePerTokenUsd
})
