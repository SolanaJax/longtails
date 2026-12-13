import Link from 'next/link'
import { Pet } from '@/app/components/pet/Pet'
import { PixelFrame } from '@/app/components/world/PixelFrame'
import { gridPixelOf } from '@/app/components/world/pixels'
import { DEMO_CARDS } from '@/app/lib/demo'

const EGGS = ['happyToken', 'sleepyToken', 'newsToken'].map((key) => ({
  ...DEMO_CARDS[key].state,
  stage: 'egg',
  mood: 'calm',
  conditions: []
}))

const EGG_SIZE = 96
const PX = gridPixelOf(EGG_SIZE)

// Shown while the wallet loads. Static, so it can be the first thing the page paints.
export const LoadingScene = ({ title = 'Waking the pets up', note, offerSample = false }) => (
  <div className='mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 px-4 pt-6' aria-busy='true'>
    <div className='flex flex-col gap-1'>
      <h1 className='font-display text-2xl font-bold'>{title}</h1>
      <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
        {note ?? 'Reading the wallet and asking CoinGecko for prices. Pets show up as soon as ' +
          'the first numbers land. A wallet with lots of tokens can take a minute.'}
      </p>
    </div>
    {offerSample && (
      <Link href='/w/demo' prefetch={false} className='toy-link min-h-11 self-start font-bold'>
        Play with sample pets instead
      </Link>
    )}
    <PixelFrame px={PX}>
      <div className='farm-view barn-wake'>
        <div className='barn-shutter' aria-hidden='true' />
        <div className='hatchlings'>
          {EGGS.map((state) => (
            <span key={state.address}>
              <Pet state={state} size={EGG_SIZE} />
            </span>
          ))}
        </div>
      </div>
    </PixelFrame>
  </div>
)
