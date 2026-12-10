import { HEAD_THINGS } from '@/app/components/pet/hero/things'

// The looks on the hand-drawn creatures, in the hero legend: a dark line of their own colour,
// lit from the top left. `at` is the top left corner for the sitting pose on the 32 by 30 grid;
// each creature moves them for its other drawings.

const BOW = [
  'XX...XX',
  'XrXXXRX',
  'XRRrRxX',
  'XxXXXxX',
  'XX...XX'
]

const FLOWER = [
  '.mm.mm.',
  'mppmptm',
  '.mGGym.',
  'mptmptm',
  '.mm.mm.'
]

const PARTY_HAT = [
  '..YggY..',
  '...LL...',
  '..LnBL..',
  '..LGGL..',
  '.LnBBNL.',
  'LGGGGGGL'
]

const SHADES = [
  '.kkkk........kkkk.',
  'knLLLkkkkkkkknLLLk',
  'kLLLLk......kLLLLk',
  'kLLLLk......kLLLLk',
  '.kkkk........kkkk.'
]

// Small shades for the baby's face, which is too small for the grown ones.
const BABY_SHADES = [
  'kkkkkkkkkk',
  'knLk..knLk',
  '.kk....kk.'
]

const BEANIE = [
  '....KWWK....',
  '..XXrRRRXX..',
  '.XrRRRRRRxX.',
  'XRRRRRRRRRxX',
  'XrxrxrxrxrxX',
  'XXXXXXXXXXXX'
]

// Headphones over the dog's ears: the band over its head, the cups on its ear tops.
const DOG_HEADPHONES = [
  '.....JJJJJJJJJJJJJJJJ.....',
  '....JiiiiiiiiiiiiiiiiJ....',
  '...Ji................iJ...',
  '..XXXX..............XXXX..',
  '..XrRX..............XRxX..',
  '..XRRX..............XRxX..',
  '..XxxX..............XxxX..',
  '..XXXX..............XXXX..'
]

// Over the plain pet's head, in front of its ears, the cups on the sides of its head.
const PLAIN_HEADPHONES = [
  '.....JJJJJJJJJJJJJJJJ.....',
  '....JiiiiiiiiiiiiiiiiJ....',
  '...Ji................iJ...',
  '..Ji..................iJ..',
  '..Ji..................iJ..',
  '.XXXX................XXXX.',
  '.XrRX................XRxX.',
  '.XRRX................XRxX.',
  '.XxxX................XxxX.',
  '.XXXX................XXXX.'
]

// The school looks, one for each unit of lessons finished: grander than the bond looks.

// A black mortarboard, lit on its top, a gold cord from the button to a tassel on the right.
const GRAD_CAP = [
  '......JJJJ......',
  '...JJJjjjkJJJ...',
  'JJJjjjjGGyyyyyGJ',
  '...JJJkkkkJJJ.G.',
  '...JkkJJJJkkJ.G.',
  '...JkkkkkkkkJ.g.',
  '...JJJJJJJJJJ.Y.'
]

// A tan and brown checked deerstalker: its peak in front, its ear flaps down.
const DETECTIVE = [
  '.....EEEE.....',
  '...EEcUcUEE...',
  '..EUcUcUcUcE..',
  '.EUcUcUcUcUcE.',
  'EUcUcUcUcUcUcE',
  'EEEEEEEEEEEEEE',
  'EUE.EUcUcE.EcE'
]

// A tall white chef's hat: three puffs on top, wider than its pleated band.
const CHEF_HAT = [
  '..vvv.vv.vvv..',
  '.vhPPvhPvPPqv.',
  'vhPPPPPPPPPPqv',
  'vPPPPPPPPPPPqv',
  '.vqPPPPPPPPqv.',
  '..vPqPqPqPqv..',
  '..vvvvvvvvvv..'
]

// A navy captain's hat: a wide crown, a gold badge, a gold cord and a black peak.
const CAPTAIN = [
  '...kkkkkkkk...',
  '.kkNNLLLLLLkk.',
  'kNNLLLLLLLLLLk',
  'kLLLLgGGgLLLLk',
  'kyyyyyyyyyyyyk',
  '..kjjjjjjjjk..',
  '...kkkkkkkk...'
]

// A pale blue sleeping cap with a cream cuff: its tip flops over to the right and hangs down
// to a soft bobble.
const NIGHTCAP = [
  '.......LLLLLLLL....',
  '.....LLunnnnnnnLL..',
  '...LLunnnnnnnnnnBL.',
  '..LunnnnnnnnLLLnBL.',
  '.LunnnnnnnnBL.LnBL.',
  '.LnnnnnnnnnBL.LwhwL',
  'LwwwwwwwwwwwcLLwwcL',
  'LLLLLLLLLLLLLL.LLL.'
]

