import Link from 'next/link'
import { LayToRestPreview, LayToRestResults } from '@/app/components/flows/LayToRest'
import { FeedOutcome, FeedQuote } from '@/app/components/flows/FeedQuote'
import { SellOutcome } from '@/app/components/flows/SellFlow'
import { SellQuote } from '@/app/components/flows/SellQuote'
import { Frame } from '@/app/components/shell/Frame'
import {
  SAMPLE_EXCHANGE_ACCOUNT_QUOTE,
  SAMPLE_FEED_QUOTE,
  SAMPLE_FEED_WARNING_QUOTE,
  SAMPLE_PLAN,
  SAMPLE_QUOTE,
  SAMPLE_RESULTS,
  SAMPLE_SIGNATURE,
  SAMPLE_WARNING_QUOTE,
  SELL_OUTCOMES
} from '@/app/lab/flows/samples'

export const metadata = {
  title: 'Money screens lab · Longtails',
  description: 'The sell quote and lay to rest screens with sample data.'
}

const Panel = ({ title, children }) => (
  <section className='toy-card flex flex-col gap-3 p-5'>
    <h2 className='font-display text-xl font-bold'>{title}</h2>
    {children}
  </section>
)

export default function Page() {
  return (
    <Frame>
      <div className='mx-auto flex w-full max-w-xl flex-col gap-4 px-3 pt-5'>
        <div className='flex flex-col gap-1 px-1'>
          <h1 className='font-display text-3xl font-bold'>Money screens</h1>
          <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
            Sample data only. Nothing here talks to a wallet. Walk through a{' '}
            <Link href='/lab/flows/steps' className='toy-link'>feed and a trim step by step</Link>,
            or go back to the <Link href='/lab' className='toy-link'>pet lab</Link>.
          </p>
        </div>
        <Panel title='Sell quote'>
          <SellQuote quote={SAMPLE_QUOTE} symbol='BONK' />
        </Panel>
        <Panel title='Sell quote with warnings'>
          <SellQuote quote={SAMPLE_WARNING_QUOTE} symbol='BONK' />
        </Panel>
        <Panel title='Sell quote where the exchange opens an account'>
          <SellQuote quote={SAMPLE_EXCHANGE_ACCOUNT_QUOTE} symbol='BONK' />
        </Panel>
        <Panel title='After a sale is sent'>
          {SELL_OUTCOMES.map((outcome) => (
            <SellOutcome
              key={outcome}
              outcome={outcome}
              quote={SAMPLE_QUOTE}
              signature={SAMPLE_SIGNATURE}
            />
          ))}
        </Panel>
        <Panel title='Feed quote'>
          <FeedQuote quote={SAMPLE_FEED_QUOTE} symbol='BONK' />
        </Panel>
        <Panel title='Feed quote with warnings'>
          <FeedQuote quote={SAMPLE_FEED_WARNING_QUOTE} symbol='BERN' />
        </Panel>
        <Panel title='After a feed is sent'>
          {SELL_OUTCOMES.map((outcome) => (
            <FeedOutcome
              key={outcome}
              outcome={outcome}
              quote={SAMPLE_FEED_QUOTE}
              signature={SAMPLE_SIGNATURE}
            />
          ))}
        </Panel>
        <Panel title='Lay to rest'>
          <LayToRestPreview plan={SAMPLE_PLAN} cards={[]} />
        </Panel>
        <Panel title='Lay to rest, second wallet ask turned down'>
          <LayToRestResults results={SAMPLE_RESULTS} cards={[]} />
        </Panel>
      </div>
    </Frame>
  )
}
