import { BITES, CHEW_CRUMBS, HEAD_THINGS, TREAT } from '@/app/components/pet/hero/things'
import { DOG_WEAR } from '@/app/components/pet/hero/wear'

// The hero dog, drawn by hand on a 32 by 30 grid. Characters are in LEGEND (sprite.js): o
// outline, b body, l light, s shade, e ear, d ear shade, w cream, c cream shade, k ink, h shine,
// p blush, t tongue, m inside of the mouth. The light comes from the top left.

// The approved drawing (dog3), in two parts: the head (rows 0 to 16) bobs while the body (rows
// 17 to 29) stays put, and the body has a few other shapes. The tail moves, so it is drawn on
// its own.
export const HEAD = {
  half: [
    '................',
    '................',
    '................',
    '..........oooooo',
    '........oobbbbbb',
    '...ooooobbbbbbbb',
    '..oeeeobbbbbbbbb',
    '.oeeeeobbwwbbbbb',
    '.oeeeeobbbbbbbbb',
    '.oeeeeobbkkbbbbb',
    '.oeeeeobbkkbbbbb',
    '.oddeeobbkkbbwkk',
    '.odddeobbbbbwwwk',
    '..odddobppbbwkwk',
    '...oooobbbbbwwkt',
    '.......osbbbbwwt',
    '........oossssss'
  ],
  dots: [
    [9, 9, 'h'],
    [21, 9, 'h'],
    [10, 4, 'lll'],
    [8, 5, 'll'],
    [7, 6, 'l'],
    [24, 6, 's'],
    [24, 7, 's'],
    [24, 8, 's'],
    [24, 9, 's'],
    [24, 10, 's'],
    [24, 11, 's'],
    [24, 12, 's']
  ]
}

export const NECK = 17

// Bodies, rows 17 to 29. `tail` moves the tail to where this body's back leg is.
export const BODIES = {
  sitting: {
    half: [
      '..........oooooo',
      '.........osssccc',
      '........obbbwwww',
      '........obbbwwww',
      '.......obbbbwwww',
      '......obbbbowwwc',
      '......obbbbowwwc',
      '......obbbbowwwo',
      '.....obbbbbowwwo',
      '.....obssssowwwo',
      '......oooooooooo',
      '................',
      '................'
    ],
    dots: [
      [24, 22, 's'],
      [24, 23, 's'],
      [24, 24, 's'],
      [25, 25, 's'],
      [7, 22, 'l'],
      [7, 23, 'l'],
      [13, 26, 'c'],
      [18, 26, 'c']
    ],
    tail: [0, 0]
  },
  thin: {
    half: [
      '...........ooooo',
      '...........osscc',
      '..........obbwww',
      '..........obbwww',
      '...........obwww',
      '...........obwwc',
      '..........obbowc',
      '.........obbbowo',
      '.........obbbowo',
      '.........obssowo',
      '..........oooooo',
      '................',
      '................'
    ],
    dots: [
      [20, 19, 's'],
      [20, 20, 's'],
      [19, 21, 's'],
      [20, 23, 's'],
      [21, 24, 's'],
      [21, 25, 's'],
      [11, 19, 'l'],
      [11, 20, 'l'],
      [14, 26, 'c'],
      [17, 26, 'c']
    ],
    tail: [-4, 0]
  },
  round: {
    half: [
      '..........oooooo',
      '.........osssccc',
      '.......oobbbwwww',
      '......obbbbwwwww',
      '.....obbbbwwwwww',
      '.....obbbbwwwwww',
      '.....obbbbwwwwww',
      '.....obbbbbcwwww',
      '.....obbbbowwwoo',
      '.....obssssowwwo',
      '......oooooooooo',
      '................',
      '................'
    ],
    dots: [
      [25, 21, 's'],
      [25, 22, 's'],
      [25, 23, 's'],
      [25, 24, 's'],
      [25, 25, 's'],
      [6, 22, 'l'],
      [6, 23, 'l'],
      [13, 26, 'c'],
      [18, 26, 'c']
    ],
    tail: [1, 0]
  }
}

