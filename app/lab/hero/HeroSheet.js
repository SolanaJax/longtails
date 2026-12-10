import { rampOf } from '@/app/components/pet/hero/ramp'
import { PetArt } from '@/app/components/pet/PetArt'
import {
  BONK,
  dog,
  HERO_STATES,
  PLAIN_CROWD,
  PLAIN_LOOKS,
  plainOf,
  statesOf
} from '@/app/lab/hero/states'

// Every state of the hand-drawn dog, at 2x, 4x and 8x of its 32 pixel grid, on the habitat
// green, on cream and on dark. Every state of the plain pet in five looks. Plus recolours and
// two dogs at the sample habitat's size.

const BACKS = {
  green: { background: 'var(--grass)', color: '#1f2a14' },
  cream: { background: '#f8f0e3', color: '#3a2a1a' },
  dark: { background: '#231f2b', color: '#e8e2f0' }
}

const SCALES = [2, 4, 8]

const GRID = 32

const mealOf = (size) => (size ? { size, key: 1 } : null)

const Dog = ({ state, size }) => {
  const { meal, ...props } = state.props ?? {}

  return (
    <PetArt state={state.pet} size={size} meal={mealOf(meal)} withStyles={false} {...props} />
  )
}

const Tile = ({ state, size }) => (
  <figure className='flex flex-col items-center gap-1'>
    <Dog state={state} size={size} />
    <figcaption className='text-xs'>{state.name}</figcaption>
  </figure>
)

export const StateSheet = ({ back }) => (
  <section className='flex flex-col gap-4 rounded-2xl p-4' style={BACKS[back]}>
    <h2 className='text-lg font-bold'>Every state on {back}</h2>
    {SCALES.map((scale) => (
      <div key={scale} className='flex flex-col gap-2'>
        <h3 className='text-sm font-semibold'>{scale}x ({GRID * scale} px)</h3>
        <div className='flex flex-wrap gap-3'>
          {HERO_STATES.map((state) => (
            <Tile key={state.name} state={state} size={GRID * scale} />
          ))}
        </div>
      </div>
    ))}
  </section>
)

const RECOLOURS = [
  { name: 'Bonk orange', palette: BONK },
  { name: 'Solana purple', palette: ['#9945ff', '#14f195'] },
  { name: 'USDC blue', palette: ['#2775ca', '#ffffff'] },
  { name: 'Pink', palette: ['#f79ac0', '#2d0a18'] },
  { name: 'Mint green', palette: ['#14f195', '#101010'] },
  { name: 'Black and white', palette: ['#111111', '#ffffff'] }
]

const Swatches = ({ ramp }) => (
  <div className='flex'>
    {['outline', 'earShade', 'ear', 'shade', 'body', 'light'].map((tone) => (
      <span key={tone} className='size-4' style={{ background: ramp[tone] }} title={tone} />
    ))}
  </div>
)

export const RecolourSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={BACKS.green}>
    <h2 className='text-lg font-bold'>Recolours, from the logo colour</h2>
    <div className='flex flex-wrap gap-4'>
      {RECOLOURS.map(({ name, palette }) => (
        <figure key={name} className='flex flex-col items-center gap-1'>
          <PetArt state={dog({ mood: 'happy', palette })} size={128} withStyles={false} />
          <Swatches ramp={rampOf(palette[0])} />
          <figcaption className='text-xs'>{name}</figcaption>
        </figure>
      ))}
    </div>
  </section>
)

