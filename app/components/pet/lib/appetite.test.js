import { describe, expect, it } from 'vitest'
import {
  appetiteOf,
  floorOf,
  mealOf,
  mealSizeOf,
  MEAL_SIZES,
  MEALS
} from '@/app/components/pet/lib/appetite'
import { poseOf } from '@/app/components/pet/lib/pose'

const pet = (overrides = {}) => ({
  stage: 'adult',
  mood: 'worried',
  health: 90,
  conditions: [],
  appetite: { level: 'hungry', reason: 'Healthy dip' },
  ...overrides
})

describe('appetiteOf', () => {
  it('reads the level and treats anything else as none', () => {
    expect(appetiteOf(pet())).toBe('hungry')
    expect(appetiteOf(pet({ appetite: { level: 'starving' } }))).toBe('none')
    expect(appetiteOf(pet({ appetite: undefined }))).toBe('none')
    expect(appetiteOf(null)).toBe('none')
  })

  it('never lets ghosts or eggs eat', () => {
    expect(appetiteOf(pet({ stage: 'ghost' }))).toBe('none')
    expect(appetiteOf(pet({ stage: 'egg' }))).toBe('none')
  })
})

describe('mealOf', () => {
  it('knows the three sizes, biggest gets the most food', () => {
    expect(mealOf({ size: 'snack', key: 3 }, 'adult')).toMatchObject({ size: 'snack', key: 3 })
    expect(MEALS.meal.pieces).toBeGreaterThan(MEALS.snack.pieces)
    expect(MEALS.snack.pieces).toBeGreaterThan(MEALS.crumb.pieces)
  })

  it('runs longer for a bigger meal, and the happy beat comes after the last bite lands', () => {
    const { crumb, snack, meal } = MEALS

    expect(snack.timeline.seconds).toBeGreaterThan(crumb.timeline.seconds)
    expect(meal.timeline.seconds).toBeGreaterThan(snack.timeline.seconds)

    MEAL_SIZES.forEach((size) => {
      const { bites, biteSeconds, yumAt } = MEALS[size].timeline
      const lastLands = bites.at(-1) + biteSeconds

      expect(bites).toHaveLength(MEALS[size].pieces)
      expect(lastLands).toBeLessThan(yumAt)
    })
  })

  it('picks a size for any feed amount', () => {
    expect(mealSizeOf(1)).toBe('crumb')
    expect(mealSizeOf(4.99)).toBe('crumb')
    expect(mealSizeOf(5)).toBe('snack')
    expect(mealSizeOf(20)).toBe('meal')
    expect(mealSizeOf(500)).toBe('meal')
    expect(mealSizeOf(undefined)).toBe('crumb')
  })

  it('ignores unknown sizes, ghosts and eggs', () => {
    expect(mealOf({ size: 'feast', key: 1 }, 'adult')).toBeNull()
    expect(mealOf({ size: 'meal', key: 1 }, 'ghost')).toBeNull()
    expect(mealOf({ size: 'meal', key: 1 }, 'egg')).toBeNull()
    expect(mealOf(null, 'adult')).toBeNull()
  })
})

describe('floorOf', () => {
  it('puts the bowl on the right, and on the left when the suitcase is there', () => {
    expect(floorOf({ suitcase: false, bowl: true, gift: false }).bowl.side).toBe('right')
    expect(floorOf({ suitcase: true, bowl: true, gift: false }).bowl.side).toBe('left')
  })

  it('gives the gift the other side, and drops it when there is no room', () => {
    const both = floorOf({ suitcase: false, bowl: true, gift: true })
    const crowded = floorOf({ suitcase: true, bowl: true, gift: true })

    expect(both.gift.side).toBe('left')
    expect(both.taken).toHaveLength(2)
    expect(crowded.bowl.side).toBe('left')
    expect(crowded.gift).toBeNull()
  })
})

describe('poseOf with feeding', () => {
  it('turns a worried hungry pet into a bright-eyed one looking at its bowl', () => {
    const pose = poseOf({ state: pet() })

    expect(pose.floor.bowl.side).toBe('right')
    expect(pose.face).toMatchObject({ eyes: 'open', mouth: 'lick', brows: null, tears: null })
    expect(pose.face.gaze.x).toBeGreaterThan(0)
    expect(pose.effect).toBeNull()
  })

  it('lets a sleeping hungry pet dream with its eyes shut', () => {
    const pose = poseOf({ state: pet({ conditions: ['asleep'] }) })

    expect(pose.face.eyes).toBe('closed')
    expect(pose.face.drool).toBe(true)
  })

  it('gives a sick pet a thermometer and an ice pack instead of a plaster', () => {
    const state = pet({ mood: 'sad', health: 20, appetite: { level: 'sick' } })
    const pose = poseOf({ state })

    expect(pose.face.mouth).toBe('thermometer')
    expect(pose.face.icePack).toBe(true)
    expect(pose.face.plaster).toBe(false)
    expect(pose.face.sick).toBe(true)
    expect(pose.arms.right).toBe(66)
  })

  it('makes a full pet round with a paw on its belly', () => {
    const pose = poseOf({ state: pet({ mood: 'happy', appetite: { level: 'full' } }) })

    expect(pose.round).toBe(true)
    expect(pose.arms.right).toBeLessThan(0)
    expect(pose.floor.bowl).toBeNull()
  })

  it('lets a meal win over hunger, sulking and sleep', () => {
    const state = pet({ conditions: ['asleep'] })
    const pose = poseOf({ state, sulking: true, meal: { size: 'meal', key: 1 } })

    expect(pose.eating.size).toBe('meal')
    expect(pose.sulking).toBe(false)
    expect(pose.face).toMatchObject({ eyes: 'joy', mouth: 'yum' })
    expect(pose.floor.bowl).toBeNull()
    expect(pose.round).toBe(true)
  })

  it('leaves peckish and none pets as they were', () => {
    const plain = poseOf({ state: pet({ appetite: undefined }) })
    const peckish = poseOf({ state: pet({ appetite: { level: 'peckish' } }) })

    expect(peckish.face).toEqual(plain.face)
    expect(peckish.arms).toEqual(plain.arms)
    expect(plain.floor.bowl).toBeNull()
  })

  it('never feeds or gifts a ghost', () => {
    const state = pet({ stage: 'ghost' })
    const pose = poseOf({ state, meal: { size: 'meal', key: 1 }, gift: true })

    expect(pose.eating).toBeNull()
    expect(pose.floor.bowl).toBeNull()
    expect(pose.floor.gift).toBeNull()
  })

  it('puts a gift on the floor', () => {
    const pose = poseOf({ state: pet({ appetite: undefined }), gift: true })

    expect(pose.floor.gift.side).toBe('right')
  })
})
