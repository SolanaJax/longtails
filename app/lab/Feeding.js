'use client'

import { useState } from 'react'
import { MEAL_SIZES, MEALS, mealSizeOf } from '@/app/components/pet/lib/appetite'
import { Pet } from '@/app/components/pet/Pet'
import { PetArt } from '@/app/components/pet/PetArt'
import { Bowl } from '@/app/components/pet/props/Bowl'
import { Food, FOOD_NAMES, foodNameOf } from '@/app/components/pet/props/Food'
import { speciesPet } from '@/app/lab/brands'
import { Caption, Cell, Section } from '@/app/lab/parts'

// Feeding: how hungry a pet looks, the eating animation for each meal size, every food and the
// bowl.

const appetite = (level) => ({ appetite: { level, reason: 'lab' } })

const LEVEL_CELLS = [
  { caption: 'hungry, worried', options: { mood: 'worried', ...appetite('hungry') } },
  { caption: 'hungry, asleep', options: { mood: 'calm', conditions: ['asleep'], ...appetite('hungry') } },
  { caption: 'peckish', options: { mood: 'calm', ...appetite('peckish') } },
  { caption: 'sick, sad', options: { mood: 'sad', health: 45, ...appetite('sick') } },
  { caption: 'sick, poor health', options: { mood: 'devastated', health: 15, ...appetite('sick') } },
  { caption: 'full, happy', options: { mood: 'happy', ...appetite('full') } },
  { caption: 'full, ecstatic', options: { mood: 'ecstatic', energy: 95, ...appetite('full') } },
  { caption: 'gift', options: { mood: 'happy' }, gift: true },
  { caption: 'hungry, sulking', options: { mood: 'worried', ...appetite('hungry') }, sulking: true }
]

const LEVEL_SPECIES = ['dog', 'cat', 'bird', 'frog', null, 'bunny']

const petFor = (species, options) => {
  const pet = speciesPet(species ?? 'dog', options)

  return { ...pet, kind: { species, items: [] } }
}

const LevelRow = ({ species, size }) => (
  <div className='flex flex-wrap items-end gap-3 py-2'>
    <span className='w-16 self-center text-sm font-semibold'>{species ?? 'plain'}</span>
    {LEVEL_CELLS.map(({ caption, options, gift, sulking }) => (
      <Cell key={caption} caption={caption}>
        <Pet state={petFor(species, options)} size={size} gift={gift} sulking={sulking} />
      </Cell>
    ))}
  </div>
)

export const AppetiteSheet = () => (
  <Section
    id='feeding-levels'
    title='Appetite'
    note='Hungry, peckish (looks like none), sick and full, with a gift, across species and moods.'
  >
    <div className='flex flex-col divide-y' style={{ borderColor: 'var(--lab-line)' }}>
      {LEVEL_SPECIES.map((species) => (
        <LevelRow key={species ?? 'plain'} species={species} size={96} />
      ))}
    </div>
  </Section>
)

// A crowd of things at once: the floor and the head both fill up.
const BUSY_CELLS = [
  { caption: 'baby, hungry', options: { stage: 'baby', ...appetite('hungry') } },
  { caption: 'elder, hat, sick', options: { stage: 'elder', ...appetite('sick') }, items: ['hat'] },
  { caption: 'egg, gift', options: { stage: 'egg', ...appetite('hungry') }, gift: true },
  { caption: 'ghost, gift', options: { stage: 'ghost', ...appetite('hungry') }, gift: true },
  {
    caption: 'packing, crowd, hungry, gift',
    options: { mood: 'worried', conditions: ['packing', 'crowd'], ...appetite('hungry') },
    gift: true
  },
  {
    caption: 'stuck, news, sick',
    options: { mood: 'sad', conditions: ['stuck', 'news'], ...appetite('sick') }
  },
  {
    caption: 'crowd, full, gift',
    options: { mood: 'happy', conditions: ['crowd'], ...appetite('full') },
    gift: true
  }
]

export const AppetiteBusy = () => (
  <Section
    id='feeding-busy'
    title='Appetite with everything else'
    note='Stages, items and conditions on top. Ghosts and eggs never eat; ghosts get no gift.'
  >
    <div className='flex flex-wrap items-end gap-3'>
      {BUSY_CELLS.map(({ caption, options, items = [], gift }) => (
        <Cell key={caption} caption={caption}>
          <Pet
            state={{ ...speciesPet('dog', options), kind: { species: 'dog', items } }}
            size={130}
            gift={gift}
          />
        </Cell>
      ))}
    </div>
  </Section>
)

