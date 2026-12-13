'use client'

import { useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import { Section } from '@/app/lab/parts'
import { ITEMS, SPECIES } from '@/app/lib/pet/kind'
import {
  CONDITION_KEYS,
  CONDITIONS,
  MOODS,
  PALETTES,
  STAGES,
  samplePet
} from '@/app/lab/samples'

const PALETTE_CHOICES = [...Object.keys(PALETTES), 'none']
const SPECIES_CHOICES = ['plain', ...SPECIES]

const START = {
  stage: 'adult',
  mood: 'happy',
  energy: 60,
  health: 90,
  conditions: [],
  seed: 21,
  palette: 'violet',
  species: 'plain',
  items: [],
  logo: true,
  sulking: false
}

const Label = ({ children }) => (
  <span
    className='text-xs font-semibold uppercase tracking-wide'
    style={{ color: 'var(--lab-muted)' }}
  >
    {children}
  </span>
)

const Chip = ({ active, onClick, children, title }) => (
  <button
    type='button'
    title={title}
    onClick={onClick}
    className='rounded-full px-3 py-1 text-sm'
    style={{
      background: active ? 'var(--lab-accent)' : 'var(--lab-bg)',
      color: active ? 'var(--lab-card)' : 'var(--lab-ink)',
      border: '1px solid var(--lab-line)'
    }}
  >
    {children}
  </button>
)

const Choice = ({ label, options, value, onChange }) => (
  <div className='flex flex-col gap-1'>
    <Label>{label}</Label>
    <div className='flex flex-wrap gap-1'>
      {options.map((option) => (
        <Chip key={option} active={option === value} onClick={() => onChange(option)}>
          {option}
        </Chip>
      ))}
    </div>
  </div>
)

const Slider = ({ label, value, onChange }) => (
  <label className='flex flex-col gap-1'>
    <Label>{`${ label }: ${ value }`}</Label>
    <input
      type='range'
      min='0'
      max='100'
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  </label>
)

const toggled = (list, item) => {
  const isOther = (entry) => entry !== item

  return list.includes(item)
    ? list.filter(isOther)
    : [...list, item]
}

const Items = ({ value, onChange }) => (
  <div className='flex flex-col gap-1'>
    <Label>Items</Label>
    <div className='flex flex-wrap gap-1'>
      {ITEMS.map((item) => (
        <Chip
          key={item}
          active={value.includes(item)}
          onClick={() => onChange(toggled(value, item))}
        >
          {item}
        </Chip>
      ))}
    </div>
  </div>
)

const randomSeed = () => Math.floor(Math.random() * 1_000_000)

const Conditions = ({ value, onChange }) => (
  <div className='flex flex-col gap-1'>
    <Label>Conditions</Label>
    <div className='flex flex-wrap gap-1'>
      {CONDITION_KEYS.map((condition) => (
        <Chip
          key={condition}
          title={CONDITIONS[condition]}
          active={value.includes(condition)}
          onClick={() => onChange(toggled(value, condition))}
        >
          {condition}
        </Chip>
      ))}
    </div>
  </div>
)

const SeedPicker = ({ value, onChange }) => (
  <div className='flex flex-col gap-1'>
    <Label>Seed</Label>
    <div className='flex gap-2'>
      <input
        type='number'
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        className='w-28 rounded-lg px-2 py-1 text-sm'
        style={{ border: '1px solid var(--lab-line)', background: 'var(--lab-bg)' }}
      />
      <Chip onClick={() => onChange(randomSeed())}>random</Chip>
    </div>
  </div>
)

const Toggles = ({ settings, update }) => (
  <div className='flex flex-wrap gap-1'>
    <Chip active={settings.logo} onClick={() => update({ logo: !settings.logo })}>logo</Chip>
    <Chip active={settings.sulking} onClick={() => update({ sulking: !settings.sulking })}>
      sulking
    </Chip>
  </div>
)

const Preview = ({ pet, sulking, pats, onPet }) => (
  <div className='flex min-w-0 flex-col items-center gap-3'>
    <div className='flex w-full flex-wrap justify-center gap-3'>
      <div className='rounded-3xl p-2' style={{ background: 'var(--lab-bg)' }}>
        <Pet state={pet} size={320} sulking={sulking} onPet={onPet} />
      </div>
      <div className='rounded-3xl p-2' style={{ background: 'var(--lab-night)' }}>
        <Pet state={pet} size={320} sulking={sulking} onPet={onPet} />
      </div>
    </div>
    <div className='flex flex-wrap items-end justify-center gap-3'>
      <Pet state={pet} size={56} sulking={sulking} />
      <Pet state={pet} size={96} sulking={sulking} />
      <Pet state={pet} size={160} sulking={sulking} />
      <span className='text-sm' style={{ color: 'var(--lab-muted)' }}>{`Taps: ${ pats }`}</span>
    </div>
  </div>
)

export const Playground = () => {
  const [settings, setSettings] = useState(START)
  const [pats, setPats] = useState(0)

  const update = (change) => setSettings((current) => ({ ...current, ...change }))
  const palette = settings.palette === 'none' ? null : settings.palette
  const species = settings.species === 'plain' ? null : settings.species

  const pet = {
    ...samplePet({ ...settings, palette }),
    kind: { species, items: settings.items }
  }

  return (
    <Section
      id='playground'
      title='Playground'
      note='Tap the big pet to say gm.'
    >
      <div className='flex flex-col gap-6 xl:flex-row'>
        <div className='flex max-w-md flex-col gap-4'>
          <Choice
            label='Stage'
            options={STAGES}
            value={settings.stage}
            onChange={(stage) => update({ stage })}
          />
          <Choice
            label='Mood'
            options={MOODS}
            value={settings.mood}
            onChange={(mood) => update({ mood })}
          />
          <Slider
            label='Energy'
            value={settings.energy}
            onChange={(energy) => update({ energy })}
          />
          <Slider
            label='Health'
            value={settings.health}
            onChange={(health) => update({ health })}
          />
          <Conditions
            value={settings.conditions}
            onChange={(conditions) => update({ conditions })}
          />
          <SeedPicker value={settings.seed} onChange={(seed) => update({ seed })} />
          <Choice
            label='Palette'
            options={PALETTE_CHOICES}
            value={settings.palette}
            onChange={(choice) => update({ palette: choice })}
          />
          <Choice
            label='Species'
            options={SPECIES_CHOICES}
            value={settings.species}
            onChange={(choice) => update({ species: choice })}
          />
          <Items value={settings.items} onChange={(items) => update({ items })} />
          <Toggles settings={settings} update={update} />
        </div>
        <Preview
          pet={pet}
          sulking={settings.sulking}
          pats={pats}
          onPet={() => setPats((count) => count + 1)}
        />
      </div>
    </Section>
  )
}
