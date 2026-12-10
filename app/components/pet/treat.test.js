import { describe, expect, it } from 'vitest'
import { PLAIN } from '@/app/components/pet/hero/coin'
import { DOG } from '@/app/components/pet/hero/dog'
import { heroSceneOf } from '@/app/components/pet/hero/scene'
import { cellsOf } from '@/app/components/pet/hero/sprite'
import { TREAT } from '@/app/components/pet/hero/things'
import { CRUMB, pixelsOf, THORN } from '@/app/components/pet/sprites'
import { MEAL_SIZES, mealSizeOf, MEALS } from '@/app/components/pet/lib/appetite'
import { poseOf } from '@/app/components/pet/lib/pose'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { sceneOf } from '@/app/components/pet/pixel/scene'
import { dog } from '@/app/lab/hero/states'
import { samplePet } from '@/app/lab/samples'

const TREAT_TONES = new Set(cellsOf(TREAT).map(([, , tone]) => tone))

const treatPose = (pet) => poseOf({ state: pet, meal: { size: 'treat', key: 1 } })

const biteOf = (scene) => scene.eating.find(({ key }) => key === 'bite-0')

const tonesOf = (cells) => new Set(cells.map(([, , tone]) => tone))

describe('the treat', () => {
  it('is free, and never one of the paid meal sizes', () => {
    expect(MEALS.treat.usd).toBe(0)
    expect(MEAL_SIZES).toEqual(['crumb', 'snack', 'meal'])
    expect([0, 1, 5, 20].map(mealSizeOf)).not.toContain('treat')
  })

  it('is one small bite of the star biscuit on the dog and the plain pet', () => {
    const pet = dog({ mood: 'happy' })
    const creatures = [DOG, PLAIN]

    creatures.forEach((creature) => {
      const scene = heroSceneOf({ pose: treatPose(pet), creature })
      const bites = scene.eating.filter(({ key }) => key.startsWith('bite-'))

      expect(bites).toHaveLength(1)
      expect(tonesOf(biteOf(scene).cells)).toEqual(TREAT_TONES)
    })
  })

  it('is a star biscuit on every classic animal, whatever it eats as a meal', () => {
    const species = ['cat', 'frog', 'bear', 'panda', 'robot']

    species.forEach((kind) => {
      const pet = { ...samplePet({ seed: 11 }), kind: { species: kind, items: [] } }
      const tones = tonesOf(biteOf(sceneOf({ pose: treatPose(pet), look: pixelLookOf(pet) })).cells)

      expect(tones, kind).toEqual(new Set(['ink', 'cream', 'tongue', 'goldDeep', 'blueLight']))
    })
  })
})

const sizeOf = (rows) => ({ width: rows[0].length, height: rows.length })

const isHex = ([, , fill]) => /^#[0-9a-f]{6}$/i.test(fill)

describe('the walk sprites', () => {
  it('are a small crumb and a thorn about 8 by 6, every row as wide', () => {
    expect(sizeOf(CRUMB)).toEqual({ width: 5, height: 5 })
    expect(sizeOf(THORN)).toEqual({ width: 8, height: 6 })

    const sprites = [CRUMB, THORN, TREAT]

    sprites.forEach((rows) => {
      expect(rows.every((row) => row.length === rows[0].length)).toBe(true)
    })
  })

  it('come out as pixels in fixed colours, one per drawn cell', () => {
    const drawn = (rows) => rows.join('').replaceAll('.', '').length
    const sprites = [CRUMB, THORN, TREAT]

    sprites.forEach((rows) => {
      const pixels = pixelsOf(rows)

      expect(pixels).toHaveLength(drawn(rows))
      expect(pixels.every(isHex)).toBe(true)
    })
  })

  it('never share colours between the crumb and the treat', () => {
    const coloursOf = (rows) => new Set(pixelsOf(rows).map(([, , fill]) => fill))
    const treat = coloursOf(TREAT)

    expect([...coloursOf(CRUMB)].filter((fill) => treat.has(fill))).toEqual([])
  })
})
