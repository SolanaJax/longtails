import { describe, expect, it } from 'vitest'
import {
  APPETITES,
  CONDITIONS,
  MOODS,
  STAGES
} from '@/app/lib/pet/contract'
import { DEMO_BOWL_USD, demoHabitat } from '@/app/lib/demo'
import { derivePetState } from '@/app/lib/pet/engine'
import {
  PETS,
  PETS_BY_APPETITE,
  PETS_BY_CONDITION,
  PETS_BY_MOOD,
  PETS_BY_STAGE,
  PET_LIST,
  SAMPLE_KINDS,
  SCENARIOS,
  withSampleKind
} from '@/app/lib/pet/fixtures'

describe('fixtures', () => {
  it('match what the engine makes from their inputs', () => {
    for (const [key, scenario] of Object.entries(SCENARIOS)) {
      expect(PETS[key]).toEqual(withSampleKind(key, derivePetState(scenario.input)))
    }
  })

  it('give many sample pets an animal and every item, and leave a few plain', () => {
    const looks = Object.values(SAMPLE_KINDS)
    const species = looks.map((kind) => kind.species).filter(Boolean)
    const items = looks.flatMap((kind) => kind.items)
    const plain = Object.keys(SCENARIOS).filter((key) => !SAMPLE_KINDS[key])

    expect(new Set(species).size).toBe(species.length)
    expect(species.length).toBeGreaterThan(9)
    expect(new Set(items)).toEqual(new Set(['hat', 'crown', 'glasses']))
    expect(plain.length).toBeGreaterThan(2)

    for (const [key, kind] of Object.entries(SAMPLE_KINDS)) {
      expect(PETS[key].kind).toEqual(kind)
    }
  })

  it('show the hat, crown and glasses on grown pets in the sample habitat', () => {
    const states = demoHabitat().pets.map((pet) => pet.state)
    const wearers = states.filter((state) => state.kind?.items?.length)

    expect(new Set(wearers.flatMap((state) => state.kind.items)))
      .toEqual(new Set(['hat', 'crown', 'glasses']))

    for (const state of wearers) {
      expect(['kid', 'adult', 'elder']).toContain(state.stage)
    }
  })

  it.each(STAGES)('cover the %s stage', (stage) => {
    expect(PETS_BY_STAGE[stage]?.stage).toBe(stage)
  })

  it.each(MOODS)('cover the %s mood on a living pet', (mood) => {
    expect(PETS_BY_MOOD[mood]?.mood).toBe(mood)
    expect(PETS_BY_MOOD[mood]?.stage).not.toBe('ghost')
  })

  it.each(Object.keys(CONDITIONS))('cover the %s condition', (condition) => {
    expect(PETS_BY_CONDITION[condition]?.conditions).toContain(condition)
  })

  // A price move never makes a pet hungry, so no fixture is.
  const LEVELS = APPETITES.filter((level) => level !== 'hungry')

  it.each(LEVELS)('cover the %s appetite', (level) => {
    expect(PETS_BY_APPETITE[level]?.appetite.level).toBe(level)
  })

  // The demo shows the contrast: a dip that is only a dip next to one too sick to eat.
  it('give the sample habitat a bowl, and sick, full and peckish pets', () => {
    const habitat = demoHabitat()
    const pets = habitat.pets.map((card) => card.state)
    const isDown = (pet) => ['worried', 'sad', 'devastated'].includes(pet.mood)
    const levelOf = (pet) => pet.appetite.level
    const levels = pets.map(levelOf)

    expect(habitat.totals.bowlUsd).toBe(DEMO_BOWL_USD)
    expect(DEMO_BOWL_USD).toBeGreaterThan(20)
    expect(levels).toEqual(expect.arrayContaining(['sick', 'full', 'peckish']))
    expect(levels).not.toContain('hungry')
    expect(pets.filter(isDown).map(levelOf)).toEqual(expect.arrayContaining(['peckish', 'sick']))
  })

  it('list every scenario once, with a label', () => {
    expect(PET_LIST.map((pet) => pet.key)).toEqual(Object.keys(SCENARIOS))
    expect(PET_LIST.every((pet) => pet.label.length > 0)).toBe(true)
  })

  it('give every pet a different headline', () => {
    const headlines = PET_LIST.map((pet) => pet.state.headline)

    expect(new Set(headlines).size).toBe(headlines.length)
  })
})
