import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PondCell } from '@/app/components/habitat/Scenery'
import { arrivalOf, feetAt, ranchOf, routeOf } from '@/app/components/habitat/ranch'
import { moveTrip } from '@/app/components/habitat/useRoam'

const widths = [300, 329, 330, 366, 599, 600, 790, 984, 1200]
const counts = Array.from({ length: 25 }, (_, i) => i)
const sizes = widths.flatMap((width) => counts.map((count) => [width, count]))

const fieldOf = (width, count, toys = [], speaker = -1) => {
  const residents = Array.from({ length: count }, (_, i) => ({ speaks: i === speaker }))

  return ranchOf({ width, residents, toys })
}

describe('the farm and its lab preview', () => {
  it('gives the same residents the same scene every time', () => {
    for (const [width, n] of sizes) expect(fieldOf(width, n)).toEqual(fieldOf(width, n))
  })

  it('grows a distinct field for every new household size', () => {
    for (const width of widths) {
      const scenes = counts.map((n) => JSON.stringify(fieldOf(width, n)))
      expect(new Set(scenes).size).toBe(counts.length)
    }
  })

  it('puts drinking spots by the river and hay and shade on the far bank', () => {
    for (const width of widths) {
      const { lanes } = fieldOf(width, 24)
      expect(new Set(lanes.map((lane) => lane.action))).toEqual(new Set(['drink', 'hay', 'shade']))
      for (const lane of lanes) {
        expect(lane.action === 'drink' ? lane.x < width / 4 : lane.x > width * 0.75).toBe(true)
      }
    }
  })

  it('puts homes, stops and lanes on whole pixels inside the farm', () => {
    for (const [width, n] of sizes) {
      const { homes, stops, lanes, height } = fieldOf(width, n)
      const inside = ({ x, y }) => Number.isInteger(x) && Number.isInteger(y) &&
        x >= 0 && x < width && y >= 0 && y < height

      expect([...homes, ...stops, ...lanes].every(inside)).toBe(true)
    }
  })

  it('leaves room for an empty field before a wallet loads', () => {
    for (const width of widths) {
      const field = fieldOf(width, 0)
      expect(field).toMatchObject({ homes: [], stops: [], things: [], lanes: [] })
      expect(field.height).toBeGreaterThanOrEqual(254)
    }
  })

  it('centres the only resident when both banks have room', () => {
    for (const width of [366, 790, 984]) expect(fieldOf(width, 1).homes[0].x).toBe(width / 2)
  })

  it('keeps the pond on the ground in the two-pet lab scene', () => {
    for (const width of [790, 984, 1200]) {
      const { height } = fieldOf(width, 2)
      const y = height - 44
      const html = renderToStaticMarkup(createElement(PondCell, { y, px: 4 }))
      const top = Number(html.match(/top:(\d+)px/)?.[1])
      expect(top).toBeGreaterThan(0)
      expect(top).toBeLessThan(y)
      expect(html).toContain('Make the fish jump')
    }
  })

  it('reserves the gaps between occupied sites for visits', () => {
    const { stops, homes } = fieldOf(984, 4)
    expect(stops).toHaveLength(2)
    for (const stop of stops) {
      const nearest = Math.min(...homes.map((home) => Math.abs(home.x - stop.x)))
      expect(nearest).toBeGreaterThanOrEqual(146)
    }
  })
})

describe('paths across field updates', () => {
  it('keeps every footfall relative to home when a speech bubble changes the row', () => {
    for (const width of widths) {
      const home = fieldOf(width, 8).homes[2]
      const next = fieldOf(width, 8, [], 0).homes[2]
      const target = { x: 120, y: home.y + 100, action: 'drink' }
      const route = routeOf(home, target, -20)
      const trip = { home, route, target, time: 911 }
      const steps = Array.from({ length: 201 }, (_, i) => route.length * i / 200)
      const before = steps.map((step) => feetAt(route, step))
      const dy = next.y - home.y
      expect(dy).toBeGreaterThan(0)
      moveTrip(trip, next)
      expect(trip.time).toBe(911)
      expect(trip.home).toBe(next)
      expect(trip.target).toEqual({ ...target, y: target.y + dy })
      const after = steps.map((step) => feetAt(trip.route, step))
      expect(after).toEqual(before.map(({ x, y }) => ({ x, y: y + dy })))
    }
  })

  it('keeps the same route and arrival clock when only prices change', () => {
    const home = fieldOf(366, 4).homes[0]
    const width = 366
    const route = arrivalOf(home, width)
    const trip = { home, ...route, width, arrival: true, time: -320 }
    const next = { ...home, speed: 14 }
    moveTrip(trip, next)
    expect(trip.home).toBe(next)
    expect(trip.path).toBe(route.path)
    expect(trip.time).toBe(-320)
    expect(feetAt(trip.path, trip.path.length)).toEqual({ x: next.x, y: next.y })
    const moved = { ...home, y: home.y + 110 }
    moveTrip(trip, moved)
    expect(trip.path).toEqual(arrivalOf(moved, width).path)
    expect(trip.time).toBe(-320)
  })
})

describe('field props', () => {
  const toys = Array.from({ length: 12 }, (_, i) => ({ height: 50 + i * 4, id: i }))

  it('keeps every prop within the field and clear of other props', () => {
    for (const [width, n] of sizes) {
      const { things, height } = fieldOf(width, n, toys)
      expect(things.map((item) => item.id)).toEqual(toys.map((item) => item.id))
      things.forEach(({ x, y, height: h }, i) => {
        const clear = (item) => Math.abs(item.x - x) >= 120 ||
          item.y <= y - h || item.y - item.height >= y

        expect(things.slice(i + 1).every(clear)).toBe(true)
        expect(x >= 60 && x <= width - 60 && y >= h && y < height).toBe(true)
      })
    }
  })

  it('puts lone props on alternating sides and leaves the path clear', () => {
    for (const width of widths) {
      const { things } = fieldOf(width, 24, toys.slice(0, 5))
      const places = things.map((thing) => thing.x)
      const left = Math.round(width * 0.31)
      const right = Math.round(width * 0.7)
      expect(places).toEqual([left, right, left, right, left])
    }
  })
})
