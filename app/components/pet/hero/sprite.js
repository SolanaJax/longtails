import { artOf } from '@/app/components/pet/pixel/grid'

// The hero art format. A sprite is hand-drawn as rows of characters, one per grid pixel. A
// symmetric sprite gives only its left `half`, mirrored to make the right. `dots` are small
// fixes painted on top: [x, y, 'chars'], where a space leaves the pixel as it is and '.' clears
// it. One legend maps every character of every hero drawing to a colour name.

export const LEGEND = {
  o: 'outline',
  b: 'body',
  l: 'light',
  s: 'shade',
  e: 'ear',
  d: 'earShade',
  w: 'cream',
  c: 'creamShade',
  k: 'ink',
  h: 'shine',
  p: 'blush',
  t: 'tongue',
  m: 'mouth',
  T: 'tear',
  u: 'tearLight',
  z: 'sleepy',
  R: 'red',
  r: 'redLight',
  x: 'redShade',
  X: 'redLine',
  G: 'gold',
  g: 'goldLight',
  y: 'goldShade',
  Y: 'goldLine',
  B: 'blue',
  n: 'blueLight',
  N: 'blueShade',
  L: 'blueLine',
  I: 'iron',
  i: 'ironLight',
  j: 'ironShade',
  J: 'ironLine',
  P: 'paper',
  q: 'paperShade',
  v: 'print',
  A: 'leather',
  a: 'leatherLight',
  D: 'leatherShade',
  E: 'leatherLine',
  W: 'bone',
  C: 'boneShade',
  K: 'boneLine',
  Q: 'queasy',
  F: 'queasyShade',
  M: 'frost',
  O: 'wood',
  U: 'woodShade',
  H: 'hat',
  f: 'hatLight',
  V: 'hatShade',
  Z: 'hatLine',
  S: 'shadow',

  // The wizard hat's purple. Every letter is taken, so it uses digits.
  1: 'wizardLight',
  2: 'wizard',
  3: 'wizardShade',
  4: 'wizardLine'
}

const mirrored = (row) => row + [...row].reverse().join('')

const painted = (grid, [x, y, chars]) => {
  [...chars].forEach((char, at) => {
    if (char === ' ' || !grid[y]) return

    grid[y][x + at] = char
  })

  return grid
}

/**
 * A drawing's rows of characters, with its half mirrored and its dots painted on.
 * @param {{ half?: string[], rows?: string[], dots?: Array }} drawing
 * @param {Array} [more] More dots on top
 * @returns {string[]}
 */
export const rowsOf = ({ half, rows, dots = [] }, more = []) => {
  const base = rows ?? half.map(mirrored)
  const grid = base.map((row) => [...row])

  return [...dots, ...more].reduce(painted, grid).map((row) => row.join(''))
}

/**
 * A drawing as grid cells [x, y, tone], placed with its top left corner at (left, top).
 * @param {string[]} rows
 * @param {number} [left]
 * @param {number} [top]
 */
export const cellsOf = (rows, left = 0, top = 0) => artOf(rows, LEGEND, left, top)

// Dots for the same drawing on the other side, for a sprite `width` wide.
export const mirrorDots = (dots, width) => dots.map(([x, y, chars]) => {
  return [width - x - chars.length, y, [...chars].reverse().join('')]
})
