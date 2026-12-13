import { expect, it } from 'vitest'
import { arrivalOf, feetAt } from '@/app/components/habitat/ranch'
import { apronClear, resumeTrip } from '@/app/components/habitat/useRoam'

it.each([1, 4, 8, 12, 20])('never compresses door steps for %i pets', (count) => {
  const actor = { hasAttribute: () => true }
  const queue = Array.from({ length: count }, () => ({ actor, home: { size: 132 } }))

  for (const last of queue) {
    expect(apronClear({ ...last, time: 799 })).toBe(false)
    expect(apronClear({ ...last, time: 900, position: { x: 620, y: 170 }, door: 620 })).toBe(false)
  }
})

it.each([0, 170, 590])('keeps an arrival at %i ms through a sidebar resize', (time) => {
  const home = { x: 760, y: 170, size: 132, walks: true }
  const actor = {}
  const trip = { ...arrivalOf(home, 919), arrival: true, width: 919, home, actor, time }
  const next = { ...home, x: 758 }
  const resumed = resumeTrip(trip, actor, next, 917, 919)

  expect(resumed).toBe(true)
  expect(trip.time).toBe(time)
  expect(trip.home).toBe(next)
  expect(trip.door).toBe(Math.round(917 * 0.7))
  expect(feetAt(trip.path, trip.path.length)).toEqual({ x: 758, y: 170 })
})

it('moves the door even when a left bank home has not moved', () => {
  const home = { x: 144, y: 170, size: 132, walks: true }
  const actor = {}
  const trip = { ...arrivalOf(home, 919), arrival: true, width: 919, home, actor }

  expect(resumeTrip(trip, actor, home, 917, 919)).toBe(true)
  expect(trip.door).toBe(642)
})

it('waits for the previous pet to clear the apron even after its front step', () => {
  const home = { x: 45, y: 180, size: 132 }
  const actor = { hasAttribute: () => true }
  const last = { ...arrivalOf(home, 917), actor, home, duration: 1500 }

  expect(apronClear({ ...last, time: 160 })).toBe(false)
  expect(apronClear({ ...last, time: 380 })).toBe(false)
  expect(apronClear({ ...last, time: 1400, position: home })).toBe(true)
})
