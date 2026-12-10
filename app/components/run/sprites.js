import { FIXED } from '@/app/components/pet/hero/ramp'
import { CLOUD_SHAPES } from '@/app/components/world/sprites'

// The walk's own pixel sprites, as rows of characters like app/components/world/sprites.js. The
// crumb, the treat and the thorn are the pets' own (app/components/pet/sprites.js).

// A spring set into the ground, its top plate flush with the grass: r the plate, x its edge,
// i the coil, j the base.
export const SPRING_ROWS = [
  'xrrrrrrrrrrrrrrx',
  'xRRRRRRRRRRRRRRx',
  '.xxxxxxxxxxxxxx.',
  '..i..i..i..i..i.',
  '.i..i..i..i..i..',
  '..i..i..i..i..i.',
  'jjjjjjjjjjjjjjjj'
]

export const SPRING_LEGEND = {
  r: FIXED.redLight,
  R: FIXED.red,
  x: FIXED.redLine,
  i: FIXED.ironLight,
  j: FIXED.ironLine
}

// A jump left, over the pet's head: a small gold star in the ladder stamps' gold and ink. A jump
// used is the same star in the greys of a stamp not cleared yet.
export const JUMP_PIP_ROWS = [
  '...k..',
  '..kgk.',
  'kkgGkk',
  'kgGGyk',
  '.kGyk.',
  'kyk.kk'
]

export const JUMP_PIP_LEGEND = {
  k: FIXED.ink,
  g: FIXED.goldLight,
  G: FIXED.gold,
  y: FIXED.goldShade
}

export const JUMP_PIP_USED_LEGEND = {
  k: FIXED.ironLine,
  g: FIXED.frost,
  G: FIXED.ironLight,
  y: FIXED.iron
}

// The parachute a pet floats down a long drop under: c the canopy, d its darker panels, s the
// strings.
export const PARACHUTE_ROWS = [
  '....cccccccc....',
  '..ccddccccddcc..',
  '.cddccccccccddc.',
  'cdcccdddddddcccd',
  's..s...ss...s..s',
  '.s..s..ss..s..s.',
  '..s..s.ss.s..s..',
  '...s..sss.s.s...',
  '....s.s..s.s....',
  '.....ss..ss.....',
  '......s..s......',
  '......s..s......',
  '......s..s......',
  '......s..s......'
]

export const PARACHUTE_LEGEND = {
  c: 'var(--accent)',
  d: 'color-mix(in srgb, var(--accent) 70%, var(--edge))',
  s: 'var(--edge)'
}

// A post for the hour marks and the move signs.
export const POST_ROWS = [
  '.p.',
  '.p.',
  '.p.',
  '.p.',
  '.p.',
  '.p.',
  'ppp'
]

// The flag at "now", the end of the walk.
export const FLAG_ROWS = [
  'pfffff',
  'pffff.',
  'pfffff',
  'p.....',
  'p.....',
  'p.....',
  'p.....',
  'p.....',
  'p.....',
  'p.....',
  'p.....',
  'pp....'
]

// Specks and small stones in the dirt, one tile repeated: s a speck, o a stone, l its light top.
export const DIRT_ROWS = [
  '........................',
  '..s.................s...',
  '...........ll...........',
  '..........oooo..........',
  '.....s..................',
  '..................s.....',
  '........................',
  '.ll............s........',
  'oooo....................',
  '...........s.......ll...',
  '..................oooo..',
  '....s...................',
  '........................',
  '..............s.........'
]

// The far hills behind the walk: one wide tile of soft rounded hills, h the hill and e its top.
const HILLS_WIDTH = 160
const HILLS_HEIGHT = 26

const hillTopOf = (x) => {
  const turn = (x / HILLS_WIDTH) * Math.PI * 2
  const height = 13 + 7 * Math.sin(turn) + 4 * Math.sin(turn * 3 + 1) + 2 * Math.sin(turn * 5 + 2)

  return Math.round(Math.max(2, Math.min(HILLS_HEIGHT - 1, height)))
}

const hillCellOf = (x, y) => {
  const top = HILLS_HEIGHT - hillTopOf(x)
  if (y < top) return '.'

  return y === top ? 'e' : 'h'
}

export const HILLS_ROWS = Array.from({ length: HILLS_HEIGHT }, (_, y) => {
  return Array.from({ length: HILLS_WIDTH }, (__, x) => hillCellOf(x, y)).join('')
})

// The clouds from the habitat's sky, spread over one wide tile: up to four of them.
const CLOUDS_WIDTH = 220
const CLOUDS_HEIGHT = 20

const CLOUD_SPOTS = [
  { x: 8, y: 2, shape: 0 },
  { x: 120, y: 11, shape: 1 },
  { x: 70, y: 6, shape: 1 },
  { x: 170, y: 1, shape: 0 }
]

/**
 * The cloud tile with `count` clouds in it.
 * @param {number} count
 * @returns {string[]}
 */
export const cloudRowsOf = (count) => {
  const grid = Array.from({ length: CLOUDS_HEIGHT }, () => Array(CLOUDS_WIDTH).fill('.'))

  CLOUD_SPOTS.slice(0, count).forEach(({ x, y, shape }) => {
    CLOUD_SHAPES[shape].forEach((row, dy) => {
      [...row].forEach((cell, dx) => {
        if (cell !== '.') grid[y + dy][x + dx] = cell
      })
    })
  })

  return grid.map((row) => row.join(''))
}
