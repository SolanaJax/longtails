import { PIXEL_COLOURS } from '@/app/components/pet/pixel/tone'

// The pixel grid pets are drawn on, for anything that wants to match it: the sky, the ground,
// speech bubble tails, icons. A pet's picture is SCENE by SCENE grid pixels, it stands with its
// feet just above GROUND (its shadow is on GROUND), and things on the floor stand on FLOOR_ROW,
// one row above the bottom so they never touch the frame.
// MIDDLE is the line down the middle of the pet.
//
// These are the numbers of the hand-drawn pets (the hero dog so far). The pets not redrawn yet
// still use the older, smaller grid in CLASSIC, through the same functions.

export const SCENE = 32
export const GROUND = 30
export const FLOOR_ROW = 30
export const MIDDLE = 16

export const CLASSIC = { SCENE: 28, GROUND: 25, FLOOR_ROW: 27, MIDDLE: 14 }

/**
 * How many CSS pixels one grid pixel is when a pet is drawn `size` pixels wide: the biggest
 * whole number that fits `scene` grid pixels, never less than 1. On the 32 grid, 64 gives 2,
 * 96 gives 3, 128 gives 4 and 160 gives 5.
 * @param {number} size
 * @param {number} [scene] CLASSIC.SCENE for the pets not redrawn yet
 */
export const gridPixelOf = (size, scene = SCENE) => Math.max(1, Math.floor(size / scene))

/**
 * The viewBox for a square picture `size` pixels wide with the scene in its middle, moved by a
 * whole number of screen pixels so every grid pixel lands on screen pixels.
 * @param {number} size
 * @param {number} [scene] CLASSIC.SCENE for the pets not redrawn yet
 */
export const frameOf = (size, scene = SCENE) => {
  const scale = gridPixelOf(size, scene)
  const view = size / scale
  const start = Math.round((scene / 2 - view / 2) * scale) / scale

  return `${ start } ${ start } ${ view } ${ view }`
}

// How far down a `size` picture the ground line is, in screen pixels.
const groundLineOf = (size) => {
  const start = Number(frameOf(size).split(' ')[0])

  return Math.round((GROUND - start) * gridPixelOf(size))
}

/**
 * The viewBox for a pet on the CLASSIC grid: centred across like frameOf, but moved down so it
 * stands on the same ground line as the hand-drawn pets, as far as that fits without cutting
 * off its top or bottom. Every move is whole screen pixels, so it stays sharp.
 * @param {number} size
 */
export const classicFrameOf = (size) => {
  const scale = gridPixelOf(size, CLASSIC.SCENE)
  const [left, , view] = frameOf(size, CLASSIC.SCENE).split(' ').map(Number)
  const highest = CLASSIC.GROUND * scale
  const lowest = size - (CLASSIC.SCENE - CLASSIC.GROUND) * scale
  const line = Math.min(Math.max(groundLineOf(size), highest), lowest)
  const top = CLASSIC.GROUND - line / scale

  return `${ left } ${ top } ${ view } ${ view }`
}

export { PIXEL_COLOURS }