export const AppetiteNight = () => (
  <section
    data-shot='feeding-night'
    className='flex flex-col gap-3 rounded-3xl p-6'
    style={{ background: 'var(--lab-night)', color: 'var(--lab-night-ink)' }}
  >
    <h2 className='text-lg font-bold'>Appetite at night, 56 and 96 px</h2>
    <div className='flex flex-wrap items-end gap-3'>
      {LEVEL_CELLS.map(({ caption, options, gift, sulking }) => (
        <Cell key={caption} caption={caption} night>
          <div className='flex items-end gap-1'>
            <Pet state={petFor('cat', options)} size={56} gift={gift} sulking={sulking} />
            <Pet state={petFor(null, options)} size={96} gift={gift} sulking={sulking} />
          </div>
        </Cell>
      ))}
    </div>
  </section>
)

const Button = ({ onClick, children }) => (
  <button
    type='button'
    onClick={onClick}
    className='rounded-full px-3 py-1 text-sm font-semibold'
    style={{ background: 'var(--lab-accent)', color: 'var(--lab-card)' }}
  >
    {children}
  </button>
)

const MEAL_SPECIES = ['dog', 'cat', 'bunny', 'robot', null]

const hungryPet = (species) => petFor(species, { mood: 'happy', ...appetite('hungry') })

const lengthOf = (size) => `${ size } ${ MEALS[size].timeline.seconds.toFixed(1) }s`

// The same pet eating each meal size. PetArt keeps the "just ate" face afterwards, so a still
// screenshot shows it; the live pet below goes back to being hungry.
export const MealSheet = () => {
  const [key, setKey] = useState(1)
  const [fed, setFed] = useState(null)
  const replay = () => setKey((value) => value + 1)
  const feed = (usd) => setFed({ size: mealSizeOf(usd), key: Date.now() })

  return (
    <Section
      id='feeding-meals'
      title='Eating'
      note='Food flies in, it chomps, then a happy beat. Crumb $1, snack $5, meal $20.'
    >
      <div className='flex flex-wrap items-center gap-3'>
        <Button onClick={replay}>Replay</Button>
        <Caption>{MEAL_SIZES.map(lengthOf).join(', ')}</Caption>
      </div>
      <div data-shot='feeding-meals-big' className='flex flex-wrap items-end gap-6'>
        {MEAL_SIZES.map((size) => (
          <Cell key={size} caption={`${ size }, $${ MEALS[size].usd }`}>
            <PetArt state={hungryPet('dog')} size={200} meal={{ size, key }} />
          </Cell>
        ))}
      </div>
      <div className='flex flex-wrap items-end gap-3'>
        {MEAL_SPECIES.map((species) => (
          <Cell key={species ?? 'plain'} caption={`${ species ?? 'plain' }, meal`}>
            <div className='flex items-end gap-1'>
              <PetArt state={hungryPet(species)} size={56} meal={{ size: 'meal', key }} />
              <PetArt state={hungryPet(species)} size={110} meal={{ size: 'meal', key }} />
            </div>
          </Cell>
        ))}
      </div>
      <div className='flex flex-wrap items-center gap-4'>
        <Pet state={hungryPet('cat')} size={160} meal={fed} gift={false} />
        <div className='flex flex-col gap-2'>
          <Caption>A live pet: feed it, it eats, then it is hungry again.</Caption>
          <div className='flex gap-2'>
            <Button onClick={() => feed(1)}>Feed $1</Button>
            <Button onClick={() => feed(5)}>Feed $5</Button>
            <Button onClick={() => feed(20)}>Feed $20</Button>
          </div>
        </div>
      </div>
    </Section>
  )
}

const BOWL_LEVELS = ['empty', 0.25, 'some', 0.75, 'full']

export const FoodSheet = () => (
  <Section
    id='feeding-foods'
    title='Food and the bowl'
    note='One treat per species and a coin cookie for plain pets. The bowl is the USDC balance.'
  >
    <div className='flex flex-wrap items-end gap-4'>
      {FOOD_NAMES.map((species) => {
        const known = species === 'plain' ? null : species

        return (
          <Cell key={species} caption={`${ species }: ${ foodNameOf(known) }`}>
            <div className='flex items-end gap-1'>
              <Food species={known} size={24} />
              <Food species={known} size={56} />
            </div>
          </Cell>
        )
      })}
    </div>
    <div className='flex flex-wrap items-end gap-6'>
      {BOWL_LEVELS.map((level) => (
        <Cell key={level} caption={`${ level }`}>
          <div className='flex items-end gap-2'>
            <Bowl level={level} size={40} />
            <Bowl level={level} size={110} />
          </div>
        </Cell>
      ))}
    </div>
  </Section>
)
