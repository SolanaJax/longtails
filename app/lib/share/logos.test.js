import { expect, it } from 'vitest'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { codeOf } from '@/app/lib/share/payload'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'
import { cardViewOf } from '@/app/lib/share/view'

const habitat = SAMPLE_CARDS.find((row) => row.label === 'Habitat').card
const mint = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const look = { species: 'dog', hue: 36, letter: 'B', stage: 'adult', mood: 'calm', wear: null }
const pet = { ...look, mint, level: 1 }

it('uses the same logo for the main animal and a smaller habitat pet without a mint', () => {
  const other = { ...look, seed: seedOf(mint), level: 1 }
  const view = cardViewOf(codeOf({ ...habitat, pet, others: [other] }))

  expect(view.pet.logoPixels.size).toBe(20)
  expect(view.others[0].pet.logoPixels).toEqual(view.pet.logoPixels)
})

it('has a picture for a plain pet even when its link has no letter or known mint', () => {
  const other = { ...look, species: null, seed: 1, level: 1, letter: '' }
  const view = cardViewOf(codeOf({ ...habitat, pet, others: [other] }))

  expect(view.others[0].pet.logoPixels).toBeTruthy()
})
