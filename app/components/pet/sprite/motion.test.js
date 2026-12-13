import { describe, expect, it } from 'vitest'
import { RUNNERS } from '@/app/components/pet/sprite/steps'
import { COINS, paintOf, pixelsOf, stateOf } from '@/app/components/pet/sprite/colour'
import { BOARDS, travelOf } from '@/app/components/pet/sprite/motion'

const fits = (frame, coin, tones) => {
  let valid = true

  pixelsOf(frame, tones, coin.wear, (x, y, hex) => {
    const inside = x >= 0 && x < 44 && y >= 0 && y < 44
    valid &&= inside && /^#[0-9a-f]{6}$/i.test(hex)
  })

  return valid
}

describe.each(BOARDS.filter(({ art }) => art.walk))('$name', ({ name, art, stops }) => {
  it('has a distinct drawing for every pose and phase', () => {
    const drawings = Object.values(art).flat().map(({ x, y, rows }) => [x, y, ...rows].join('/'))

    expect(art.walk).toHaveLength(8)
    const runs = RUNNERS.includes(name.toLowerCase())
    if (runs) expect(art.run).toHaveLength(8)
    expect(art.door).toHaveLength(8)
    expect(art.kid).toHaveLength(2)
    expect(art.skip).toHaveLength(8)
    expect(new Set(drawings).size).toBe(runs ? 68 : 60)
  })

  it('keeps all pixels and wear on the grid in each palette', () => {
    for (const coin of COINS) {
      const tones = paintOf(stateOf(name.toLowerCase(), coin))

      for (const frame of Object.values(art).flat()) {
        expect(fits(frame, coin, tones)).toBe(true)
      }
    }
  })

  it('returns to its starting point after two whole trips at farm scale', () => {
    for (const [width, unit] of [[144, 2], [306, 3], [461, 3]]) {
      const at = (tick) => travelOf(stops, tick, width, unit)
      const ticks = Math.floor((width / unit - 44) / stops.at(-1)) * 8 + 1

      expect(at(ticks * 2)).toEqual(at(0))
      for (let i = 0; i < ticks; i++) {
        const east = at(i)
        const west = at(i + ticks)

        expect(west.west).toBe(true)
        expect(east.x - at(0).x).toBe(at(ticks).x - west.x)
        expect(east.x).toBeGreaterThanOrEqual(22 * unit)
        expect(east.x).toBeLessThanOrEqual(width - 22 * unit)
      }
    }
  })
})

// A specific toe or sole pixel stays over one blade of grass until lift-off.
const CONTACTS = [
  ['Dog', 0, 4, 17, 'c'],
  ['Cat', 0, 4, 33, 'c'],
  ['Bunny', 0, 3, 15, 'u'],
  ['Frog', 0, 3, 14, 'd'],
  ['Penguin', 0, 4, 27, 'J'],
  ['Robot', 0, 4, 29, 'z']
]

it.each(CONTACTS)('%s keeps its planted foot still', (name, from, to, start, toe) => {
  const { art, stops } = BOARDS.find((board) => board.name === name)

  for (let i = from; i <= to; i++) {
    const { rows, x, y } = art.walk[i]
    const distance = travelOf(stops, i, 306, 3).distance

    expect(rows[39 - y][start - distance - x]).toBe(toe)
  }
})