// Tails, as dots over the body. `up` is dog3's own tail, `wag` its second frame.
export const TAILS = {
  up: [
    [27, 16, 'oo'],
    [26, 17, 'owwo'],
    [26, 18, 'obbo'],
    [25, 19, 'obbso'],
    [24, 20, 'obbso'],
    [24, 21, 'bbbso'],
    [26, 22, 'oo']
  ],
  wag: [
    [28, 17, 'oo'],
    [27, 18, 'owwo'],
    [26, 19, 'obbso'],
    [25, 20, 'obbso'],
    [24, 20, 'o'],
    [24, 21, 'bbbso'],
    [26, 22, 'oo']
  ],
  down: [
    [26, 23, 'ooo'],
    [25, 24, 'sbbwo'],
    [25, 25, 'bssco'],
    [26, 26, 'ooo']
  ]
}

const EYE_ROW = 6
const LEFT_EYE = 8
const RIGHT_EYE = 20

// Both eyes, rows 6 to 12: the brow, the eye and the cheek above the blush. The right eye is
// its own drawing, not a mirror, so the shine stays on the side the light comes from.
const eyes = (left, right = left) => [
  ...left.map((row, at) => [LEFT_EYE, EYE_ROW + at, row]),
  ...right.map((row, at) => [RIGHT_EYE, EYE_ROW + at, row])
]

const SAD_BROWS = { left: ['bbbb', 'bbwb', 'bwbb'], right: ['bbbb', 'bwbb', 'bbwb'] }

export const EYES = {
  open: eyes(['bbbb', 'bwwb', 'bbbb', 'bhkb', 'bkkb', 'bkkb', 'bbbb']),
  joy: eyes(['bbbb', 'bwwb', 'bbbb', 'bbbb', 'bkkb', 'kbbk', 'bbbb']),
  calm: eyes(['bbbb', 'bwwb', 'bbbb', 'bbbb', 'bhkb', 'bkkb', 'bbbb']),
  closed: eyes(['bbbb', 'bwwb', 'bbbb', 'bbbb', 'kbbk', 'bkkb', 'bbbb']),
  shut: eyes(['bbbb', 'bwwb', 'bbbb', 'bbbb', 'bbbb', 'bkkb', 'bbbb']),
  sad: eyes(
    [...SAD_BROWS.left, 'bhkb', 'bkkb', 'bkkb', 'bbbb'],
    [...SAD_BROWS.right, 'bhkb', 'bkkb', 'bkkb', 'bbbb']
  ),
  worried: eyes(
    [...SAD_BROWS.left, 'bhkb', 'bkkb', 'bbbb', 'bbbb'],
    [...SAD_BROWS.right, 'bhkb', 'bkkb', 'bbbb', 'bbbb']
  ),
  squeezed: eyes(
    [...SAD_BROWS.left, 'kbbb', 'bkkb', 'kbbb', 'bbbb'],
    [...SAD_BROWS.right, 'bbbk', 'bkkb', 'bbbk', 'bbbb']
  ),
  nervous: eyes(['bwwb', 'bbbb', 'bhhb', 'hkkh', 'hkkh', 'bhhb', 'bbbb']),
  sparkle: eyes(['bbbb', 'bwwb', 'bbbb', 'bhkb', 'bkkb', 'bkhb', 'bbbb']),
  tired: eyes(['bbbb', 'bwwb', 'bbbb', 'bbbb', 'oooo', 'bkkb', 'bbbb'])
}

// The muzzle, rows 11 to 15 between columns 12 and 19. Rows 11 and 12 are the nose.
const NOSE = ['bwkkkkwb', 'wwwkkwww']

const muzzle = (mouth) => [...NOSE, ...mouth].map((row, at) => [12, 11 + at, row])

