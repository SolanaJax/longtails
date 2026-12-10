import { describe, expect, it } from 'vitest'
import {
  HABITAT_THING_KEYS,
  HABITAT_THINGS,
  THING_TONES,
  thingPixelsOf
} from '@/app/components/pet/habitatThings'

// Width and height in grid pixels, in price order, then the won sundial and mailbox.
const SIZES = {
  ball: [8, 8],
  flowers: [20, 14],
  puddle: [20, 10],
  mushrooms: [16, 16],
  tree: [24, 32],
  swing: [22, 24],
  campfire: [14, 14],
  tent: [26, 20],
  slide: [28, 24],
  rainbow: [60, 24],
  treehouse: [40, 54],
  fountain: [44, 34],
  balloon: [34, 56],
  sundial: [24, 16],
  mailbox: [24, 21]
}

const FRAME_COUNTS = { campfire: 3, fountain: 3, balloon: 2 }

const BIG_THINGS = ['treehouse', 'fountain', 'balloon']

// The habitat's grass in the light and the dark theme (--grass in app/globals.css).
const GRASSES = ['#a9d774', '#3f6a3a']

// A ground thing must stand out from both grasses on most of its pixels.
const MIN_CONTRAST = 1.5
const MIN_SHARE = 0.45

const channelOf = (value) => {
  const unit = value / 255

  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
}

const lightOf = (hex) => {
  const [r, g, b] = [1, 3, 5].map((start) => channelOf(parseInt(hex.slice(start, start + 2), 16)))

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrastOf = (a, b) => {
  const [high, low] = [lightOf(a), lightOf(b)].sort((x, y) => y - x)

  return (high + 0.05) / (low + 0.05)
}

const drawnOf = (rows) => rows.join('').replaceAll('.', '').length

const isGround = (key) => HABITAT_THINGS[key].place === 'ground'

describe('the habitat things', () => {
  it('are the thirteen shop keys, in price order, then the sundial and the mailbox', () => {
    expect(HABITAT_THING_KEYS).toEqual(Object.keys(SIZES))
  })

  it('have their size, every frame the same size and every row as wide', () => {
    HABITAT_THING_KEYS.forEach((key) => {
      const { width, height, rows, frames } = HABITAT_THINGS[key]

      expect([width, height], key).toEqual(SIZES[key])
      expect(rows, key).toBe(frames[0])

      frames.forEach((frame) => {
        expect(frame, key).toHaveLength(height)
        expect(frame.every((row) => row.length === width), key).toBe(true)
      })
    })
  })

  it('only use tones with a colour, one pixel per drawn cell', () => {
    HABITAT_THING_KEYS.forEach((key) => HABITAT_THINGS[key].frames.forEach((frame) => {
      expect(thingPixelsOf(frame), key).toHaveLength(drawnOf(frame))
    }))

    expect(Object.values(THING_TONES).every((hex) => /^#[0-9a-f]{6}$/.test(hex))).toBe(true)
  })

  it('move only the campfire, the fountain and the balloon, every frame different', () => {
    HABITAT_THING_KEYS.forEach((key) => {
      const { frames, tempo } = HABITAT_THINGS[key]
      const count = FRAME_COUNTS[key] ?? 1
      const unique = new Set(frames.map((frame) => frame.join('\n')))

      expect(frames, key).toHaveLength(count)
      expect(unique.size, key).toBe(count)
      expect(tempo === null, key).toBe(count === 1)
    })
  })

  it('put the rainbow in the sky and everything else on the ground', () => {
    const sky = HABITAT_THING_KEYS.filter((key) => !isGround(key))

    expect(sky).toEqual(['rainbow'])
    expect(HABITAT_THINGS.rainbow.spot).toBe('sky')
    expect(HABITAT_THING_KEYS.filter(isGround).every((key) => {
      return ['back', 'front'].includes(HABITAT_THINGS[key].spot)
    })).toBe(true)
  })

  it('draw the big things wider and taller than the tree', () => {
    const tree = HABITAT_THINGS.tree

    BIG_THINGS.forEach((key) => {
      const { width, height } = HABITAT_THINGS[key]

      expect(width > tree.width && height > tree.height, key).toBe(true)
    })
  })

  it('never look alike: no two the same size', () => {
    const sizes = HABITAT_THING_KEYS.map((key) => SIZES[key].join('x'))

    expect(new Set(sizes).size).toBe(sizes.length)
  })

  it('stand out from the grass in the light and the dark theme', () => {
    HABITAT_THING_KEYS.filter(isGround).forEach((key) => {
      const pixels = thingPixelsOf(HABITAT_THINGS[key].rows)

      GRASSES.forEach((grass) => {
        const clear = pixels.filter(([, , fill]) => contrastOf(fill, grass) >= MIN_CONTRAST)

        expect(clear.length / pixels.length, `${ key } on ${ grass }`).toBeGreaterThan(MIN_SHARE)
      })
    })
  })

  it('give the rainbow six bands of their own colour', () => {
    const tones = new Set(HABITAT_THINGS.rainbow.rows.join('').replaceAll('.', ''))

    expect(tones.size).toBe(6)
  })
})
