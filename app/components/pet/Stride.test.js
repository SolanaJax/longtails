import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PetArt } from '@/app/components/pet/PetArt'
import { HEAD_WEARS } from '@/app/components/pet/wear'
import { SPECIES } from '@/app/lib/pet/kind'

const draw = (state) => renderToStaticMarkup(createElement(PetArt, {
  state,
  wear: ['crown', 'scarf'],
  travel: true,
  withStyles: false
}))

describe('moving pets', () => {
  it.each([...SPECIES, null])('has two separate paws for a dressed %s', (species) => {
    const svg = draw({ kind: { species }, stage: 'adult', health: 99 })

    expect(svg).toContain('class="lt-left"')
    expect(svg).toContain('class="lt-right"')
    expect(svg).not.toContain('fill="null"')
  })

  it.each(['penguin', 'bird', 'robot', 'monkey', 'alien', 'fish', null])(
    'plants both feet on the same baseline for %s', (species) => {
      const svg = draw({ kind: { species }, stage: 'adult', health: 99 })
      expect(svg).toContain('translate(16 22)"><g class="lt-right"')
      expect(svg).toContain('translate(15 22)"><g class="lt-left"')
      expect(svg).toContain('class="lt-arm"')
    }
  )

  it('curls a sleeping pet up without adding a walk cycle', () => {
    const svg = draw({ kind: { species: 'cat' }, stage: 'adult', conditions: ['asleep'] })
    expect(svg).toContain('class="lt-nest"')
    expect(svg).not.toContain('class="lt-stride"')
  })

  it('keeps distinct profiles, including the plain coin pet', () => {
    const views = [...SPECIES, null].map((species) => {
      const pet = draw({ kind: { species }, stage: 'adult', health: 99 })

      return pet.split('class="lt-bearing"')[1].split('class="lt-floor"')[0]
    })

    expect(new Set(views).size).toBe(SPECIES.length + 1)
  })

  it.each([...HEAD_WEARS, 'shades'])('adds %s on top of a scarf', (wear) => {
    const state = { kind: { species: 'dog' }, stage: 'adult', health: 99 }
    const side = (hat) => renderToStaticMarkup(createElement(PetArt, {
      state,
      wear: [hat, 'scarf'],
      travel: true,
      withStyles: false
    })).split('class="lt-bearing"')[1].split('class="lt-floor"')[0]

    expect(side(wear)).not.toBe(side('none'))
  })

  it('leaves eggs, sleepers and ghosts at rest', () => {
    expect(draw({ stage: 'egg' })).not.toContain('lt-stride')
    expect(draw({ stage: 'ghost' })).not.toContain('lt-stride')
    expect(draw({ stage: 'kid', conditions: ['asleep'] })).not.toContain('lt-stride')
  })
})
