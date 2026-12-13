import { describe, expect, it } from 'vitest'
import {
  arrivalOf, arrivalOrder, chaseOf, detour, feetAt, followOf, lifeOf,
  ranchOf, routeOf, tripOf, wanderTo
} from '@/app/components/habitat/ranch'
import { phaseOf } from '@/app/components/pet/lib/gait'

const homesOf = (count) => Array.from({ length: count }, (_, i) => ({ speaks: i % 4 === 1 }))

describe('the meadow', () => {
  it.each([300, 358, 510, 600, 760, 984])('fits pets and guests at %i pixels', (width) => {
    for (let count = 1; count <= 22; count += 1) {
      const toys = [{ height: 74 }, { height: 110 }, { height: 52 }]
      const { homes, height, things } = ranchOf({ width, residents: homesOf(count), toys })
      expect(homes).toHaveLength(count)
      expect(things).toHaveLength(toys.length)

      for (const home of homes) {
        expect(home.x).toBeGreaterThanOrEqual(54)
        expect(home.x).toBeLessThanOrEqual(width - 54)
        expect(home.y).toBeLessThanOrEqual(height - 48)
        const covers = (spot) => spot !== home &&
          Math.abs(spot.x - home.x) < 108 && Math.abs(spot.y - home.y) < 50

        expect(homes.some(covers)).toBe(false)
      }
    }
  })

  it('moves out and back with a clear place to stop', () => {
    const field = { width: 360, height: 320, size: 96 }
    const home = { x: 82, y: 180 }
    const other = { x: 260, y: 200 }
    const target = wanderTo(home, [home, other], field, 0)
    expect(target.x).toBeGreaterThan(116)
    expect(target.x).toBeLessThanOrEqual(305)
    expect(Math.hypot(target.x - other.x, target.y - other.y)).toBeGreaterThan(75)
  })

  it('leaves room for short trips in a crowded phone field', () => {
    const residents = Array.from({ length: 16 }, (_, i) => ({ speaks: [1, 5, 12].includes(i) }))
    const width = 355
    const plan = ranchOf({ width, residents, toys: [] })
    const homes = plan.homes.map((home, index) => ({ ...home, ...residents[index] }))
    const field = { ...plan, width }

    for (const home of homes) {
      expect(wanderTo(home, homes, field, 0)).not.toBeNull()
    }

    const beam = homes[3]
    const below = homes[5]
    const target = wanderTo(beam, homes, field, 0)
    expect(below.y - target.y).toBeGreaterThan(below.size + 117)
  })

  it('keeps quiet and trapped pets at home', () => {
    for (const condition of ['asleep', 'stuck']) {
      expect(lifeOf({ conditions: [condition] }).walks).toBe(false)
    }
    for (const stage of ['egg', 'ghost']) expect(lifeOf({ stage }).walks).toBe(false)
  })

  it('shows pace, energy, poor health and unmet needs', () => {
    const calm = lifeOf({ mood: 'calm', energy: 55 })
    const fast = lifeOf({ mood: 'ecstatic', energy: 55 })
    const hurt = lifeOf({ mood: 'happy', energy: 55, health: 20 })
    expect(fast.rest).toBeLessThan(calm.rest)
    expect(hurt.rest).toBeGreaterThan(calm.rest)
    expect(fast.speed).toBeGreaterThan(calm.speed)
    expect(hurt.speed).toBeLessThan(calm.speed)
    expect(lifeOf({ energy: 90 }).speed).toBeGreaterThan(calm.speed)
    expect(lifeOf({}, true).action).toBe('sniff')
  })

  it('changes legs at the same ground distance in either direction', () => {
    const phases = (sign) => Array.from({ length: 9 }, (_, i) => phaseOf(sign * 2 * i))
    expect(phases(1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0])
    expect(phases(-1)).toEqual(phases(1))
  })
})

