import { expect, it } from 'vitest'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { gestureOf, gesturing } from '@/app/components/pet/sprite/gestures'
import { BOARDS } from '@/app/components/pet/sprite/motion'
import { actorOf, indexOf, pictureOf } from '@/app/components/pet/sprite/scene'

const rangeOf = (frames) => {
  const tops = frames.map(({ cells }) => Math.min(...cells.map(([, y]) => y)))

  return Math.max(...tops) - Math.min(...tops)
}

it.each(BOARDS)('animates $name at rest without indexing a second time', ({ name }) => {
  const state = stateOf(name.toLowerCase(), COINS[0])
  const actor = actorOf({ state, wear: [] })
  const seen = new Set()
  for (let tick = 0; tick < 100; tick += 1) {
    const cue = gestureOf(actor, tick)
    const pose = gesturing(actor, cue)
    expect(indexOf(pose, tick)).toBe(0)
    expect(gesturing(actor, cue)).toBe(pose)
    seen.add(pose)
  }

  const images = [...seen].map((pose) => pictureOf(pose, 0))
  expect(rangeOf(images)).toBeGreaterThanOrEqual(2)
})

const walkers = BOARDS.filter(({ art }) => art.walk)
it.each(walkers)('lifts the $name body in every travelling gait', ({ name }) => {
  const state = stateOf(name.toLowerCase(), COINS[0])
  for (const stage of ['baby', 'kid', 'adult']) {
    const actions = stage === 'adult' ? ['walk', 'run'] : ['walk']
    for (const action of actions) {
      const actor = actorOf({ state: { ...state, stage }, wear: [], action })
      const images = actor.frames.map((_, i) => pictureOf(actor, i))
      expect(rangeOf(images)).toBeGreaterThanOrEqual(2)
    }
  }
})

it.each(['baby', 'kid'])('settles a %s bird on its own feet', (stage) => {
  const state = { ...stateOf('bird', COINS[0]), stage }
  const stride = actorOf({ state, action: 'walk' })
  const landing = actorOf({ state, action: 'land' })

  expect(landing.frames).toEqual(gesturing(stride, [0, 0, -2]).frames)
})

it('preserves the two eating phases through a lean', () => {
  const state = stateOf('dog', COINS[0])
  const actor = actorOf({ state, action: 'chew' })
  const pose = (i) => gesturing(actor, gestureOf(actor, i))

  expect(pose(0).phase).toBe(0)
  expect(pose(1).phase).toBe(1)
})

it.each(walkers)('blinks on each young $name face without moving the ears', ({ name }) => {
  for (const stage of ['baby', 'kid']) {
    const state = { ...stateOf(name.toLowerCase(), COINS[0]), stage }
    const actor = actorOf({ state, wear: [] })
    const cue = gestureOf({ ...actor, offset: 0 }, 21)
    const blink = gesturing(actor, cue).frames[0]

    expect(blink.hat).toEqual(actor.frames[0].hat)
    expect(blink.rows).not.toEqual(actor.frames[0].rows)
    const widths = (frame) => frame.rows.map((row) => row.length)
    expect(widths(blink)).toEqual(widths(actor.frames[0]))
  }
})

it('keeps the compact plan portrait in its crop while reacting', () => {
  const state = stateOf('bunny', COINS[0])
  const actor = actorOf({ state, size: 64, reacting: true })
  expect(actor.icon).toBe(true)
  expect(actor.action).toBe('pat')
  const poses = [0, 2].map((t) => gesturing(actor, gestureOf(actor, t)))
  expect(pictureOf(poses[0], 0)).not.toEqual(pictureOf(poses[1], 0))
})
