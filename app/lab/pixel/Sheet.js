import { PetArt } from '@/app/components/pet/PetArt'
import { Bowl } from '@/app/components/pet/props/Bowl'
import { Food, foodNameOf } from '@/app/components/pet/props/Food'
import { OldPetArt } from '@/app/lab/pixel/OldPetArt'
import { LOGO_PIXELS } from '@/app/lab/pixel/logos'
import { Cell, Section } from '@/app/lab/parts'
import { samplePet } from '@/app/lab/samples'
import { SPECIES } from '@/app/lib/pet/kind'

// Every state of the pixel pet on one page, light and dark, at the sizes the app uses.

const SPECIES_COLOURS = {
  dog: ['#f19002', 'BONK'],
  cat: ['#9945ff', 'PCAT'],
  frog: ['#5ec22e', 'PEPE'],
  bear: ['#8b5a2b', 'BEAR'],
  panda: ['#2b2b2b', 'PNDA'],
  monkey: ['#a0612e', 'PONKE'],
  penguin: ['#3b6fd8', 'PENGU'],
  bird: ['#f5c400', 'BIRB'],
  fish: ['#ff7a2f', 'FISH'],
  pig: ['#ff8fb1', 'OINK'],
  bunny: ['#d9c2a0', 'BUN'],
  fox: ['#f06a1d', 'FOXY'],
  dragon: ['#2fb36b', 'DRGN'],
  bull: ['#8a4b2c', 'MUMU'],
  robot: ['#8fa3b8', 'BOT'],
  alien: ['#7ce35a', 'UFO']
}

const animalOf = (species, index) => {
  const [colour, symbol] = SPECIES_COLOURS[species]

  return { name: species, palette: [colour, '#ffffff'], symbol, species, seed: index * 3 + 1 }
}

const PLAIN_SUBJECTS = [
  { name: 'SOL logo', palette: ['#508dcb', '#000000'], symbol: 'SOL', seed: 4, logo: 'sol' },
  { name: 'USDC logo', palette: ['#2775ca', '#ffffff'], symbol: 'USDC', seed: 9, logo: 'usdc' },
  { name: 'JUP logo', palette: ['#c7f284', '#00bef0'], symbol: 'JUP', seed: 6, logo: 'jup' },
  { name: 'no logo yet', palette: ['#ff4f8b', '#ffd1e0'], symbol: 'ROSE', seed: 13 }
]

const SUBJECTS = [...SPECIES.map(animalOf), ...PLAIN_SUBJECTS]

const byName = (names) => SUBJECTS.filter((subject) => names.includes(subject.name))

const appetite = (level) => ({ appetite: { level, reason: 'lab' } })

export const STATES = [
  { name: 'ecstatic', options: { mood: 'ecstatic' } },
  { name: 'happy', options: { mood: 'happy' } },
  { name: 'calm', options: { mood: 'calm' } },
  { name: 'worried', options: { mood: 'worried' } },
  { name: 'sad', options: { mood: 'sad' } },
  { name: 'devastated', options: { mood: 'devastated' } },
  { name: 'asleep', options: { mood: 'happy', conditions: ['asleep'] } },
  { name: 'sulking', options: { mood: 'sad' }, props: { sulking: true } },
  { name: 'petted', options: { mood: 'calm' }, props: { reacting: true } },
  { name: 'hungry', options: { mood: 'calm', ...appetite('hungry') } },
  { name: 'sick', options: { mood: 'sad', health: 45, ...appetite('sick') } },
  { name: 'full', options: { mood: 'happy', ...appetite('full') } },
  { name: 'just ate', options: { mood: 'calm' }, props: { meal: { size: 'snack', key: 1 } } },
  { name: 'gift', options: { mood: 'happy' }, props: { gift: true } },
  { name: 'unwell', options: { mood: 'calm', health: 20 } },
  { name: 'ghost', options: { stage: 'ghost' } },
  { name: 'egg', options: { stage: 'egg', mood: 'happy' } },
  { name: 'baby', options: { stage: 'baby', mood: 'happy' } },
  { name: 'kid', options: { stage: 'kid', mood: 'happy' } },
  { name: 'elder', options: { stage: 'elder', mood: 'calm' } }
]