describe('farm paths', () => {
  it.each([300, 358, 980])('keeps clear destinations even at capacity at %i px', (width) => {
    const field = { ...ranchOf({ width, residents: homesOf(20), toys: [] }), width }
    const { homes, stops } = field
    expect(stops.length).toBeGreaterThan(0)
    expect(homes.every((home) => home.size === (width < 600 ? 88 : 132))).toBe(true)
    expect(new Set(homes.map((home) => home.pose)).size).toBeGreaterThan(2)
    const target = wanderTo(homes[0], homes, field, 0)
    expect(target).toBeTruthy()
    expect(wanderTo(homes[0], [...homes, target], field, 0)).not.toEqual(target)
  })

  it.each([300, 355, 366, 744, 900, 980, 1100])('clears the jambs at %i px', (width) => {
    const { homes } = ranchOf({ width, residents: homesOf(20), toys: [] })
    for (const home of homes) {
      const { door, exit, path, west } = arrivalOf(home, width)
      const unit = home.size / 44
      expect(door).toBe(Math.round(width * 0.7))
      expect(west).toBe(home.x < door)
      expect(Math.abs(feetAt(exit, 0).x - door)).toBeGreaterThan(34 * unit)
      expect(feetAt(exit, exit.length - home.size)).toEqual({ x: door, y: 0 })
      expect(feetAt(exit, exit.length)).toEqual({ x: door, y: home.size })
      expect(feetAt(path, 0)).toEqual(feetAt(exit, exit.length))
      expect(feetAt(path, path.length)).toEqual({ x: home.x, y: home.y })
    }
  })

  it('seats the pet nearest the door last without reordering the field', () => {
    const homes = [{ row: 0, x: 700 }, { row: 1, x: 690 }, { row: 0, x: 80 }, { row: 0, x: 890 }]
    const order = arrivalOrder({ homes, width: 1000 })
    expect(order.map((pet) => pet.x)).toEqual([690, 80, 890, 700])
    expect(homes[0].x).toBe(700)
  })

  it('has a real clearing on both sides of the last lone pet', () => {
    const plan = ranchOf({ width: 355, residents: homesOf(5), toys: [] })
    expect(plan.stops).toHaveLength(4)
    for (const stop of plan.stops) expect(Number.isInteger(stop.x)).toBe(true)
  })

  it('passes a waiting gift and keeps its landing clear for one visitor', () => {
    const field = { width: 940, height: 900, stops: [], gift: true }
    const home = { x: 210, y: 170, size: 96 }
    const jar = wanderTo(home, [home], field, 1)
    expect(jar.action).toBe('jar')
    expect(wanderTo(home, [home, jar], field, 1)).toBeNull()
    expect(wanderTo(home, [home], { ...field, gift: false }, 1)).toBeNull()
  })

  it('follows a bend in equal distances and stops exactly at both ends', () => {
    const home = { x: 155, y: 244 }
    const stop = { x: 580, y: 256 }
    const route = routeOf(home, stop, -122)
    expect(feetAt(route, -1)).toEqual(home)
    expect(feetAt(route, route.length + 1)).toEqual(stop)
    expect(feetAt(route, route.length / 2).y).toBeLessThan(135)

    for (let d = 10; d < route.length; d += 10) {
      const a = feetAt(route, d - 10)
      const b = feetAt(route, d)
      const moved = Math.hypot(a.x - b.x, a.y - b.y)
      expect(Number.isInteger(b.x) && Number.isInteger(b.y)).toBe(true)
      expect(moved).toBeGreaterThan(7)
      expect(moved).toBeLessThan(12)
    }
  })
})

describe('clear paths', () => {
  it('bends around a sitter or stays home when the way is blocked', () => {
    const home = { x: 120, y: 380, size: 96 }
    const cat = { x: 400, y: 380, size: 96 }
    const target = { x: 720, y: 380 }
    const route = detour(home, target, [home, cat], false)
    expect(feetAt(route, route.length / 2).y).toBeLessThan(250)
    expect(detour(home, cat, [home, cat], false)).toBeNull()
  })

  it.each([355, 980])('keeps walkers and their tags away from sitters at %i', (width) => {
    const plan = ranchOf({ width, residents: homesOf(20), toys: [] })
    const field = { ...plan, width, stops: [...plan.stops, ...plan.lanes] }
    let count = 0

    for (const home of plan.homes) {
      const path = tripOf(home, field, [], count)
      if (!path) continue
      count += 1
      for (let d = 0; d < path.route.length; d += 8) {
        const at = feetAt(path.route, d)
        const hits = (other) => other !== home && Math.abs(other.x - at.x) < 98 &&
          Math.abs(other.y - at.y) < Math.min(other.size, home.size) + 25

        expect(plan.homes.some(hits)).toBe(false)
      }
    }
    expect(count).toBeGreaterThan(5)
  })

  it('lets the faster pet win a tie and gives the runner-up a separate route', () => {
    const slow = { x: 110, y: 200, size: 96, speed: 15 }
    const fast = { ...slow, x: 530, speed: 25 }
    const field = { width: 640, height: 500, homes: [slow, fast], stops: [] }
    const ball = { x: 320, y: 300 }
    const run = chaseOf(ball, field.homes, field, [])
    expect(run.home).toBe(fast)
    const next = followOf(run, field.homes, field, [])
    expect(next.home).toBe(slow)
    expect(next.target.x).toBeLessThan(run.target.x - 132)
    expect(chaseOf(ball, [], field, [])).toBeNull()
  })
})