// The mouth rows under the nose, rows 13 to 15. Other creatures draw the same shapes.
export const MOUTH_ROWS = {
  pant: ['wwwkkwww', 'wkkttkkw', 'bwwttwwb'],
  grin: ['wkkkkkkw', 'wkmmmmkw', 'bwkttkwb'],
  smile: ['wkwkkwkw', 'wwkwwkww', 'bwwwwwwb'],
  frown: ['wwkkkkww', 'wkwwwwkw', 'bwwwwwwb'],
  wobble: ['wwwkkwww', 'wwkwwkww', 'bkwkkwkb'],
  shaky: ['wwwkkwww', 'wkwkwkww', 'bwkwkwkb'],
  wail: ['wwkkkkww', 'wkmmmmkw', 'bkmttmkb'],
  lick: ['wkwkkwkw', 'ttkwwkww', 'btwwwwwb'],
  thermometer: ['wwwkkwww', 'wwkkkkww', 'bwwwwwwb'],
  yum: ['wkwkkwkw', 'wwkwwktt', 'bwwwwwtb']
}

const THERMOMETER = [19, 14, 'hhhhR']

export const MOUTHS = {
  ...Object.fromEntries(Object.entries(MOUTH_ROWS).map(([name, rows]) => [name, muzzle(rows)])),
  thermometer: [...muzzle(MOUTH_ROWS.thermometer), THERMOMETER]
}

export const CHEEKS = {
  blush: [[8, 13, 'pp'], [22, 13, 'pp']],
  rosy: [[8, 13, 'ppp'], [21, 13, 'ppp']],
  plain: [[8, 13, 'bb'], [22, 13, 'bb']],
  green: [[9, 12, 'Q'], [8, 13, 'QQ'], [22, 12, 'Q'], [22, 13, 'QQ']]
}

// Wet bits. Static streaks for sad, and drops that fall or drip in the scene.
export const WET = {
  tears: [[10, 12, 'T'], [10, 13, 'T'], [21, 12, 'T'], [21, 13, 'T'], [21, 14, 'T']],
  streamA: [[9, 12, 'uT'], [9, 13, 'TT'], [9, 14, 'Tu'], [22, 12, 'Tu'], [22, 13, 'TT']],
  streamB: [[9, 12, 'TT'], [9, 13, 'Tu'], [9, 14, 'TT'], [22, 12, 'TT'], [22, 13, 'uT']],
  sweat: [[26, 1, 'T'], [25, 2, 'Tu'], [25, 3, 'TT']],
  drool: [[12, 16, 'u'], [12, 17, 'T']],
  crumbs: [[13, 16, 'W'], [18, 17, 'W']]
}

// Short lines beside a nervous dog, in two frames that swap fast.
export const SHIVERS = {
  a: [[3, 20, 'o'], [3, 21, 'o'], [2, 23, 'o'], [2, 24, 'o'], [28, 23, 'o'], [28, 24, 'o']],
  b: [[2, 20, 'o'], [2, 21, 'o'], [3, 23, 'o'], [3, 24, 'o'], [29, 23, 'o'], [29, 24, 'o']]
}

// A ghost floats: no legs, a soft wavy end.
BODIES.ghost = {
  half: [
    '..........oooooo',
    '.........osssccc',
    '........obbbwwww',
    '........obbbwwww',
    '........obbbbwww',
    '........obbbbbbw',
    '.........obbbbbb',
    '.........obbbbbb',
    '..........obbsbb',
    '...........obsob',
    '............oo.o',
    '................',
    '................'
  ],
  dots: [[9, 20, 'l'], [9, 21, 'l']],
  tail: [0, 0]
}

// A kid has the grown-up head on a smaller body, so it sits three rows lower.
export const KID_DROP = 3

BODIES.kid = {
  half: [
    '..........oooooo',
    '.........osssccc',
    '........obbbwwww',
    '.......obbbbowww',
    '.......obbbbowww',
    '......obbbbbowwo',
    '......obssssowwo',
    '.......ooooooooo',
    '................',
    '................'
  ],
  dots: [[24, 23, 's'], [24, 24, 's'], [25, 25, 's'], [8, 23, 'l'], [8, 24, 'l']],
  tail: [0, 3]
}

