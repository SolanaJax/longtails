import { Logo } from '@/app/components/shell/LogoPet'
import { Parade } from '@/app/components/start/Parade'
import { LivePet } from '@/app/components/pet/sprite/LivePet'
import { HabitatThing } from '@/app/components/pet/HabitatThing'
import { Frame } from '@/app/components/shell/Frame'
import { HowItWorks } from '@/app/components/start/HowItWorks'
import { StartWallet } from '@/app/components/start/StartWallet'
import { DEMO_CARDS } from '@/app/lib/demo'

const CAST = [
  { key: 'moonToken', mood: 'happy', size: 88 },
  { key: 'nervousToken', mood: 'ecstatic', size: 132 },
  { key: 'sleepyToken', mood: 'happy', size: 88 }
]

const HeroScene = () => (
  <div className='title-scene'>
    <div className='title-brand'><Logo px={6} /></div>
    <h1 className='font-display'>
      Your coins, <span>as little pets.</span>
    </h1>
    <div aria-hidden='true' className='title-herd'>
      {CAST.map(({ key, mood, size }, index) => {
        const state = { ...DEMO_CARDS[key].state, mood, conditions: [] }
        if (index !== 1) return <Parade key={key} state={state} size={size} reverse={index === 2} />

        return (
          <span key={key} className='title-pet'>
            <LivePet state={state} size={size} />
          </span>
        )
      })}
      <span className='title-ball'><HabitatThing thing='ball' scale={3} /></span>
    </div>
  </div>
)

export default function Page() {
  return (
    <Frame wallet={false}>
      <link
        rel='preload'
        fetchPriority='high'
        as='image'
        href='/title-day.webp'
        media='(prefers-color-scheme: light)'
      />
      <link
        rel='preload'
        fetchPriority='high'
        as='image'
        href='/title-night.webp'
        media='(prefers-color-scheme: dark)'
      />
      <div className='mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-5 sm:pt-8'>
        <section className='start-board'>
          <HeroScene />
          <div className='flex flex-col items-center gap-4 px-4 py-5 text-center sm:px-8'>
            <p className='text-balance text-base sm:text-lg'>
              Learn to read price moves from your Solana pets’ faces.
              Try one question without a wallet.
            </p>
            <div className='w-full max-w-xl'>
              <StartWallet />
            </div>
          </div>
        </section>
        <HowItWorks />
      </div>
    </Frame>
  )
}
