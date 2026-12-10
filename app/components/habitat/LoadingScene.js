import { Ground } from '@/app/components/habitat/Ground'
import { Sky, skyBackground } from '@/app/components/habitat/Sky'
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
export const LoadingScene = ({ title = 'Waking the pets up', note }) => (
  <div className='mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pt-6' aria-busy='true'>
    <div className='flex flex-col gap-1'>
      <h1 className='font-display text-2xl font-bold'>{title}</h1>
      <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
        {note ?? 'Reading the wallet and asking CoinGecko for prices. Pets show up as soon as ' +
          'the first numbers land. A wallet with lots of tokens can take a minute.'}
      </p>
    </div>
    <PixelFrame px={PX} innerStyle={{ background: skyBackground('clear') }}>
      <Sky kind='clear' px={PX} />
      <div className='h-28' />
      <Ground px={PX} className='flex flex-col pb-8'>
        <div className='-mt-8 flex items-end justify-center gap-2'>
          {EGGS.map((state) => (
            <span key={state.address} className='animate-pixel-bob'>
              <Pet state={state} size={EGG_SIZE} withStyles={false} />
            </span>
          ))}
        </div>
      </Ground>
    </PixelFrame>
  </div>
)