// A yellow builder's hard hat: a dome with two ridges over a short brim all round.
const HARD_HAT = [
  '.....YYYYYY.....',
  '...YYgggGGyYY...',
  '..YggGYggYGyyY..',
  '.YgGGGYggYGGGyY.',
  '.YGGGGYGGYGGGyY.',
  'YYYYYYYYYYYYYYYY',
  'YgGGGGGGGGGGGGyY',
  '.YYYYYYYYYYYYYY.'
]

// A purple wizard hat with a wide brim, its pointed tip bent over to the right, a gold star and
// moon on it.
const WIZARD_HAT = [
  '...........444....',
  '.........441234...',
  '........412344....',
  '.......41g34......',
  '......4122234.....',
  '.4444411G2g344444.',
  '411112222222233334',
  '.4444444444444444.'
]

// The Beat the plan look: a small tear-off calendar page, two rings through a thick red top, and
// a bold 1 with its flag and foot, the bottom right corner curled.
const CALENDAR_HAT = [
  '..JJ....JJ..',
  'XXJiXXXXJiXX',
  'XrRRRRRRRRxX',
  'kPPPPPPPPPqk',
  'kPPPPkkPPPqk',
  'kPPPkkkPPPqk',
  'kPPPPkkPPPqk',
  'kPPPkkkkPqkk',
  '.kkkkkkkkkk.'
]

// The friendship scarf: knitted in red and gold stripes, round the neck under the chin, one end
// hanging down the front to a gold fringe. It goes on the neck, so it is worn with any hat.
const SCARF = [
  '.XXXXXXXXXXXXXXXX.',
  'XrRRgGGrRRgGGrRRgX',
  'XRRxGGyRRxGGyRRxyX',
  '.XXXXXXXXXXRRxXXX.',
  '..........XgGyX...',
  '..........XrRxX...',
  '..........XgGyX...',
  '..........XXXXX...',
  '..........G.y.G...',
  '..........y...y...'
]

// The plain pet holds its coin under its chin, so its scarf's end goes over its shoulder.
const PLAIN_SCARF = [
  '...XXXXXXXXXXXXXXXX.',
  '..XrRRgGGrRRgGGrRRgX',
  'XXXRRxGGyRRxGGyRRxyX',
  'XrRxXXXXXXXXXXXXXXX.',
  'XgGyX...............',
  'XrRxX...............',
  'XgGyX...............',
  'XXXXX...............',
  'G.y.G...............',
  'y...y...............'
]

// Lying down, the scarf is just its band under the chin, and seen from behind its two ends hang
// down the back.
const SCARF_BAND = [
  '.XXXXXXXXXXXX.',
  'XrRRgGGrRRgGGX',
  'XRRxGGyRRxGGyX',
  '.XXXXXXXXXXXX.'
]

const SCARF_BACK = [
  '.XXXXXXXXXXXXXX.',
  'XrRRgGGrRRgGGrRX',
  'XRRxGGyRRxGGyRxX',
  '.XXXXXXXXXXXXXX.',
  '......XrRXgX....',
  '......XgGXrX....',
  '......XXXXXX....',
  '......G.yG.y....'
]

// A baby's body is small, so its scarf is one stripe deep.
const BABY_SCARF = [
  '.XXXXXXXXXX.',
  'XrRgGrRgGrRX',
  '.XXXXXXXXgGX',
  '........XrRX',
  '........XXXX',
  '........G.y.'
]

// A kid sits lower, so its scarf's end is one stripe shorter and stays off the floor.
const SCARF_KID = [...SCARF.slice(0, 5), ...SCARF.slice(7)]

// Where the scarf goes on each drawing, as the top left corner on the 32 by 30 grid. A drawing
// missing from it shows no scarf.
const DOG_SCARF_PLACES = {
  sitting: { at: [7, 16], rows: SCARF },
  kid: { at: [7, 19], rows: SCARF_KID },
  asleep: { at: [9, 22], rows: SCARF_BAND },
  back: { at: [6, 15], rows: SCARF_BACK },
  baby: { at: [10, 22], rows: BABY_SCARF }
}

const PLAIN_SCARF_PLACES = {
  sitting: { at: [5, 14], rows: PLAIN_SCARF },
  kid: { at: [5, 14], rows: PLAIN_SCARF },
  asleep: { at: [5, 15], rows: PLAIN_SCARF },
  back: { at: [8, 14], rows: SCARF_BACK },
  baby: { at: [10, 22], rows: BABY_SCARF }
}