export const CONDITION_STATES = [
  { name: 'thin', options: { mood: 'sad', conditions: ['thin'] } },
  { name: 'packing', options: { mood: 'worried', conditions: ['packing'] } },
  { name: 'nervous', options: { mood: 'worried', conditions: ['nervous'] } },
  { name: 'news', options: { mood: 'happy', conditions: ['news'] } },
  { name: 'crowd', options: { mood: 'happy', conditions: ['crowd'] } },
  { name: 'leash', options: { mood: 'calm', conditions: ['leash'] } },
  { name: 'stuck', options: { mood: 'sad', conditions: ['stuck'] } },
  {
    name: 'packing, hungry',
    options: { mood: 'calm', conditions: ['packing'], ...appetite('hungry') }
  },
  { name: 'hungry, gift', options: { mood: 'happy', ...appetite('hungry') }, props: { gift: true } },
  { name: 'crowd, sick', options: { mood: 'sad', conditions: ['crowd'], ...appetite('sick') } },
  { name: 'hat', options: { mood: 'happy' }, items: ['hat'] },
  { name: 'crown', options: { mood: 'happy' }, items: ['crown'] },
  { name: 'glasses', options: { mood: 'calm' }, items: ['glasses'] },
  { name: 'crown, glasses', options: { mood: 'happy' }, items: ['crown', 'glasses'] }
]

/**
 * A sample pet in one state.
 * @param {Object} subject A row of SUBJECTS
 * @param {Object} [state] A row of STATES or CONDITION_STATES
 */
export const subjectPet = (subject, state = {}) => ({
  ...samplePet({ seed: subject.seed, ...state.options }),
  address: `pixel-${ subject.symbol }`,
  name: subject.symbol,
  symbol: subject.symbol,
  imageUrl: null,
  palette: subject.palette,
  logoPixels: LOGO_PIXELS[subject.logo] ?? null,
  kind: { species: subject.species ?? null, items: state.items ?? [] }
})

const Panel = ({ night, children }) => (
  <div
    className='flex flex-col gap-4 rounded-2xl p-4'
    style={{
      background: night ? 'var(--lab-night)' : 'var(--lab-bg)',
      color: night ? 'var(--lab-night-ink)' : 'var(--lab-ink)'
    }}
  >
    {children}
  </div>
)

const Row = ({ subject, states, size, night }) => (
  <div className='flex flex-col gap-1'>
    <span className='text-xs font-semibold'>{subject.name}</span>
    <div className='flex flex-wrap items-end gap-1'>
      {states.map((state) => (
        <Cell key={state.name} caption={state.name} night={night}>
          <PetArt
            state={subjectPet(subject, state)}
            size={size}
            withStyles={false}
            {...state.props}
          />
        </Cell>
      ))}
    </div>
  </div>
)

export const StateSheet = ({ night = false }) => (
  <Section
    id={night ? 'pixel-night' : 'pixel-states'}
    title={night ? 'Every species in every state, dark' : 'Every species in every state'}
    note='All 16 animals and the plain pet, which flies its logo from its tail.'
  >
    <Panel night={night}>
      {SUBJECTS.map((subject) => (
        <Row key={subject.name} subject={subject} states={STATES} size={56} night={night} />
      ))}
    </Panel>
  </Section>
)

const CONDITION_SUBJECTS = ['dog', 'cat', 'penguin', 'bunny', 'robot', 'SOL logo', 'no logo yet']

export const ConditionSheet = ({ night = false }) => (
  <Section
    id={night ? 'pixel-conditions-night' : 'pixel-conditions'}
    title={night ? 'Conditions and items, dark' : 'Conditions and items'}
    note='Every condition, the floor when two things want it, and the hat, crown and glasses.'
  >
    <Panel night={night}>
      {byName(CONDITION_SUBJECTS).map((subject) => (
        <Row
          key={subject.name}
          subject={subject}
          states={CONDITION_STATES}
          size={96}
          night={night}
        />
      ))}
    </Panel>
  </Section>
)

