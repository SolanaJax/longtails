import { describe, expect, it } from 'vitest'
import {
  nearestOf,
  pathBoxesOf,
  pathCellsOf,
  placeClusters,
  randomOf,
  rowLeftOf,
  sceneOf,
  seedOf
} from '@/app/components/habitat/sceneryLayout'

const WALLETS = [
  'G5G4hUkfhThtQ99jHjap6anQcfyEpo9R4GSRn4QfdgGc',
  '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
  'So11111111111111111111111111111111111111112',
  ...Array.from({ length: 200 }, (_, index) => `wallet-${ index }`)
]

const isShare = (value) => value >= 0 && value < 1

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('the seeded scenery', () => {
  it('gives one wallet the same scene every time', () => {
    WALLETS.forEach((wallet) => expect(sceneOf(wallet)).toEqual(sceneOf(wallet)))
  })

  it('gives different wallets different scenes', () => {
    const looks = new Set(WALLETS.map((wallet) => JSON.stringify(sceneOf(wallet))))

    expect(looks.size).toBe(WALLETS.length)
  })

  it('uses both landmarks and both pond sides', () => {
    const scenes = WALLETS.map(sceneOf)

    expect(new Set(scenes.map((scene) => scene.landmark))).toEqual(new Set(['barn', 'windmill']))
    expect(new Set(scenes.map((scene) => scene.reedsLeft))).toEqual(new Set([true, false]))
  })

  it('keeps every position a share of the width, and the hill\'s items in their own slots', () => {
    WALLETS.map(sceneOf).forEach((scene) => {
      const places = scene.crest.map((item) => item.at)
      const stars = scene.stars.flatMap((star) => [star.x, star.y])

      expect([...places, ...stars, scene.landmarkAt, scene.groveAt].every(isShare)).toBe(true)
      expect(scene.landmarkAt).toBeGreaterThanOrEqual(0.36)
      expect(scene.landmarkAt).toBeLessThanOrEqual(0.54)
      expect(scene.butterflies).toHaveLength(3)

      const gaps = scene.crest.slice(1).map((item, index) => item.at - scene.crest[index].at)

      expect(gaps.every((gap) => gap >= 0.1)).toBe(true)
    })
  })

  it('makes the same numbers from one seed, and handles a missing wallet', () => {
    const first = randomOf(seedOf('abc'))
    const second = randomOf(seedOf('abc'))
    const numbers = Array.from({ length: 50 }, () => first())

    expect(numbers).toEqual(Array.from({ length: 50 }, () => second()))
    expect(numbers.every(isShare)).toBe(true)
    expect(sceneOf(undefined)).toEqual(sceneOf(''))
  })
})

describe('the landmark row', () => {
  it('centres the first landmark on its share when there is room', () => {
    expect(rowLeftOf({ width: 1000, share: 0.4, first: 60, row: 200, right: 88 })).toBe(370)
  })

  it('moves the row left so it never reaches the sun, and never past the left edge', () => {
    expect(rowLeftOf({ width: 400, share: 0.54, first: 60, row: 200, right: 88 })).toBe(112)
    expect(rowLeftOf({ width: 200, share: 0.5, first: 60, row: 300, right: 88 })).toBe(0)
  })

  it('picks the nearest gap, or the value itself with no gaps', () => {
    expect(nearestOf([120, 240], 170)).toBe(120)
    expect(nearestOf([120, 240], 190)).toBe(240)
    expect(nearestOf([], 77)).toBe(77)
  })
})

describe('the dirt path', () => {
  const path = (seed) => pathCellsOf({ fromX: 60, toX: 40, top: -3, rows: 200, seed })

  it('starts under the landmark, runs to the bottom and then keeps to the gap', () => {
    const isLower = ([, y]) => y >= 10
    const isTop = ([, y]) => y === -3
    const inGap = ([x]) => x >= 38 && x <= 42
    const isDirt = ([, , tone]) => tone === 'p' || tone === 'q'

    WALLETS.slice(0, 40).map(seedOf).forEach((seed) => {
      const cells = path(seed)
      const ys = cells.map(([, y]) => y)

      expect(Math.min(...ys)).toBe(-3)
      expect(Math.max(...ys)).toBe(199)
      expect(cells.filter(isTop).map(([x]) => x)).toEqual([59, 60, 61])
      expect(cells.filter(isLower).every(inGap)).toBe(true)
      expect(cells.every(isDirt)).toBe(true)
    })
  })

  it('is the same for one seed and covers every row it uses with one box', () => {
    const cells = path(7)
    const boxes = pathBoxesOf(cells, 3)

    const isRowBox = (box) => box.w === 9 && box.h === 3

    expect(path(7)).toEqual(cells)
    expect(boxes).toHaveLength(203)
    expect(boxes.every(isRowBox)).toBe(true)
  })
})

describe('the field clusters', () => {
  const KINDS = [
    { kind: 'bush', width: 10, height: 6, weight: 2 },
    { kind: 'rocks', width: 8, height: 3, weight: 1 }
  ]

  const fieldOf = (seed, blocked) => placeClusters({
    width: 366,
    height: 1800,
    px: 3,
    seed,
    blocked,
    kinds: KINDS
  })

  const random = randomOf(99)

  const blockedOf = () => Array.from({ length: 30 }, () => ({
    x: Math.round(random() * 300),
    y: Math.round(random() * 1700),
    w: 40 + Math.round(random() * 60),
    h: 40 + Math.round(random() * 100)
  }))

  it('never puts a cluster on a blocked box, on another cluster or off the field', () => {
    Array.from({ length: 30 }, (_, seed) => seed).forEach((seed) => {
      const blocked = blockedOf()
      const clusters = fieldOf(seed, blocked)

      expect(clusters.length).toBeGreaterThan(0)
      clusters.forEach((cluster, index) => {
        expect(blocked.some((box) => overlaps(cluster, box))).toBe(false)
        expect(clusters.slice(index + 1).some((other) => overlaps(cluster, other))).toBe(false)
        expect(cluster.x >= 0 && cluster.x + cluster.w <= 366).toBe(true)
        expect(cluster.y >= 0 && cluster.y + cluster.h <= 1800).toBe(true)
        expect(cluster.x % 3 === 0 && cluster.y % 3 === 0).toBe(true)
      })
    })
  })

  it('gives the same field the same clusters, and keeps to the allowed spots', () => {
    const blocked = blockedOf()
    const edges = (x, width) => x < 60 || x + width > 306
    const kept = placeClusters({
      width: 366,
      height: 1800,
      px: 3,
      seed: 4,
      blocked,
      kinds: KINDS,
      allowed: edges
    })

    expect(fieldOf(4, blocked)).toEqual(fieldOf(4, blocked))
    expect(kept.every((cluster) => edges(cluster.x, cluster.w))).toBe(true)
  })
})