// The four ramps picked by hand next to the ones the rule makes from the same body colour.
const HAND_RAMPS = [
  {
    name: 'orange',
    ramp: {
      outline: '#5a2d1a',
      earShade: '#96421c',
      ear: '#b85a22',
      shade: '#d97a2b',
      body: '#f4a13a',
      light: '#ffc65c'
    }
  },
  {
    name: 'purple',
    ramp: {
      outline: '#33205e',
      earShade: '#6240b0',
      ear: '#7c55d1',
      shade: '#9370e0',
      body: '#b794f6',
      light: '#d6c2ff'
    }
  },
  {
    name: 'blue',
    ramp: {
      outline: '#1c2e5c',
      earShade: '#2f5ca6',
      ear: '#3f78c9',
      shade: '#4f95e0',
      body: '#74b8f7',
      light: '#aad8ff'
    }
  },
  {
    name: 'pink',
    ramp: {
      outline: '#5a1f3c',
      earShade: '#a84470',
      ear: '#cc5c8c',
      shade: '#e072a0',
      body: '#f79ac0',
      light: '#ffc4dc'
    }
  }
]

export const RampCheck = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={BACKS.cream}>
    <h2 className='text-lg font-bold'>Hand-picked ramps (top) and the rule (bottom)</h2>
    <div className='flex flex-wrap gap-6'>
      {HAND_RAMPS.map(({ name, ramp }) => (
        <figure key={name} className='flex flex-col gap-1'>
          <Swatches ramp={ramp} />
          <Swatches ramp={rampOf(ramp.body)} />
          <figcaption className='text-xs'>{name}</figcaption>
        </figure>
      ))}
      <figure className='flex flex-col gap-1'>
        <Swatches ramp={HAND_RAMPS[0].ramp} />
        <Swatches ramp={rampOf(BONK[0])} />
        <figcaption className='text-xs'>Bonk logo {BONK[0]}</figcaption>
      </figure>
    </div>
  </section>
)

// The sample habitat draws pets 100 px wide.
const HABITAT_SIZE = 100

export const HabitatPair = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={BACKS.green}>
    <h2 className='text-lg font-bold'>Two dogs at the sample habitat size ({HABITAT_SIZE} px)</h2>
    <div className='flex gap-2'>
      <PetArt state={dog({ mood: 'happy' })} size={HABITAT_SIZE} withStyles={false} />
      <PetArt
        state={dog({ mood: 'calm', palette: ['#9945ff', '#14f195'], items: ['hat'] })}
        size={HABITAT_SIZE}
        withStyles={false}
      />
    </div>
  </section>
)

// The plain pet in each look, at 2x and 4x on the habitat green.
const PLAIN_SCALES = [2, 4]

const PlainLook = ({ look }) => {
  const states = statesOf(plainOf(look))

  return (
    <div className='flex flex-col gap-2'>
      <h3 className='text-base font-semibold'>{look.name}</h3>
      {PLAIN_SCALES.map((scale) => (
        <div key={scale} className='flex flex-wrap gap-3'>
          {states.map((state) => (
            <Tile key={state.name} state={state} size={GRID * scale} />
          ))}
        </div>
      ))}
    </div>
  )
}

export const PlainSheet = () => (
  <section className='flex flex-col gap-4 rounded-2xl p-4' style={BACKS.green}>
    <h2 className='text-lg font-bold'>The plain pet, every state, at 2x and 4x</h2>
    {PLAIN_LOOKS.map((look) => <PlainLook key={look.name} look={look} />)}
  </section>
)

// Twenty tokens side by side, to check they look like a family of different little animals.
const CROWD_SCALES = [2, 3, 4]

export const VarietySheet = () => (
  <section className='flex flex-col gap-4 rounded-2xl p-4' style={BACKS.green}>
    <h2 className='text-lg font-bold'>Variety: twenty plain pets, each seed picks its parts</h2>
    {CROWD_SCALES.map((scale) => (
      <div key={scale} className='flex flex-col gap-2'>
        <h3 className='text-sm font-semibold'>{scale}x ({GRID * scale} px)</h3>
        <div className='flex flex-wrap gap-2'>
          {PLAIN_CROWD.map(({ name, pet }) => (
            <PetArt key={name} state={pet} size={GRID * scale} withStyles={false} />
          ))}
        </div>
      </div>
    ))}
  </section>
)
