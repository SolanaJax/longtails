import { describe, expect, it } from 'vitest'
import {
  SHARE_STAMP_KEYS,
  SHARE_STAMPS,
  STAMP_ICONS,
  STAMP_KEYS,
  stampRowsOf
} from '@/app/components/pet/stampIcons'
import { pixelsOf } from '@/app/components/pet/sprites'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'

const SIZE = 12

const GREYS = ['J', 'j', 'I', 'i', 'M']

const drawnOf = (rows) => rows.join('').replaceAll('.', '').length

const isGreyOrEmpty = (char) => char === '.' || GREYS.includes(char)

const isGreyRow = (row) => [...row].every(isGreyOrEmpty)

const holesOf = (rows) => rows.map((row) => row.replace(/[^.]/g, '#'))

describe('the month ladder stamps', () => {
  it('draw every month of both ladders, in the ladder order, and nothing else', () => {
    expect(STAMP_KEYS).toEqual([...LADDER, ...LADDER_TWO].map((month) => month.key))
  })

  it('are 12 by 12 pixels in tones with a fixed colour, and fill a good part of the square', () => {
    STAMP_KEYS.forEach((key) => {
      const rows = STAMP_ICONS[key]

      expect(rows, key).toHaveLength(SIZE)
      expect(rows.every((row) => row.length === SIZE), key).toBe(true)
      expect(pixelsOf(rows), key).toHaveLength(drawnOf(rows))
      expect(drawnOf(rows), key).toBeGreaterThan(SIZE * SIZE * 0.35)
    })
  })

  it('show a month not cleared yet as the same shape in greys', () => {
    STAMP_KEYS.forEach((key) => {
      const grey = stampRowsOf(key, false)

      expect(grey.every(isGreyRow), key).toBe(true)
      expect(holesOf(grey), key).toEqual(holesOf(STAMP_ICONS[key]))
      expect(pixelsOf(grey), key).toHaveLength(drawnOf(grey))
    })
  })

  it('give the colour stamp once cleared, and nothing for an unknown month', () => {
    expect(stampRowsOf('climb')).toBe(STAMP_ICONS.climb)
    expect(stampRowsOf('climb', true)).toBe(STAMP_ICONS.climb)
    expect(stampRowsOf('nope')).toBeNull()
  })
})

describe('the postcard and daily stamps', () => {
  it('are apart from the month ladders, 12 by 12, with a grey not yet', () => {
    expect(SHARE_STAMP_KEYS).toEqual(['postcard', 'daily'])

    SHARE_STAMP_KEYS.forEach((key) => {
      const rows = SHARE_STAMPS[key]
      const grey = stampRowsOf(key, false)

      expect(STAMP_KEYS, key).not.toContain(key)
      expect(rows, key).toHaveLength(SIZE)
      expect(rows.every((row) => row.length === SIZE), key).toBe(true)
      expect(pixelsOf(rows), key).toHaveLength(drawnOf(rows))
      expect(stampRowsOf(key), key).toBe(rows)
      expect(grey.every(isGreyRow), key).toBe(true)
      expect(holesOf(grey), key).toEqual(holesOf(rows))
    })
  })
})
