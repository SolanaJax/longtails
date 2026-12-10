import { EARS, MARKINGS, TAILS } from '@/app/components/pet/hero/coinParts'
import {
  CHEEKS as DOG_CHEEKS,
  EGG,
  ELDER_BROWS,
  EYES as DOG_EYES,
  MOUTH_ROWS,
  SHIVERS as DOG_SHIVERS,
  WET as DOG_WET
} from '@/app/components/pet/hero/dog'
import { mirrorDots, rowsOf } from '@/app/components/pet/hero/sprite'
import { COOKIES, HEAD_THINGS, TREAT } from '@/app/components/pet/hero/things'
import { PLAIN_WEAR } from '@/app/components/pet/hero/wear'
import { pick, traitRandom } from '@/app/components/pet/lib/random'

// The plain pet: a token with no animal. Drawn by hand on the dog's 32 by 30 grid with the same
// legend and light: a head with no muzzle and a body that is the coin itself, with the token's
// logo in it. The ears, the tail and a marking on the head come in several hand-drawn kinds
// (coinParts.js), picked by the token's seed, so no two tokens need look alike.

const WIDTH = 32
const BABY_WIDTH = 24

const up = (dots, rows = 1) => dots.map(([x, y, chars]) => [x, y - rows, chars])

const down = (dots, rows = 1) => up(dots, -rows)

const column = (x, from, to, char = 's') => {
  return Array.from({ length: to - from + 1 }, (_, at) => [x, from + at, char])
}

const bothSides = (dots, width = WIDTH) => [...dots, ...mirrorDots(dots, width)]

// The head with no ears, rows 0 to 15. It bobs while the body stays put. The ears go on the top
// corners and the faces paint the eyes, mouth and cheeks on.
const SKULL = [
  '................',
  '................',
  '................',
  '........oooooooo',
  '.......obbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '......obbbbbbbbb',
  '.......osbbbbbbb',
  '........oossssss'
]

const SKULL_LIGHT = [[10, 4, 'lll'], [8, 5, 'll'], [7, 6, 'l'], ...column(24, 6, 13)]

export const NECK = 16

// The logo picture is this many pixels square and sits at `logo` on a body, inside the coin.
const LOGO_SIZE = 10
const LOGO_AT = [11, 17]

// Bodies, rows 16 to 29. The coin is a 12 by 12 ring at columns 10 to 21 with a cream middle
// that the logo covers, held by an arm on each side. `tail` moves the tail.
const SITTING_DOTS = [...column(23, 18, 24), [8, 19, 'l'], [8, 20, 'l']]

const SITTING = {
  half: [
    '.........ooooooo',
    '........obbbooww',
    '.......obbboowww',
    '.......obbbowwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbbowwww',
    '......obbbboowww',
    '......obsssbooww',
    '.......ooooooooo',
    '................',
    '................'
  ],
  dots: SITTING_DOTS,
  tail: [0, 0],
  logo: LOGO_AT
}

const THIN = {
  half: [
    '.........ooooooo',
    '.........obbooww',
    '........obboowww',
    '........obbowwww',
    '........obowwwww',
    '........obowwwww',
    '........obowwwww',
    '........obowwwww',
    '........obbowwww',
    '.......obbboowww',
    '.......obssbooww',
    '........oooooooo',
    '................',
    '................'
  ],
  dots: [[22, 18, 's'], [22, 19, 's'], [22, 24, 's'], [9, 19, 'l']],
  tail: [-1, 0],
  logo: LOGO_AT
}

const ROUND = {
  half: [
    '........oooooooo',
    '.......obbbbooww',
    '......obbbboowww',
    '......obbbbowwww',
    '.....obbbbowwwww',
    '.....obbbbowwwww',
    '.....obbbbowwwww',
    '.....obbbbowwwww',
    '......obbbbowwww',
    '.....obbbbboowww',
    '.....obssssbooww',
    '......oooooooooo',
    '................',
    '................'
  ],
  dots: [
    [24, 18, 's'],
    [24, 19, 's'],
    ...column(25, 20, 23),
    [24, 24, 's'],
    [7, 19, 'l'],
    [6, 20, 'l'],
    [6, 21, 'l']
  ],
  tail: [0, 0],
  logo: LOGO_AT
}

const GHOST = {
  half: [
    '.........ooooooo',
    '........obbbooww',
    '.......obbboowww',
    '.......obbbowwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbowwwww',
    '.......obbbowwww',
    '........obboowww',
    '.........oboooww',
    '..........o.oooo',
    '................',
    '................'
  ],
  dots: SITTING_DOTS,
  tail: [0, 0],
  logo: LOGO_AT
}

