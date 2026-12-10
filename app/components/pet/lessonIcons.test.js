import { describe, expect, it } from 'vitest'
import { LESSON_ICON_KEYS, LESSON_ICONS } from '@/app/components/pet/lessonIcons'
import { pixelsOf } from '@/app/components/pet/sprites'
import { LESSON_KEYS } from '@/app/lib/school/lessons'

const SIZE = 12

// Locked lessons are greyed out, so every pair of icons must differ by at least this many cells
// in light and dark alone, not only in colour.
const MIN_SHAPE_CHANGE = 40

const DARK = 0.3

const drawnOf = (rows) => rows.join('').replaceAll('.', '').length

const lightOf = (hex) => {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Each cell as empty, dark or light: what is left of an icon once its colour fades.
const shapeOf = (rows) => {
  const cells = Array(SIZE * SIZE).fill('.')

  pixelsOf(rows).forEach(([x, y, fill]) => {
    cells[y * SIZE + x] = lightOf(fill) < DARK ? 'd' : 'l'
  })

  return cells
}

const shapeChangeOf = (a, b) => a.filter((cell, index) => cell !== b[index]).length

const pairsOf = (list) => list.flatMap((a, index) => list.slice(index + 1).map((b) => [a, b]))

describe('the lesson icons', () => {
  it('draw every school lesson, in the path order, and nothing else', () => {
    expect(LESSON_ICON_KEYS).toEqual(LESSON_KEYS)
  })

  it('are 12 by 12 pixels, every row as wide', () => {
    LESSON_ICON_KEYS.forEach((key) => {
      const rows = LESSON_ICONS[key]

      expect(rows, key).toHaveLength(SIZE)
      expect(rows.every((row) => row.length === SIZE), key).toBe(true)
    })
  })

  it('only use tones with a fixed colour, and fill a good part of the square', () => {
    LESSON_ICON_KEYS.forEach((key) => {
      const rows = LESSON_ICONS[key]

      expect(pixelsOf(rows), key).toHaveLength(drawnOf(rows))
      expect(drawnOf(rows), key).toBeGreaterThan(SIZE * SIZE * 0.35)
    })
  })

  it('never look alike in light and dark, so a greyed out lesson still reads', () => {
    const pairs = pairsOf(LESSON_ICON_KEYS)

    pairs.forEach(([a, b]) => {
      const change = shapeChangeOf(shapeOf(LESSON_ICONS[a]), shapeOf(LESSON_ICONS[b]))

      expect(change, `${ a } and ${ b }`).toBeGreaterThanOrEqual(MIN_SHAPE_CHANGE)
    })
  })
})
