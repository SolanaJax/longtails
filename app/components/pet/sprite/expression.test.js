import { expect, it } from 'vitest'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { actorOf, pictureOf } from '@/app/components/pet/sprite/scene'
import { RUNNERS } from '@/app/components/pet/sprite/steps'
import { gestureOf, gesturing } from '@/app/components/pet/sprite/gestures'
import { moodForChange } from '@/app/lib/pet/engine/mood'

const petOf = (kind, change) => ({
  ...stateOf(kind, COINS[0]),
  mood: moodForChange(change),
  vitals: [{ key: 'change24h', value: change }]
})

const pictureKey = (actor) => JSON.stringify(pictureOf(actor, 0).cells)

it.each(RUNNERS)('distinguishes eight price faces on a %s portrait', (kind) => {
  const values = [-45, -22, -9, -1.6, 0, 1.6, 9, 30]
  for (const size of [24, 72, 84, 150]) {
    const actors = values.map((value) => actorOf({ state: petOf(kind, value), size }))

    expect(new Set(actors.map(pictureKey)).size).toBe(values.length)
    expect(actors[1].expression).toBe('sad')
    expect(actors[5].expression).toBe('up')
  }
})

it.each(RUNNERS)('keeps both tears visible on a crying %s through gestures', (kind) => {
  for (const size of [72, 84, 150]) {
    const actor = actorOf({ state: petOf(kind, -22), size })
    for (const tick of [0, 7, 21, 33]) {
      const pose = gesturing(actor, gestureOf(actor, tick))
      const [x] = pose.frames[0].eye
      const { cells } = pictureOf(pose, 0)
      const tears = cells.filter(([, , colour]) => colour === '#53dfff')

      expect(tears.some(([a]) => a < x)).toBe(true)
      expect(tears.some(([a]) => a > x)).toBe(true)
    }
  }
})

it('matches badge rounding and keeps hidden prices and stablecoin signs out of the smile', () => {
  const state = petOf('frog', 1.6)
  const portrait = (patch) => actorOf({ state: { ...state, ...patch }, size: 84 })

  expect(portrait(petOf('frog', -0.0095)).expression).toBe('flat')
  expect(portrait({ vitals: [] }).expression).toBeNull()
  expect(portrait({ isStablecoin: true }).expression).toBeNull()
  expect(portrait({ stage: 'egg' }).expression).toBeNull()
  expect(portrait({ stage: 'ghost' }).expression).toBeNull()
})

it('keeps small moves opposite through growth and leaves player reactions intact', () => {
  for (const stage of ['baby', 'kid', 'adult', 'elder']) {
    const state = { ...petOf('frog', -1.6), stage }
    expect(actorOf({ state }).expression).toBe('down')
    expect(actorOf({ state, reacting: true }).expression).toBeNull()
    expect(actorOf({ state, travel: true }).expression).toBeNull()
  }
})