// A kid: the same face between smaller ears, the bare coin on two small feet, a short tail.
const KID = {
  half: [
    '............oooo',
    '............ooww',
    '...........oowww',
    '...........owwww',
    '..........owwwww',
    '..........owwwww',
    '..........owwwww',
    '..........owwwww',
    '...........owwww',
    '........ooooowww',
    '........obbbooww',
    '........oooooooo',
    '................',
    '................'
  ],
  dots: [[9, 26, 'l']],
  tail: [0, 0],
  logo: LOGO_AT
}

export const KID_DROP = 0

// Faces: the dog's eyes and cheeks one row higher. Its mouths go two rows higher with the
// muzzle left out, so only the ink and the tongue are drawn on the body colour.
const EYE_TOP = 5

const eyeOf = ([x, y, chars]) => {
  const row = y === EYE_TOP
    ? chars.replaceAll('b', ' ')
    : chars

  return [x, y, row]
}

const faceUp = (table, change = (dot) => dot) => Object.fromEntries(
  Object.entries(table).map(([name, dots]) => [name, up(dots).map(change)])
)

export const EYES = faceUp(DOG_EYES, eyeOf)

const MOUTH_LEFT = 12
const MOUTH_TOP = 11

const bare = (row) => row.replace(/[wbc]/g, ' ')

const mouthOf = (rows) => rows.map((row, at) => [MOUTH_LEFT, MOUTH_TOP + at, bare(row)])

export const MOUTHS = {
  ...Object.fromEntries(Object.entries(MOUTH_ROWS).map(([name, rows]) => [name, mouthOf(rows)])),
  thermometer: [...mouthOf(MOUTH_ROWS.thermometer), [18, 12, 'hhhR']]
}

export const CHEEKS = faceUp(DOG_CHEEKS)

const SWEAT = [[26, 7, 'T'], [26, 8, 'Tu'], [26, 9, 'TT']]

export const WET = {
  ...faceUp(DOG_WET),
  sweat: SWEAT,
  drool: [[13, 13, 'u'], [13, 14, 'T']],
  crumbs: [[14, 14, 'A'], [18, 14, 'a']]
}

// The right side has the tail, so the right shivers go beside the head.
export const SHIVERS = {
  a: [...DOG_SHIVERS.a.slice(0, 4), [27, 9, 'o'], [27, 10, 'o']],
  b: [...DOG_SHIVERS.b.slice(0, 4), [28, 9, 'o'], [28, 10, 'o']]
}

// Asleep it stays sitting up so the coin shows, the head nodded down a row and the eyes shut.
const NOD = 1

const BACK_BODY = [
  '.........ooooooo',
  '........obbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '.......obbbbbbbb',
  '......obbbbbbbbb',
  '......obssssssss',
  '.......ooooooooo',
  '................',
  '................'
]

const BACK_DOTS = [
  ...SITTING_DOTS,
  [24, 25, 's'],
  ...column(11, 19, 23),
  [12, 24, 's'],
  ...column(20, 19, 23),
  [19, 24, 's']
]

export const HUFF = [[27, 8, ' h'], [27, 9, 'hh']]

// The baby: a small head with no ears yet on a little body with a plain cream belly.
const BABY_SKULL = [
  '........oooo',
  '.......olbbb',
  '......olbbbb',
  '......obbbbb',
  '......obbbbb',
  '......obhkbb',
  '......obkkbb',
  '......obbbbb',
  '......obppbb',
  '......obbbbb',
  '......obbbbb',
  '.......ossss',
  '........oooo',
  '.......obbbw',
  '......obbwww',
  '......obswww',
  '.......ooooo'
]

const BABY_DOTS = [[14, 5, 'hk'], [11, 8, 'kk'], [11, 9, 'tt'], ...column(16, 3, 9)]

export const BABY_FACES = {
  content: [],
  upset: [
    [8, 4, 'bw'],
    [14, 4, 'wb'],
    [9, 7, 'T'],
    [14, 7, 'T'],
    [11, 8, 'kk'],
    [10, 9, 'kbbk']
  ],
  asleep: [[8, 5, 'bb'], [14, 5, 'bb'], [8, 6, 'kk'], [14, 6, 'kk']]
}

// An old plain pet: grey where its ears are inside, and a little grey tuft under its mouth.
const CHIN_TUFT = [[14, 14, 'MMMM'], [15, 15, 'MM']]

const greyEars = (dots) => dots.map(([x, y, chars]) => {
  const inside = chars.replace(/[^ed]/g, ' ')

  return [x, y, inside.replace(/[ed]/g, 'M')]
})

const backEars = (dots) => dots.map(([x, y, chars]) => [x, y, chars.replace(/[ed]/g, 'b')])

// Crumbs that fly off the cookie while it chews, in the air beside its head.
const CHEW_CRUMBS = [[4, 13, 'A'], [5, 15, 'a'], [27, 13, 'A']]

