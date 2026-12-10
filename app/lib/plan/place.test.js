import { describe, expect, it } from 'vitest'
import { countPlaceOf, isOverlap, labelRightOf, markBoxOf } from '@/app/lib/plan/place'

const BOUNDS = { left: 0, right: 340, top: 0, bottom: 400 }

describe('placing the chart\'s words clear of the buys', () => {
  it('keeps the "x5" over its dot to the left when nothing is there', () => {
    const place = countPlaceOf({ cx: 328, cy: 200, text: 'x5', blocks: [], bounds: BOUNDS })

    expect(place).toMatchObject({ x: 328, y: 187 })
  })

  // The tester's end card: day 29's dot sat up and to the left of the last day's.
  it('moves the "x5" off a dot next to it, and stays inside the chart', () => {
    const blocks = [markBoxOf({ cx: 328, cy: 200 }), markBoxOf({ cx: 317, cy: 185 })]
    const place = countPlaceOf({ cx: 328, cy: 200, text: 'x5', blocks, bounds: BOUNDS })

    expect(blocks.some((block) => isOverlap(place.box, block))).toBe(false)
    expect(place.box.right).toBeLessThanOrEqual(BOUNDS.right)
  })

  it('steps a label left off a dot, and leaves it at the end when the end is clear', () => {
    const label = { top: 100, text: 'You $0.01725', width: 340, right: 12, left: 12 }
    const dot = markBoxOf({ cx: 300, cy: 110 })
    const right = labelRightOf({ ...label, blocks: [dot] })
    const box = { left: 340 - right - 102, right: 340 - right, top: 100, bottom: 120 }

    expect(right).toBeGreaterThan(12)
    expect(isOverlap(box, dot)).toBe(false)
    expect(labelRightOf({ ...label, blocks: [] })).toBe(12)
  })

  it('leaves a label at the end when every place along its line covers the same', () => {
    const wall = { left: 0, right: 340, top: 90, bottom: 130 }
    const label = { top: 100, text: 'Plan $1.23', width: 340, right: 12, left: 12 }

    expect(labelRightOf({ ...label, blocks: [wall] })).toBe(12)
  })

  // The end card: dots all along the line, and the "x4" at its end.
  it('never covers a count, even where it must cover a dot', () => {
    const label = { top: 100, text: 'Plan $0.01949', width: 340, right: 12, left: 12 }
    const dots = Array.from({ length: 30 }, (_, day) => markBoxOf({ cx: 12 + day * 11, cy: 110 }))
    const count = { left: 311, right: 328, top: 98, bottom: 110 }
    const right = labelRightOf({ ...label, blocks: dots, counts: [count] })
    const box = { left: 340 - right - 109, right: 340 - right, top: 100, bottom: 120 }

    expect(isOverlap(box, count)).toBe(false)
  })

  // Two dots over it, one under it and one to its left: under it covers one, the first such.
  it('puts the "x5" where it covers the fewest marks when none is clear', () => {
    const blocks = [[190, 180], [205, 180], [200, 220], [180, 200]].map(([cx, cy]) => {
      return markBoxOf({ cx, cy })
    })

    const place = countPlaceOf({ cx: 200, cy: 200, text: 'x5', blocks, bounds: BOUNDS })

    expect(place).toMatchObject({ x: 200, y: 223 })
  })
})
