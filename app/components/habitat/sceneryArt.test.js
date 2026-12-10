import { describe, expect, it } from 'vitest'
import * as art from '@/app/components/habitat/sceneryArt'

const isRows = (value) => Array.isArray(value) && value.every((row) => typeof row === 'string')

// Every sprite in the file, by name: plain rows, lists of frames, and { rows, at } pieces.
const spritesOf = () => Object.entries(art).flatMap(([name, value]) => {
  if (isRows(value)) return [[name, value]]
  if (Array.isArray(value) && value.every(isRows)) {
    return value.map((rows, index) => [`${ name }[${ index }]`, rows])
  }
  if (Array.isArray(value)) {
    return value.filter((piece) => isRows(piece?.rows)).map((piece, index) => {
      return [`${ name }[${ index }]`, piece.rows]
    })
  }
  if (isRows(value?.rows)) return [[name, value.rows]]
  if (value && typeof value === 'object' && Object.values(value).every(isRows)) {
    return Object.entries(value).map(([key, rows]) => [`${ name }.${ key }`, rows])
  }

  return []
})

const LEGENDS = {
  FAR_HILLS: art.HILLS_LEGEND,
  NEAR_HILLS: art.HILLS_LEGEND,
  TREE_LINE: art.TREE_LEGEND,
  GROVE: art.GROVE_LEGEND,
  FENCE: art.FENCE_LEGEND,
  BARN_ROWS: art.LANDMARK_LEGEND,
  WINDMILL_ROWS: art.LANDMARK_LEGEND,
  FAR_HAY: art.LANDMARK_LEGEND,
  SCARECROW: art.LANDMARK_LEGEND,
  SMOKE: art.SMOKE_LEGEND,
  FAR_CLOUD: art.FAR_CLOUD_LEGEND,
  GRASS_PATCHES: art.PATCH_LEGEND,
  MOWN: art.MOWN_LEGEND,
  POND: art.POND_LEGEND,
  REEDS: art.POND_THINGS_LEGEND,
  FISH: art.FISH_LEGEND,
  SPLASH: art.FISH_LEGEND,
  BEE: art.CRITTER_LEGEND,
  SNAIL: art.CRITTER_LEGEND,
  FIREFLY: art.FIREFLY_LEGEND,
  STAR: art.STAR_LEGEND,
  SHOOTING_STAR: art.STAR_LEGEND
}

const SET_LEGENDS = [
  [art.CLUSTERS, art.CLUSTER_LEGEND],
  [art.SMALL_ROWS, art.SMALL_LEGEND]
]

describe('the scenery art', () => {
  it('has a colour for every character of the field\'s clusters and small things', () => {
    SET_LEGENDS.forEach(([sprites, legend]) => {
      Object.entries(sprites).forEach(([name, rows]) => {
        const used = new Set(rows.join('').replaceAll('.', ''))

        expect([...used].filter((char) => !legend[char]), name).toEqual([])
      })
    })
  })

  it('draws every sprite as a rectangle', () => {
    const sprites = spritesOf()

    expect(sprites.length).toBeGreaterThan(15)
    sprites.forEach(([name, rows]) => {
      expect(new Set(rows.map((row) => row.length)).size, name).toBe(1)
    })
  })

  it('has a colour for every character it uses', () => {
    Object.entries(LEGENDS).forEach(([name, legend]) => {
      const used = new Set(art[name].join('').replaceAll('.', ''))

      expect([...used].filter((char) => !legend[char]), name).toEqual([])
    })
  })

  it('keeps the sails the windmill\'s size, with the hub in both frames', () => {
    art.SAILS.forEach((rows) => {
      expect(rows.length).toBe(art.WINDMILL_ROWS.length)
      expect(rows[0].length).toBe(art.WINDMILL_ROWS[0].length)
      expect(rows.join('')).toContain('k')
    })
  })
})