// Drawings that are not the sitting dog: lying down asleep, the back view for sulking, the egg
// and the baby. Each sits on the same floor row as the sitting dog.
export const ASLEEP = {
  half: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..........oooooo',
    '........oobbbbbb',
    '...ooooobbbbbbbb',
    '..oeeeobbbbbbbbb',
    '.oeeeeobbwwbbbbb',
    '.oeeeeobbbbbbbbb',
    '.oeeeeobbbbbbbbb',
    '.oeeeeobkbbkbbbb',
    '.oddeeobbkkbbwkk',
    '.odddeobbbbbwwwk',
    '..odddobppbbwwwk',
    '...oooobbbbbwwww',
    '...ooooosbbbbwww',
    '..olbboooossssss',
    '.olbbbowwwwwoccc',
    '.obbssowwwwwoccc',
    '.owwcoowcwcwoccc',
    '..oooooooooooooo',
    '................',
    '................'
  ],
  dots: [
    [10, 11, 'lll'],
    [8, 12, 'll'],
    [7, 13, 'l'],
    [24, 13, 's'],
    [24, 14, 's'],
    [24, 15, 's'],
    [24, 16, 's'],
    [24, 17, 's'],
    [24, 18, 's'],
    [24, 19, 's'],
    [28, 23, 's'],
    [29, 24, 's'],
    [29, 25, 's']
  ]
}

// Sulking: sitting with its back to you, the head turned a quarter away so the muzzle shows in
// profile on the right, one eye shut, the near ear hanging and the tail flat on the floor.
export const BACK = {
  rows: [
    '................................',
    '................................',
    '................................',
    '........oooooooooooo............',
    '......oobbbbbbbbbbbboo..........',
    '.....obbbbbbbbbbbbbbbbo.........',
    '...oobbbbbbbbbbbbbbbbbbo........',
    '..oeobbbbbbbbbbbbbbbbbbo........',
    '..oeobbbbbbbbbbbbbbbbbbo........',
    '..oeobbbbbbbbbbbbbbbbbbooo......',
    '..odobbbbbbbbbbbbbbbbwwwkko.....',
    '..odobbbbbbbbbbbbbbbbwwwwwo.....',
    '...oobbbbbbbbbbbbbbbbbcwwo......',
    '....obbbbbbbbbbbbbbbbbbooo......',
    '....obbbbbbbbbbbbbbbbbbo........',
    '.....osbbbbbbbbbbbbbbbo.........',
    '......oossssssssssssoo..........',
    '.........oooooooooooo...........',
    '........obbbbbbbbbbbbo..........',
    '.......obbbbbbbbbbbbbbo.........',
    '.......obbbbbbbbbbbbbbo.........',
    '......obbbbbbbbbbbbbbbbo........',
    '.....obbbbbbbbbbbbbbbbbbo.......',
    '.....obbbbbbbbbbbbbbbbbbo.......',
    '.....obbbbbbbbbbbbbbbbbbooooo...',
    '....obbbbbbbbbbbbbbbbbbbobbbwo..',
    '....obssssssssssssssssssosssco..',
    '.....ooooooooooooooooooooooooo..',
    '................................',
    '................................'
  ],
  dots: [
    [9, 4, 'lll'],
    [7, 5, 'll'],
    [6, 6, 'l'],
    [14, 4, 'oooo'],
    [14, 5, 'oeeeo'],
    [14, 6, 'oeeeeo'],
    [14, 7, 'oeeeeo'],
    [14, 8, 'oeeeeo'],
    [14, 9, 'oeeeeo'],
    [14, 10, 'oeeeeo'],
    [14, 11, 'odeeeo'],
    [14, 12, 'oddeeo'],
    [14, 13, 'odddeo'],
    [15, 14, 'odddo'],
    [16, 15, 'ooo'],
    [22, 6, 's'],
    [22, 7, 's'],
    [21, 8, 'kk'],
    [24, 12, 'k'],
    [6, 14, 'ss'],
    [7, 15, 'sssssssssssssss'],
    [6, 22, 'l'],
    [6, 23, 'l'],
    [9, 22, 's'],
    [9, 23, 's'],
    [9, 24, 's'],
    [10, 25, 's'],
    [20, 22, 's'],
    [20, 23, 's'],
    [20, 24, 's'],
    [19, 25, 's'],
    [23, 22, 's'],
    [23, 23, 's'],
    [23, 24, 's'],
    [24, 25, 's']
  ]
}

// The huff by a sulking dog's muzzle.
export const HUFF = [[27, 8, ' h'], [27, 9, 'hh']]

