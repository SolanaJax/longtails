import { expect, it } from 'vitest'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { crossing, gaitOf, groundAt, poseAt } from '@/app/components/pet/sprite/stride'
import bounds from '@/app/components/pet/sprite/bounds.json'
import { BOARDS } from '@/app/components/pet/sprite/motion'
import { actorOf, pictureOf } from '@/app/components/pet/sprite/scene'
import { HEAD_WEARS } from '@/app/components/pet/wear'

it.each(BOARDS)('keeps the measured $name bounds current', ({ name, art }) => {
  const box = bounds[name.toLowerCase()]
  for (const [action, frames] of Object.entries(art)) {
    const left = Math.min(...frames.map((frame) => frame.x))
    const top = Math.min(...frames.map((frame) => frame.y))
    const end = ({ x, rows }) => x + Math.max(...rows.map((r) => r.length))
    const right = Math.max(...frames.map(end))
    const bottom = Math.max(...frames.map((frame) => frame.y + frame.rows.length))

    expect(box[action]).toEqual([left, top, right, bottom])
  }
})

it.each(BOARDS.filter(({ art }) => art.turn))('fits a dressed $name between posts', ({ name }) => {
  const state = stateOf(name.toLowerCase(), COINS[0])
  for (const wear of HEAD_WEARS) {
    const actor = actorOf({ state, wear, action: 'door' })
    const { cells } = pictureOf(actor, 0)
    const inside = ([x]) => x >= 4 && x < 40
    expect(cells.every(inside)).toBe(true)
  }
})

it('moves from a planted paw to the next by frame', () => {
  expect(groundAt(gaitOf('dog'), 0)).toBe(0)
  expect(groundAt(gaitOf('dog'), 1)).toBe(2)
  expect(groundAt(gaitOf('dog'), 8)).toBe(16)
  expect(groundAt(gaitOf('dog', 'baby'), 1)).toBe(2)
  expect(groundAt(gaitOf('dog', 'adult', 20, true), 4)).toBe(16)
  expect(groundAt(gaitOf('dog', 'adult', 20, true), 8)).toBe(32)
  expect(groundAt(gaitOf('robot'), 1)).toBe(3)
  expect(groundAt(gaitOf('ghost'), 25)).toBe(0)
})

it.each(BOARDS.filter(({ art }) => art.walk))('shows every $name frame in order', ({ name }) => {
  for (const age of ['baby', 'kid', 'adult']) {
    for (const fast of [true, false]) {
      const gait = gaitOf(name.toLowerCase(), age, 23, fast)
      const route = crossing(gait, 111.5)
      const { interval, stops } = route
      expect(interval).toBeGreaterThanOrEqual(100)
      expect(interval).toBeLessThanOrEqual(120)
      const steps = Array.from({ length: 16 }, (_, i) => poseAt(route, i * interval))
      const cycle = [0, 1, 2, 3, 4, 5, 6, 7]
      expect(steps.map((step) => step.frame)).toEqual([...cycle, ...cycle])
      expect(steps[8].cells).toBe(stops[8])
      expect(poseAt(route, route.duration).cells).toBe(route.length)
    }
  }
})

it('uses the same intermediate drawing at every farm scale', () => {
  const state = { ...stateOf('dog', COINS[0]), stage: 'kid' }

  expect(actorOf({ state, size: 88 }).action).toBe('kid')
  expect(actorOf({ state, size: 88, travel: true }).action).toBe('skip')
  expect(actorOf({ state, size: 132, travel: true }).action).toBe('skip')
})
