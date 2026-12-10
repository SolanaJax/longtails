import { describe, expect, it } from 'vitest'
import { poseOf } from '@/app/components/pet/lib/pose'
import { rampOf } from '@/app/components/pet/hero/ramp'
import { floorThingOf, formOf, headThingOf, heroSceneOf } from '@/app/components/pet/hero/scene'
import { LEGEND } from '@/app/components/pet/hero/sprite'
import { hexToOklch } from '@/app/components/pet/pixel/tone'

// The approved drawing, dog3, with the flat smile chosen in the second round of art review.
const DOG3 = [
  '................................',
  '................................',
  '................................',
  '..........oooooooooooo..........',
  '........oolllbbbbbbbbboo........',
  '...ooooollbbbbbbbbbbbbbbooooo...',
  '..oeeeolbbbbbbbbbbbbbbbbsoeeeo..',
  '.oeeeeobbwwbbbbbbbbbbwwbsoeeeeo.',
  '.oeeeeobbbbbbbbbbbbbbbbbsoeeeeo.',
  '.oeeeeobbhkbbbbbbbbbbhkbsoeeeeo.',
  '.oeeeeobbkkbbbbbbbbbbkkbsoeeeeo.',
  '.oddeeobbkkbbwkkkkwbbkkbsoeeddo.',
  '.odddeobbbbbwwwkkwwwbbbbsoedddo.',
  '..odddobppbbwwwkkwwwbbppbodddo..',
  '...oooobbbbbwkkttkkwbbbbboooo...',
  '.......osbbbbwwttwwbbbbso.......',
  '........oossssssssssssoo...oo...',
  '..........oooooooooooo....owwo..',
  '.........osssccccccssso...obbo..',
  '........obbbwwwwwwwwbbbo.obbso..',
  '........obbbwwwwwwwwbbboobbso...',
  '.......obbbbwwwwwwwwbbbbbbbso...',
  '......olbbbowwwccwwwobbbsooo....',
  '......olbbbowwwccwwwobbbso......',
  '......obbbbowwwoowwwobbbso......',
  '.....obbbbbowwwoowwwobbbbso.....',
  '.....obssssowcwoowcwossssbo.....',
  '......oooooooooooooooooooo......',
  '................................',
  '................................'
]

const CHAR_OF = Object.fromEntries(Object.entries(LEGEND).map(([char, tone]) => [tone, char]))

// The first frame of a scene, as rows of legend characters on the 32 by 30 drawing grid.
const stillRowsOf = (scene) => {
  const grid = Array.from({ length: 30 }, () => Array(32).fill('.'))
  const layers = [scene.lower, ...scene.tail, ...scene.upper].filter((layer) => !layer.hidden)

  layers.forEach((layer) => layer.cells.forEach(([x, y, tone]) => {
    grid[y - 2][x] = CHAR_OF[tone]
  }))

  return grid.map((row) => row.join(''))
}

const state = (more = {}) => ({
  stage: 'adult',
  mood: 'happy',
  health: 90,
  conditions: [],
  appetite: { level: 'none' },
  ...more
})

const poseFor = (more, options = {}) => poseOf({ state: state(more), ...options })

const distance = (a, b) => {
  const lab = (hex) => {
    const { l, c, h } = hexToOklch(hex)
    const angle = h * Math.PI / 180

    return [l, c * Math.cos(angle), c * Math.sin(angle)]
  }

  const [x, y] = [lab(a), lab(b)]

  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

describe('the hero dog', () => {
  it('draws a happy grown dog exactly like dog3', () => {
    expect(stillRowsOf(heroSceneOf({ pose: poseFor() }))).toEqual(DOG3)
  })

  it('turns the Bonk logo orange into a ramp close to dog3', () => {
    const DOG3_RAMP = {
      outline: '#5a2d1a',
      earShade: '#96421c',
      ear: '#b85a22',
      shade: '#d97a2b',
      body: '#f4a13a',
      light: '#ffc65c'
    }

    const ramp = rampOf('#f19002')

    Object.entries(DOG3_RAMP).forEach(([tone, hex]) => {
      expect(distance(ramp[tone], hex)).toBeLessThan(0.02)
    })
  })

  it('picks the drawing from the stage and the pose', () => {
    expect(formOf(poseFor({ stage: 'egg' }))).toBe('egg')
    expect(formOf(poseFor({ stage: 'ghost' }))).toBe('ghost')
    expect(formOf(poseFor({}, { sulking: true }))).toBe('back')
    expect(formOf(poseFor({ conditions: ['asleep'] }))).toBe('asleep')
    expect(formOf(poseFor({ stage: 'kid' }))).toBe('kid')
    expect(formOf(poseFor({ stage: 'elder' }))).toBe('sitting')
  })

  it('puts one thing on the floor: bowl, then gift, then the most important condition', () => {
    const hungry = poseFor({ appetite: { level: 'hungry' }, conditions: ['stuck'] }, { gift: true })
    const gift = poseFor({ conditions: ['stuck'] }, { gift: true })
    const conditions = poseFor({ conditions: ['nervous', 'news', 'stuck', 'crowd'] })

    expect(floorThingOf(hungry)).toBe('bowlEmpty')
    expect(floorThingOf(gift)).toBe('gift')
    expect(floorThingOf(conditions)).toBe('paper')
    expect(floorThingOf(poseFor({ conditions: ['asleep', 'thin'] }))).toBe(null)
  })

  it('puts one thing on the head: halo, z, ice pack, plaster, crown, then hat', () => {
    const items = ['hat', 'crown']
    const headOf = (pose) => headThingOf({ ...pose, items })

    expect(headOf(poseFor({ stage: 'ghost' }))).toBe('halo')
    expect(headOf(poseFor({ conditions: ['asleep'], appetite: { level: 'sick' } }))).toBe('zzz')
    expect(headOf(poseFor({ appetite: { level: 'sick' }, health: 20 }))).toBe('icePack')
    expect(headOf(poseFor({ health: 20 }))).toBe('plaster')
    expect(headOf(poseFor())).toBe('crown')
    expect(headThingOf({ ...poseFor(), items: ['hat'] })).toBe('hat')
  })

  it('keeps floor things one pixel inside the frame', () => {
    const CONDITION_POSES = ['packing', 'stuck', 'leash', 'news', 'crowd']
    const FLOOR_POSES = [
      poseFor({ appetite: { level: 'hungry' } }),
      poseFor({ appetite: { level: 'sick' } }),
      poseFor({}, { gift: true }),
      ...CONDITION_POSES.map((name) => poseFor({ conditions: [name] }))
    ]

    const cells = FLOOR_POSES.flatMap((pose) => heroSceneOf({ pose }).floor[0].cells)
    const inside = ([x, y]) => x >= 1 && x <= 30 && y >= 1 && y <= 30

    expect(cells.every(inside)).toBe(true)
  })

  it('draws at most one floor thing and one head thing however busy the pet is', () => {
    const pose = poseFor(
      {
        mood: 'devastated',
        health: 10,
        conditions: ['asleep', 'thin', 'packing', 'stuck', 'news', 'crowd', 'leash'],
        appetite: { level: 'sick' }
      },
      { gift: true }
    )

    const scene = heroSceneOf({ pose, items: ['hat', 'crown', 'glasses'] })

    expect(scene.floor).toHaveLength(1)
    expect(scene.headThing).toBe('zzz')
  })
})