const SHARED_LOOKS = {
  partyHat: { at: [12, -2], rows: PARTY_HAT },
  beanie: { at: [10, -1], rows: BEANIE },
  hat: HEAD_THINGS.hat,
  halo: HEAD_THINGS.halo,
  crown: HEAD_THINGS.crown,
  gradCap: { at: [8, -2], rows: GRAD_CAP },
  detective: { at: [9, -2], rows: DETECTIVE },
  chefHat: { at: [9, -2], rows: CHEF_HAT },
  captain: { at: [9, -2], rows: CAPTAIN },
  nightcap: { at: [9, -2], rows: NIGHTCAP },
  hardHat: { at: [8, -2], rows: HARD_HAT },
  wizardHat: { at: [7, -2], rows: WIZARD_HAT },
  calendarHat: { at: [10, -2], rows: CALENDAR_HAT }
}

// Where the baby wears the small looks: its head is narrower and eight rows lower.
const BABY_LOOKS = {
  bow: { at: [9, 9], rows: BOW },
  flower: { at: [16, 9], rows: FLOWER },
  shades: { at: [11, 15], rows: BABY_SHADES }
}

// `shift` moves the sitting spots for each other drawing; a drawing missing from it shows no
// look. `hide` lists the looks a drawing cannot show. `zzz` is where the sleep z goes when the
// pet wears a look, `all` unless the look has its own spot.
export const DOG_WEAR = {
  looks: {
    ...SHARED_LOOKS,
    bow: { at: [8, 1], rows: BOW },
    flower: { at: [18, 1], rows: FLOWER },
    shades: { at: [7, 8], rows: SHADES },
    headphones: { at: [3, 0], rows: DOG_HEADPHONES }
  },
  baby: BABY_LOOKS,
  shift: { sitting: [0, 0], kid: [0, 3], asleep: [0, 7], back: [-2, 0], baby: [0, 8] },
  hide: { back: ['shades'], baby: ['headphones'] },
  zzz: { all: { big: [24, -5], small: [28, -9] } },
  necks: { scarf: DOG_SCARF_PLACES }
}

export const PLAIN_WEAR = {
  looks: {
    ...SHARED_LOOKS,
    bow: { at: [9, 1], rows: BOW },
    flower: { at: [17, 1], rows: FLOWER },
    shades: { at: [7, 7], rows: SHADES },
    headphones: { at: [3, 0], rows: PLAIN_HEADPHONES }
  },
  baby: BABY_LOOKS,
  shift: { sitting: [0, 0], kid: [0, 0], asleep: [0, 1], back: [0, 0], baby: [0, 8] },
  hide: { back: ['shades'], baby: ['headphones'] },
  zzz: {
    all: { big: [26, 6], small: [27, 1] },
    headphones: { big: [25, -3], small: [28, 1] },
    nightcap: { big: [27, 8], small: [28, 2] }
  },
  necks: { scarf: PLAIN_SCARF_PLACES }
}

/**
 * Where a look goes on a creature's drawing, or null where it does not show.
 * @param {Object} wear DOG_WEAR or PLAIN_WEAR
 * @param {string} look One of WEARS
 * @param {string} form The drawing, from the scene
 * @returns {{ at: number[], rows: string[] }|null}
 */
export const wearPlaceOf = (wear, look, form) => {
  const shift = wear.shift[form]
  if (!shift || wear.hide[form]?.includes(look)) return null

  const own = form === 'baby' ? wear.baby[look] : null
  if (own) return own

  const { at: [x, y], rows } = wear.looks[look]

  return { at: [x + shift[0], y + shift[1]], rows }
}

/**
 * Where a look on the neck (NECK_WEARS in pet/wear.js) goes on a creature's drawing, or null
 * where it does not show.
 * @param {Object} wear DOG_WEAR or PLAIN_WEAR
 * @param {string|null} look
 * @param {string} form The drawing, from the scene
 * @returns {{ at: number[], rows: string[] }|null}
 */
export const neckPlaceOf = (wear, look, form) => wear.necks[look]?.[form] ?? null

/**
 * Where the sleep z goes on a creature that wears a look.
 * @param {Object} wear DOG_WEAR or PLAIN_WEAR
 * @param {string} look One of WEARS
 * @returns {{ big: number[], small: number[] }}
 */
export const wearZzzOf = (wear, look) => wear.zzz[look] ?? wear.zzz.all
