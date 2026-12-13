import { Pet } from '@/app/components/pet/Pet'
import { BRANDS, brandPet, speciesPet } from '@/app/lab/brands'
import { Caption, Cell, Section } from '@/app/lab/parts'
import { ITEMS, SPECIES } from '@/app/lib/pet/kind'

// The species, items and real-logo pets, for checking that every animal reads at every size.

const SIZE_CELLS = [
  { size: 56, mood: 'happy' },
  { size: 96, mood: 'calm' },
  { size: 220, mood: 'happy' }
]

const LOOK_CELLS = [
  { caption: 'ecstatic', options: { mood: 'ecstatic', energy: 95 } },
  { caption: 'sad', options: { mood: 'sad', health: 45 } },
  { caption: 'devastated', options: { mood: 'devastated', health: 15 } },
  { caption: 'baby', options: { stage: 'baby', mood: 'happy' } },
  { caption: 'elder', options: { stage: 'elder', mood: 'calm' } },
  { caption: 'egg', options: { stage: 'egg', mood: 'happy' } },
  { caption: 'ghost', options: { stage: 'ghost', mood: 'calm' } },
  { caption: 'sulking', options: { mood: 'worried' }, sulking: true },
  { caption: 'busy', options: { mood: 'worried', conditions: ['packing', 'news', 'leash'] } }
]

const SpeciesRow = ({ species }) => (
  <div data-shot={`species-${ species }`} className='flex flex-wrap items-end gap-3 py-2'>
    <span className='w-16 self-center text-sm font-semibold'>{species}</span>
    {SIZE_CELLS.map(({ size, mood }) => (
      <Cell key={size} caption={`${ size }px`}>
        <Pet state={speciesPet(species, { mood })} size={size} />
      </Cell>
    ))}
    {LOOK_CELLS.map(({ caption, options, sulking }) => (
      <Cell key={caption} caption={caption}>
        <Pet state={speciesPet(species, options)} size={96} sulking={sulking} />
      </Cell>
    ))}
  </div>
)

export const SpeciesSheet = () => (
  <Section
    id='species'
    title='Every species'
    note='At 56, 96 and 220 px, then in other moods, stages and poses at 96 px.'
  >
    <div className='flex flex-col divide-y' style={{ borderColor: 'var(--lab-line)' }}>
      {SPECIES.map((species) => <SpeciesRow key={species} species={species} />)}
    </div>
  </Section>
)

export const SpeciesNight = () => (
  <section
    data-shot='species-night'
    className='flex flex-col gap-3 rounded-3xl p-6'
    style={{ background: 'var(--lab-night)', color: 'var(--lab-night-ink)' }}
  >
    <h2 className='text-lg font-bold'>Every species at night, 56 and 96 px</h2>
    <div className='flex flex-wrap items-end gap-3'>
      {SPECIES.map((species) => (
        <Cell key={species} caption={species} night>
          <div className='flex items-end gap-1'>
            <Pet state={speciesPet(species, { mood: 'happy' })} size={56} />
            <Pet state={speciesPet(species, { mood: 'sad' })} size={96} />
          </div>
        </Cell>
      ))}
    </div>
  </section>
)

const ITEM_SAMPLES = [
  ...ITEMS.map((item) => ({ caption: `plain, ${ item }`, species: null, items: [item] })),
  { caption: 'dog, hat', species: 'dog', items: ['hat'] },
  { caption: 'cat, glasses', species: 'cat', items: ['glasses'] },
  { caption: 'frog, hat', species: 'frog', items: ['hat'] },
  { caption: 'bunny, crown', species: 'bunny', items: ['crown'] },
  { caption: 'penguin, glasses', species: 'penguin', items: ['glasses'] },
  { caption: 'elder fox, glasses', species: 'fox', items: ['glasses'], options: { stage: 'elder' } },
  { caption: 'egg, hat', species: 'dog', items: ['hat'], options: { stage: 'egg' } },
  { caption: 'ghost, crown', species: 'bull', items: ['crown'], options: { stage: 'ghost' } },
  { caption: 'baby, crown', species: 'panda', items: ['crown'], options: { stage: 'baby' } },
  { caption: 'sulking, hat', species: 'dog', items: ['hat'], sulking: true },
  { caption: 'asleep, hat', species: 'pig', items: ['hat'], options: { conditions: ['asleep'] } }
]

const itemPet = ({ species, items, options = {} }) => {
  const pet = speciesPet(species ?? 'dog', { mood: 'happy', ...options })

  return { ...pet, kind: { species, items } }
}

export const ItemsRow = () => (
  <Section id='items' title='Items' note='A hat, crown or glasses sits on any species.'>
    <div className='flex flex-wrap items-end gap-3'>
      {ITEM_SAMPLES.map((sample) => (
        <Cell key={sample.caption} caption={sample.caption}>
          <Pet state={itemPet(sample)} size={130} sulking={sample.sulking} />
        </Cell>
      ))}
    </div>
  </Section>
)

const captionOf = (pet) => `${ pet.symbol }: ${ pet.kind.species ?? 'plain' }`

export const BrandRow = () => (
  <Section
    id='brands'
    title='Real tokens'
    note='Real logos and the palettes read from them. The kind comes from kindOf on the name.'
  >
    <div className='grid grid-cols-[repeat(auto-fit,minmax(172px,1fr))] gap-3'>
      {BRANDS.map((brand) => {
        const pet = brandPet(brand, { mood: 'happy' })

        return (
          <Cell key={brand.symbol} caption={captionOf(pet)}>
            <div className='flex items-end'>
              <Pet state={pet} size={56} />
              <Pet state={pet} size={110} />
            </div>
          </Cell>
        )
      })}
    </div>
    <Caption>
      Bodies take the logo&apos;s main colour. Black, white and grey logos get a grey body.
    </Caption>
  </Section>
)