const SIZE_STATES = ['happy', 'sad', 'asleep', 'hungry', 'sick', 'full', 'sulking']
const SIZES = [56, 96, 200]
const SIZE_SUBJECTS = ['dog', 'panda', 'penguin', 'SOL logo']

const sizeStates = STATES.filter((state) => SIZE_STATES.includes(state.name))

export const SizeSheet = () => (
  <Section id='pixel-sizes' title='Sizes' note='56, 96 and 200 pixels, light and dark.'>
    {[false, true].map((night) => (
      <Panel key={String(night)} night={night}>
        {byName(SIZE_SUBJECTS).flatMap((subject) => SIZES.map((size) => (
          <Row
            key={`${ subject.name }-${ size }`}
            subject={{ ...subject, name: `${ subject.name } at ${ size }` }}
            states={sizeStates}
            size={size}
            night={night}
          />
        )))}
      </Panel>
    ))}
  </Section>
)

const BOWL_LEVELS = [0, 0.25, 0.6, 1]

export const FoodSheet = () => (
  <Section
    id='pixel-food'
    title='Treats and the bowl'
    note='Each species gets its own treat, at 48 and 96. The bowl at its four levels.'
  >
    {[false, true].map((night) => (
      <Panel key={String(night)} night={night}>
        <div className='flex flex-wrap items-end gap-3'>
          {[...SPECIES, null].map((species) => (
            <Cell key={species ?? 'plain'} caption={foodNameOf(species)} night={night}>
              <div className='flex items-end gap-1'>
                <Food species={species} size={48} />
                <Food species={species} size={96} />
              </div>
            </Cell>
          ))}
        </div>
        <div className='flex flex-wrap items-end gap-3'>
          {BOWL_LEVELS.map((level) => (
            <Cell key={level} caption={`${ level * 100 }% full`} night={night}>
              <Bowl level={level} size={96} />
            </Cell>
          ))}
        </div>
      </Panel>
    ))}
  </Section>
)

const EATERS = SPECIES.map(animalOf).concat(byName(['SOL logo']))

export const EatingSheet = () => (
  <Section
    id='pixel-eating'
    title='Eating'
    note='A meal for each species, playing on load. The still is the "just ate" face.'
  >
    <Panel>
      <div className='flex flex-wrap items-end gap-3'>
        {EATERS.map((subject) => (
          <Cell key={subject.name} caption={subject.name}>
            <PetArt
              state={subjectPet(subject, { options: { mood: 'calm', ...appetite('hungry') } })}
              size={120}
              withStyles={false}
              meal={{ size: 'meal', key: 1 }}
            />
          </Cell>
        ))}
      </div>
    </Panel>
  </Section>
)

const COMPARE_STATES = ['happy', 'sad', 'hungry', 'sick', 'asleep']
const COMPARE_SUBJECTS = ['dog', 'cat', 'frog', 'panda', 'robot', 'SOL logo']

const compareStates = STATES.filter((state) => COMPARE_STATES.includes(state.name))

const CompareRow = ({ subject, Art, size }) => (
  <div className='flex flex-wrap items-end gap-2'>
    {compareStates.map((state) => (
      <Cell key={state.name} caption={state.name}>
        <Art state={subjectPet(subject, state)} size={size} {...state.props} />
      </Cell>
    ))}
  </div>
)

export const CompareSheet = () => (
  <Section id='pixel-compare' title='Old and new' note='The vector pet before, the pixel pet now.'>
    <Panel>
      {byName(COMPARE_SUBJECTS).map((subject) => (
        <div key={subject.name} className='flex flex-wrap items-end gap-6'>
          <span className='w-24 self-center text-xs font-semibold'>{subject.name}</span>
          <CompareRow subject={subject} Art={OldPetArt} size={96} />
          <CompareRow subject={subject} Art={PetArt} size={96} />
        </div>
      ))}
    </Panel>
  </Section>
)
