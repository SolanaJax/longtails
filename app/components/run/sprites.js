import { FIXED } from '@/app/components/pet/hero/ramp'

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
