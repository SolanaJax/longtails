import { Pet } from '@/app/components/pet/Pet'
import { Caption, Cell, Section } from '@/app/lab/parts'
import {
  BUSY,
  CONDITION_KEYS,
  MOODS,
  SEED_SHOWCASE,
  STAGES,
  samplePet
} from '@/app/lab/samples'

const MATRIX_SIZE = 116

const SEED_NOTE = [
  'Each seed and palette gives its own body shape, ears, markings and colours.',
  'The last two have no palette.'
].join(' ')

const SIZES = [56, 72, 96, 128, 160, 220, 320]
const ROW_MOODS = MOODS.map((mood, index) => ({ mood, seed: 31 + index }))

const ROW_PALETTES = ['violet', 'bonk', 'jupiter', 'dog', 'rose', 'sea']

export const StageMoodMatrix = () => (
  <Section
    id='matrix'
    title='Every stage by every mood'
    note='Same seed and palette everywhere, so only stage and mood change. A ghost has no mood.'
  >
    <div
      className='grid gap-x-2 gap-y-3'
      style={{ gridTemplateColumns: `80px repeat(${ MOODS.length }, 1fr)` }}
    >
      <span />
      {MOODS.map((mood) => <Caption key={mood}>{mood}</Caption>)}
      {STAGES.map((stage) => [
        <span key={`${ stage }-label`} className='self-center text-sm font-semibold'>{stage}</span>,
        ...MOODS.map((mood) => (
          <Cell key={`${ stage }-${ mood }`}>
            <Pet
              state={samplePet({ seed: 21, palette: 'violet', stage, mood })}
              size={MATRIX_SIZE}
            />
          </Cell>
        ))
      ])}
    </div>
  </Section>
)

export const StageRow = () => (
  <Section
    id='stages'
    title='Growing up'
    note='It gets bigger at every stage. An elder goes a little grey.'
  >
    <div className='flex flex-wrap items-end gap-2'>
      {STAGES.map((stage) => (
        <Cell key={stage} caption={stage}>
          <Pet state={samplePet({ seed: 9, palette: 'rose', stage, mood: 'happy' })} size={220} />
        </Cell>
      ))}
    </div>
  </Section>
)

export const ConditionRow = () => (
  <Section id='conditions' title='Each condition alone' note='Adult, calm mood, good health.'>
    <div className='flex flex-wrap gap-4'>
      {CONDITION_KEYS.map((condition) => (
        <Cell key={condition} caption={condition}>
          <Pet
            state={samplePet({ seed: 14, palette: 'sea', conditions: [condition] })}
            size={140}
          />
        </Cell>
      ))}
      <Cell caption='sulking'>
        <Pet state={samplePet({ seed: 14, palette: 'sea' })} size={140} sulking />
      </Cell>
      <Cell caption='health 50'>
        <Pet state={samplePet({ seed: 14, palette: 'sea', health: 50 })} size={140} />
      </Cell>
      <Cell caption='health 20'>
        <Pet state={samplePet({ seed: 14, palette: 'sea', health: 20 })} size={140} />
      </Cell>
    </div>
  </Section>
)

export const BusyRow = () => (
  <Section
    id='busy'
    title='Busy combinations'
    note='Several conditions at once must not turn into a mess.'
  >
    <div className='flex flex-wrap gap-4'>
      {BUSY.map(({ title, pet }) => (
        <Cell key={title} caption={title}>
          <Pet state={samplePet(pet)} size={180} />
        </Cell>
      ))}
    </div>
  </Section>
)

export const SeedRow = () => (
  <Section
    id='seeds'
    title='Different tokens'
    note={SEED_NOTE}
  >
    <div className='flex flex-wrap gap-3'>
      {SEED_SHOWCASE.map(({ seed, palette }) => (
        <Cell key={`${ seed }-${ palette }`} caption={`${ seed } · ${ palette || 'no palette' }`}>
          <Pet
            state={samplePet({ seed, palette, mood: 'happy', logo: seed % 3 !== 0 })}
            size={128}
          />
        </Cell>
      ))}
    </div>
  </Section>
)

export const SizeRow = () => (
  <Section id='sizes' title='Size range' note='From a list row (56px) to the pet sheet (320px).'>
    <div className='flex flex-wrap items-end gap-4'>
      {SIZES.map((size) => (
        <Cell key={size} caption={`${ size }px`}>
          <Pet state={samplePet({ seed: 77, palette: 'dog', mood: 'happy' })} size={size} />
        </Cell>
      ))}
    </div>
  </Section>
)

const ListRows = ({ night }) => {
  const line = night ? 'var(--lab-night-line)' : 'var(--lab-line)'

  return (
    <div className='flex flex-col'>
      {ROW_MOODS.map(({ mood, seed }, index) => (
        <div
          key={mood}
          className='flex items-center gap-3 py-1'
          style={{ borderBottom: `1px solid ${ line }` }}
        >
          <Pet
            state={samplePet({ seed, palette: ROW_PALETTES[index], mood, stage: 'kid' })}
            size={56}
          />
          <Caption night={night}>{mood}</Caption>
        </div>
      ))}
    </div>
  )
}

const Backdrop = ({ night }) => (
  <div
    className='flex flex-1 flex-col gap-4 rounded-2xl p-4'
    style={{
      background: night ? 'var(--lab-night)' : 'var(--lab-bg)',
      color: night ? 'var(--lab-night-ink)' : 'var(--lab-ink)'
    }}
  >
    <div className='flex flex-wrap gap-2'>
      {MOODS.map((mood, index) => (
        <Cell key={mood} caption={mood} night={night}>
          <Pet
            state={samplePet({ seed: 50 + index, palette: ROW_PALETTES[index], mood })}
            size={104}
          />
        </Cell>
      ))}
      <Cell caption='ghost' night={night}>
        <Pet state={samplePet({ seed: 56, palette: 'lilac', stage: 'ghost' })} size={104} />
      </Cell>
    </div>
    <ListRows night={night} />
  </div>
)

export const BackdropRow = () => (
  <Section
    id='backdrops'
    title='Light and dark'
    note='The same pets and a 56px list on both backgrounds.'
  >
    <div className='flex flex-col gap-4 lg:flex-row'>
      <Backdrop night={false} />
      <Backdrop night />
    </div>
  </Section>
)
