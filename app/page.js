import { Ground } from '@/app/components/habitat/Ground'
import { Sky, skyBackground } from '@/app/components/habitat/Sky'
import { Pet } from '@/app/components/pet/Pet'
import { PixelFrame } from '@/app/components/world/PixelFrame'
import { gridPixelOf } from '@/app/components/world/pixels'
import { Frame } from '@/app/components/shell/Frame'
import { HowItWorks } from '@/app/components/start/HowItWorks'
import { StartWallet } from '@/app/components/start/StartWallet'
import { DEMO_CARDS } from '@/app/lib/demo'

const sample = (key, changes = {}) => ({ ...DEMO_CARDS[key].state, ...changes })

// Sample pets from the demo habitat. One size for every pet, so they all share one grid pixel.
const HERO_PET_SIZE = 128
const HERO_PX = gridPixelOf(HERO_PET_SIZE)

// How many fit depends on the width: two on a phone, four on a tablet, three beside the text.
const HERO_PETS = [
  { state: sample('moonToken'), show: 'inline-block' },
  { state: sample('nervousToken', { mood: 'happy', conditions: [] }), show: 'inline-block' },
  { state: sample('stablecoin'), show: 'hidden sm:inline-block' },
  { state: sample('newsToken', { conditions: [] }), show: 'hidden sm:inline-block lg:hidden' }
]

const HERO_CLASS = [
  'grid grid-cols-[minmax(0,1fr)] items-center gap-x-8 gap-y-6',
  'lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]'
].join(' ')

const HEADLINE_CLASS = [
  'font-display text-balance text-4xl font-bold leading-tight',
  'sm:text-5xl lg:self-end'
].join(' ')

const HeroScene = () => (
  <PixelFrame px={HERO_PX} innerStyle={{ background: skyBackground('sunny') }}>
    <Sky kind='sunny' px={HERO_PX} />
    <div className='relative h-20 sm:h-28 lg:h-36' />
    <Ground px={HERO_PX} className='flex flex-col pb-4'>
      <div className='-mt-12 flex items-end justify-center px-1 sm:gap-2'>
        {HERO_PETS.map(({ state, show }) => (
          <span key={state.address} className={show}>
            <Pet state={state} size={HERO_PET_SIZE} withStyles={false} />
          </span>
        ))}
      </div>
    </Ground>
  </PixelFrame>
)

export default function Page() {
  return (
    <Frame wallet={false}>
      <div className='mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 pt-6 sm:pt-10'>
        <section className={HERO_CLASS}>
          <h1 className={HEADLINE_CLASS}>
            Your coins, as little pets.
          </h1>
          <div className='lg:col-start-2 lg:row-span-3 lg:row-start-1'>
            <HeroScene />
          </div>
          <p className='text-lg' style={{ color: 'var(--ink-soft)' }}>
            Play a few minutes a day and learn to invest.
          </p>
          <div className='lg:self-start'>
            <StartWallet />
          </div>
        </section>
        <HowItWorks />
      </div>
    </Frame>
  )
}