// --- One plain pet from its parts ---------------------------------------------------------------

const markingDots = (marking, part) => {
  const dots = marking[part]

  return marking.mirrored
    ? bothSides(dots)
    : dots
}

const headOf = (skull, ears, light, marks) => ({
  half: skull,
  dots: [...SKULL_LIGHT, ...bothSides(ears), ...light, ...marks]
})

const asleepOf = (head, tail) => ({
  rows: [
    '.'.repeat(WIDTH),
    ...rowsOf(head),
    ...rowsOf({ half: SITTING.half }).slice(NOD, NOD + 13)
  ],
  dots: [
    ...SITTING_DOTS,
    ...down(EYES.shut, NOD),
    ...down(CHEEKS.blush, NOD),
    [15, 12, 'kk'],
    [12, 16, 'oooooooo'],
    ...tail.down
  ],
  logo: LOGO_AT
})

// Sulking: its back to you, the backs of the ears, the arms tucked in front and the tail down.
const backOf = (ear, marking, tail) => ({
  half: [...SKULL, ...BACK_BODY],
  dots: [
    ...SKULL_LIGHT,
    ...bothSides(backEars(ear.grown)),
    ...ear.light,
    ...markingDots(marking, 'back'),
    ...BACK_DOTS,
    ...tail.down
  ]
})

const babyOf = (ear, marking) => ({
  half: BABY_SKULL,
  dots: [
    ...bothSides(ear.baby, BABY_WIDTH),
    ...ear.babyLight,
    ...BABY_DOTS,
    ...marking.baby
  ],
  at: [4, 11]
})

const plainOf = ({ ears, tail, marking }) => {
  const ear = EARS[ears]
  const tails = TAILS[tail]
  const mark = MARKINGS[marking]
  const head = headOf(SKULL, ear.grown, ear.light, markingDots(mark, 'grown'))
  const kidHead = headOf(SKULL, ear.kid, ear.kidLight, markingDots(mark, 'grown'))

  return {
    parts: { ears, tail, marking },
    head,
    neck: NECK,
    bodies: {
      sitting: SITTING,
      thin: THIN,
      round: ROUND,
      ghost: GHOST,
      kid: { ...KID, head: kidHead, tails: tails.kid }
    },
    tails,
    eyes: EYES,
    mouths: MOUTHS,
    cheeks: CHEEKS,
    wet: { ...WET, sweat: ear.sweat ?? SWEAT },
    shivers: SHIVERS,
    huff: HUFF,
    asleep: asleepOf(head, tails),
    back: backOf(ear, mark, tails),
    egg: EGG,
    baby: babyOf(ear, mark),
    babyFaces: BABY_FACES,
    kidDrop: KID_DROP,
    elder: [...bothSides(greyEars(ear.grown)), ...CHIN_TUFT],
    elderBrows: up(ELDER_BROWS),
    food: { ...COOKIES, treat: TREAT },
    chewCrumbs: CHEW_CRUMBS,
    necks: { asleep: NECK + NOD, baby: 23 },
    headDrops: { asleep: NOD, baby: 8 },
    headThings: { ...HEAD_THINGS, glasses: { ...HEAD_THINGS.glasses, at: [7, 7] } },
    zzz: { big: [17, -2], small: [11, -1] },
    mouth: { grown: [16, 13], baby: [16, 23] },
    hearts: ear.hearts ?? [[0, 8], [27, 7]],
    wear: PLAIN_WEAR,
    logo: { size: LOGO_SIZE }
  }
}

export const EAR_KINDS = Object.keys(EARS)
export const TAIL_KINDS = Object.keys(TAILS)
export const MARKING_KINDS = Object.keys(MARKINGS)

const made = new Map()

/**
 * The plain pet with these parts. The same parts always give the same object.
 * @param {{ ears?: string, tail?: string, marking?: string }} [parts]
 */
export const plainCreatureOf = ({ ears = 'round', tail = 'tuft', marking = 'none' } = {}) => {
  const key = `${ ears }:${ tail }:${ marking }`
  if (!made.has(key)) made.set(key, plainOf({ ears, tail, marking }))

  return made.get(key)
}

/**
 * A token's parts, from its seed: always the same for the same token.
 * @param {number|string} seed
 */
export const plainPartsOf = (seed) => ({
  ears: pick(traitRandom(seed, 'plainEars'), EAR_KINDS),
  tail: pick(traitRandom(seed, 'plainTail'), TAIL_KINDS),
  marking: pick(traitRandom(seed, 'plainMarking'), MARKING_KINDS)
})

// The first plain pet: round ears, the tufted tail and no marking.
export const PLAIN = plainCreatureOf()