export const EGG = {
  rows: [
    '.....oooo.....',
    '...oowwwwoo...',
    '..owhwwwwwwo..',
    '.owhwwwwwwwco.',
    '.owwwwwwbbbco.',
    'owwwwwwwbbswco',
    'owwwwwwwwwwwco',
    'owbbwwwwwwwwco',
    'owbswwwwwwwwco',
    'owwwwwwwwwwwco',
    'owwwwwwwbbbwco',
    'owwwwwwwbbscco',
    '.owwbbwwwwwco.',
    '.owwbswwwwcco.',
    '..owwwwwwcco..',
    '...ooccccoo...',
    '.....oooo.....'
  ],
  at: [9, 11]
}

export const BABY = {
  half: [
    '........oooo',
    '......oolbbb',
    '...ooooolbbb',
    '..oeeeobbbbb',
    '.oeeeeobbbbb',
    '.oeeeeobhkbb',
    '.oeeeeobkkbb',
    '.oddeeobbbww',
    '..oddobppbww',
    '...ooobbbbww',
    '......obbbbb',
    '.......ossss',
    '........oooo',
    '.......obbbw',
    '......obbwwo',
    '......obswwo',
    '.......ooooo'
  ],
  dots: [
    [14, 5, 'hk'],
    [10, 7, 'wkkw'],
    [10, 8, 'kwwk'],
    [10, 9, 'wkkw'],
    [16, 3, 's'],
    [16, 4, 's'],
    [16, 5, 's'],
    [16, 6, 's'],
    [16, 7, 's'],
    [17, 9, 's'],
    [9, 1, 'll']
  ],
  at: [4, 11]
}

// An old dog has a grey muzzle with a short beard and grey ear tips.
export const ELDER = [
  [11, 12, 'M'],
  [20, 12, 'M'],
  [11, 13, 'MM'],
  [19, 13, 'MM'],
  [11, 14, 'MM'],
  [19, 14, 'MM'],
  [11, 15, 'MMM'],
  [18, 15, 'MMM'],
  [12, 16, 'MMMMMMMM'],
  [13, 17, 'oMMMMo'],
  [14, 18, 'oooo'],
  [2, 12, 'MM'],
  [3, 13, 'MMM'],
  [28, 12, 'MM'],
  [26, 13, 'MMM']
]

// Bushy grey brows, on faces whose brows sit in their usual place.
export const ELDER_BROWS = [[9, 6, 'MM'], [7, 7, 'MMMM'], [21, 6, 'MM'], [21, 7, 'MMMM']]

// The baby's faces, on its own grid.
export const BABY_FACES = {
  content: [],
  upset: [
    [8, 4, 'bw'],
    [14, 4, 'wb'],
    [9, 7, 'T'],
    [14, 7, 'T'],
    [10, 8, 'wkkw'],
    [10, 9, 'kwwk']
  ],
  asleep: [[8, 5, 'bb'], [14, 5, 'bb'], [8, 6, 'kk'], [14, 6, 'kk']]
}

// Everything the scene needs to draw the dog. See coin.js for the plain pet.
export const DOG = {
  head: HEAD,
  neck: NECK,
  bodies: BODIES,
  tails: TAILS,
  eyes: EYES,
  mouths: MOUTHS,
  cheeks: CHEEKS,
  wet: WET,
  shivers: SHIVERS,
  huff: HUFF,
  asleep: ASLEEP,
  back: BACK,
  egg: EGG,
  baby: BABY,
  babyFaces: BABY_FACES,
  kidDrop: KID_DROP,
  elder: ELDER,
  elderBrows: ELDER_BROWS,
  food: { ...BITES, treat: TREAT },
  chewCrumbs: CHEW_CRUMBS,
  necks: { asleep: 23, baby: 23 },
  headDrops: { asleep: 7, baby: 8 },
  headThings: HEAD_THINGS,
  zzz: { big: [20, -1], small: [25, -5] },
  mouth: { grown: [16, 15], baby: [16, 20] },
  hearts: [[1, 1], [26, 0]],
  wear: DOG_WEAR,
  logo: null
}
