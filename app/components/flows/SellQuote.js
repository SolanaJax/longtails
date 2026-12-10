import {
  newAccountsText,
  otherSolText,
  PRICE_FLOOR_NOTE,
  shareWordsOf
} from '@/app/components/flows/words'
import { formatPercent } from '@/app/lib/format'
import { Hint, Line, tidy, Warnings } from '@/app/components/flows/parts'

export { tidy } from '@/app/components/flows/parts'

const warningsOf = (quote) => [
  quote.priceImpactWarning &&
    `This sale moves the price by about ${ formatPercent(quote.priceImpactPct) }. A smaller ` +
    'trim would most likely get a better price per token.',
  newAccountsText(quote),
  otherSolText(quote)
].filter(Boolean)

// The sale in plain words, before anything is signed. Every number comes from the same answer
// that carries the transaction.
export const SellQuote = ({ quote, symbol }) => (
  <div className='flex flex-col gap-2'>
    <ul className='divide-y-2 divide-(--line)'>
      <Line label='You sell' strong>
        {tidy(quote.inUiAmount)} {symbol}
        <Hint>{shareWordsOf(quote)}</Hint>
      </Line>
      <Line label='You get about' strong>{tidy(quote.outUiAmount)} USDC</Line>
      <Line label='You get at least'>
        {tidy(quote.minimumReceivedUi)} USDC
        <Hint>{PRICE_FLOOR_NOTE}</Hint>
      </Line>
      <Line label='This sale moves the price by about'>
        {formatPercent(quote.priceImpactPct)}
      </Line>
      <Line label='Network fee'>about {tidy(quote.networkFeeSol)} SOL</Line>
      {quote.route?.length > 0 && <Line label='Sold through'>{quote.route.join(', ')}</Line>}
    </ul>
    <Warnings warnings={warningsOf(quote)} />
  </div>
)
