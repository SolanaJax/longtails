import { Hint, Line, Note, SolscanLink, tidy, Warnings } from '@/app/components/flows/parts'
import {
  FEED_OUTCOME_WORDS,
  FEED_PRICE_FLOOR_NOTE,
  feedWarningsOf
} from '@/app/components/flows/words'
import { formatPercent, formatPrice } from '@/app/lib/format'

const OUTCOME_TONES = {
  confirmed: 'good',
  failed: 'bad',
  expired: 'watch',
  unknown: 'watch'
}

// The feed in plain words, before anything is signed. Every number comes from the same answer
// that carries the transaction.
export const FeedQuote = ({ quote, symbol }) => (
  <div className='flex flex-col gap-2'>
    <ul className='divide-y-2 divide-(--line)'>
      <Line label='You spend' strong>${quote.usd} USDC</Line>
      <Line label='You get about' strong>{tidy(quote.outUiAmount)} {symbol}</Line>
      <Line label='You get at least'>
        {tidy(quote.minimumReceivedUi)} {symbol}
        <Hint>{FEED_PRICE_FLOOR_NOTE}</Hint>
      </Line>
      <Line label='Price per token'>about {formatPrice(quote.pricePerTokenUsd)}</Line>
      <Line label='This buy moves the price by about'>
        {formatPercent(quote.priceImpactPct)}
      </Line>
      <Line label='Network fee'>about {tidy(quote.networkFeeSol)} SOL</Line>
      {quote.route?.length > 0 && <Line label='Bought through'>{quote.route.join(', ')}</Line>}
    </ul>
    <Warnings warnings={feedWarningsOf(quote)} />
  </div>
)

/**
 * How a sent feed ended, in plain words. Pure display, so the lab can show every case.
 * @param {{ outcome: 'confirmed'|'failed'|'expired'|'unknown', quote: Object,
 *   signature: string }} props
 */
export const FeedOutcome = ({ outcome, quote, signature }) => {
  const known = Object.hasOwn(FEED_OUTCOME_WORDS, outcome)
  const kind = known ? outcome : 'unknown'

  return (
    <Note tone={OUTCOME_TONES[kind]}>
      {FEED_OUTCOME_WORDS[kind](quote)}{' '}
      <SolscanLink signature={signature} />
    </Note>
  )
}
