import { describe, expect, it } from 'vitest'
import {
  EAR_KINDS,
  MARKING_KINDS,
  PLAIN,
  plainCreatureOf,
  plainPartsOf,
  TAIL_KINDS
} from '@/app/components/pet/hero/coin'
import { heroSceneOf } from '@/app/components/pet/hero/scene'
import { poseOf } from '@/app/components/pet/lib/pose'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { PLAIN_LOOKS, plainOf, statesOf } from '@/app/lab/hero/states'

const sceneOf = (pet, props = {}, creature = PLAIN) => {
  const { meal, ...rest } = props
  const pose = poseOf({ state: pet, meal: meal ? { size: meal, key: 1 } : null, ...rest })
  const look = pixelLookOf(pet)

  return heroSceneOf({ pose, items: look.items, creature, logo: look.logo })
}

const tonesOf = (scene) => new Set([scene.lower, ...scene.upper].flatMap((layer) => {
  return layer.cells.map(([, , tone]) => tone)
}))

const [usdc] = PLAIN_LOOKS

const usedColoursOf = ({ colours, rows }) => {
  const digits = new Set(rows.join('').replaceAll('.', ''))

  return colours.filter((_, at) => digits.has(String(at)))
}

const LOGO_COLOURS = usedColoursOf(usdc.logo)

describe('the plain pet', () => {
  it('is a pet with no animal', () => {
    expect(pixelLookOf(plainOf(usdc)()).species).toBe(null)
  })

  it('wears its logo on the coin', () => {
    const tones = tonesOf(sceneOf(plainOf(usdc)({ mood: 'happy' })))

    expect(LOGO_COLOURS.every((hex) => tones.has(hex))).toBe(true)
  })

  it('keeps the cream coin without a logo or with one of the wrong size', () => {
    const wrongSize = { ...usdc, logo: { ...usdc.logo, size: 11 } }

    const pets = [
      plainOf({ ...usdc, logo: null })({ mood: 'happy' }),
      plainOf(wrongSize)({ mood: 'happy' })
    ]

    pets.forEach((pet) => {
      const tones = tonesOf(sceneOf(pet))

      expect(tones.has('cream')).toBe(true)
      expect([...tones].some((tone) => tone.startsWith('#'))).toBe(false)
    })
  })

  it('says where the real logo picture goes', () => {
    const { coin } = sceneOf(plainOf(usdc)({ mood: 'happy' }))
    const inSquare = ([x, y]) => x >= coin.x && x < coin.x + coin.size &&
      y >= coin.y && y < coin.y + coin.size

    expect(coin.size).toBe(PLAIN.logo.size)
    expect(coin.cells.length).toBeGreaterThan(50)
    expect(coin.cells.every(inSquare)).toBe(true)
  })

  it('has no place for a picture on a baby, an egg or a sulking pet', () => {
    expect(sceneOf(plainOf(usdc)({ stage: 'baby' })).coin).toBe(null)
    expect(sceneOf(plainOf(usdc)({ stage: 'egg' })).coin).toBe(null)
    expect(sceneOf(plainOf(usdc)({ mood: 'sad' }), { sulking: true }).coin).toBe(null)
  })

  it('greys the logo out on a ghost', () => {
    const tones = tonesOf(sceneOf(plainOf(usdc)({ stage: 'ghost' })))

    expect(LOGO_COLOURS.some((hex) => tones.has(hex))).toBe(false)
    expect([...tones].some((tone) => tone.startsWith('#'))).toBe(true)
  })

  it('draws every lab state in every look', () => {
    PLAIN_LOOKS.forEach((look) => statesOf(plainOf(look)).forEach(({ pet, props }) => {
      const scene = sceneOf(pet, props)

      expect(scene.lower.cells.length + scene.upper[0].cells.length).toBeGreaterThan(0)
    }))
  })
})

const COMBINATIONS = EAR_KINDS.flatMap((ears) => TAIL_KINDS.flatMap((tail) => {
  return MARKING_KINDS.map((marking) => ({ ears, tail, marking }))
}))

// The eyes and the mouth on the scene grid (two rows below the drawing's own rows).
const isFace = ([x, y]) => {
  const eyes = (x >= 8 && x <= 11) || (x >= 20 && x <= 23)
  const eyeRows = y >= 7 && y <= 13
  const mouth = x >= 12 && x <= 19 && y >= 13 && y <= 16

  return (eyes && eyeRows) || mouth
}

const faceOf = (scene) => scene.upper.flatMap((layer) => layer.cells).filter(isFace).join(' ')

describe('plain pet variety', () => {
  it('gives a token the same parts every time, and different tokens different parts', () => {
    const seeds = Array.from({ length: 200 }, (_, index) => `token-${ index }`)
    const kinds = new Set(seeds.map((seed) => JSON.stringify(plainPartsOf(seed))))

    expect(plainPartsOf('token-1')).toEqual(plainPartsOf('token-1'))
    expect(kinds.size).toBeGreaterThan(60)
  })

  it('keeps round ears, the tufted tail and no marking as the first plain pet', () => {
    expect(plainCreatureOf({ ears: 'round', tail: 'tuft', marking: 'none' })).toBe(PLAIN)
  })

  it('draws every lab state with every part, with the face and the coin where they were', () => {
    const states = statesOf(plainOf(usdc))

    COMBINATIONS.forEach((parts) => {
      const creature = plainCreatureOf(parts)

      states.forEach(({ name, pet, props }) => {
        const plain = sceneOf(pet, props)
        const scene = sceneOf(pet, props, creature)

        const drawn = scene.lower.cells.length + scene.upper[0].cells.length

        expect(drawn, name).toBeGreaterThan(0)
        expect(scene.coin, name).toEqual(plain.coin)

        if (['sitting', 'kid'].includes(scene.form)) {
          expect(faceOf(scene), name).toBe(faceOf(plain))
        }
      })
    })
  })
})
