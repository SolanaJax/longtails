import { FIXED } from '@/app/components/pet/hero/ramp'
import { LEGEND } from '@/app/components/pet/hero/sprite'

// One 12 by 12 pixel picture per badge (share/badges.js), drawn like the month stamps
// (pet/stampIcons.js): the pets' legend and fixed colours, so they sit well next to the pets. A
// badge not earned yet shows the same picture in greys.

const FLAME = [
  '.....X......',
  '.....XX.....',
  '....XrX.....',
  '....XrRX....',
  '...XrRRX.X..',
  '..XrRRRRXrX.',
  '..XRRGgRRRX.',
  '.XRRGggGRRX.',
  '.XRGgggGGRX.',
  '.XRGggggGRX.',
  '..XRGGGGRX..',
  '...XXXXXX...'
]

// The month's flame burns blue: the hottest.
const BLUE_FLAME = { X: 'L', r: 'n', R: 'B', G: 'n', g: 'h' }

const recoloured = (rows, swaps) => {
  return rows.map((row) => [...row].map((char) => swaps[char] ?? char).join(''))
}

const CALENDAR_TOP = [
  '..k......k..',
  'XXkXXXXXXkXX',
  'XrRRRRRRRRRX',
  'XRRRRRRRRRxX'
]

// The daily months' calendar is blue, like the daily stamp.
const DAILY_TOP = [
  '..k......k..',
  'LLkLLLLLLkLL',
  'LnBBBBBBBBBL',
  'LBBBBBBBBBNL'
]

export const BADGE_ICONS = {
  // An open book.
  firstLesson: [
    '............',
    '............',
    '.LLLL..LLLL.',
    'LPPPPLLPPPPL',
    'LPvvvPPvvvPL',
    'LPPPPPPPPPPL',
    'LPvvvPPvvPPL',
    'LPPPPPPPPPPL',
    'LPvvPPPvvvPL',
    'LqqqqLLqqqqL',
    'LBBBBBBBBBBL',
    '.LLLLLLLLLL.'
  ],

  // A red heart with a white cross: health.
  firstCheckup: [
    '............',
    '.XXX....XXX.',
    'XrrRX..XrRRX',
    'XrRRRXXRRRxX',
    'XRRRRPPRRRxX',
    'XRRPPPPPPRxX',
    '.XRPPPPPPxX.',
    '..XRRPPRxX..',
    '...XRRRxX...',
    '....XRxX....',
    '.....XX.....',
    '............'
  ],

  // A crystal ball on a wooden stand.
  firstGuess: [
    '............',
    '....LLLL....',
    '..LLnhnBLL..',
    '.LnhnBBBBNL.',
    '.LnnBBBBBNL.',
    'LnBBBBBBBBNL',
    'LBBBBBBBBNNL',
    '.LBBBBBBNNL.',
    '..LLNNNNLL..',
    '..EaaaaaaE..',
    '.EAAAAAAAADE',
    '.EEEEEEEEEE.'
  ],

  // A paw print.
  fourTreatWalk: [
    '...EE..EE...',
    '..EaAEEaAE..',
    '..EAAEEAAE..',
    'EE.EE..EE.EE',
    'EaE......EaE',
    'EAE.EEEE.EAE',
    '.E.EaAAAE.E.',
    '..EaAAAAAE..',
    '..EAAAAAAE..',
    '..EAAAAADE..',
    '...EDDDDE...',
    '....EEEE....'
  ],

  // A gold price line zigzagging up a dark screen, the plan's even buys as white dots.
  firstRound: [
    'kkkkkkkkkkkk',
    'kLLLLLLLLLLk',
    'kLLLLLLLLLgk',
    'kLLLLLLLLgGk',
    'kLLLLLLLgGLk',
    'kLLgLLLgGLLk',
    'kLgGgLgGLLLk',
    'kgGLGgGLLLLk',
    'kGLLLGLLLLLk',
    'kLLLLLLLLLLk',
    'kPLLPLLPLLPk',
    'kkkkkkkkkkkk'
  ],

  weekFlame: FLAME,

  // A test sheet with a green tick.
  firstWeekTest: [
    '.JJJJJJJJJ..',
    '.JPPPPPPPPJ.',
    '.JPvvvvvPPJ.',
    '.JPPPPPPPPJ.',
    '.JPvvvPPPPJF',
    '.JPPPPPPPFFF',
    '.JPvvPPPFFJ.',
    '.JPPFPPFFPJ.',
    '.JPPFFFFPPJ.',
    '.JPPPFFPPPJ.',
    '.JqqqqqqqqJ.',
    '.JJJJJJJJJJ.'
  ],

  // A calendar page with a 1.
  firstMonth: [
    ...CALENDAR_TOP,
    'JPPPPPPPPPPJ',
    'JPPPPkkPPPPJ',
    'JPPPkkkPPPPJ',
    'JPPPPkkPPPPJ',
    'JPPPPkkPPPPJ',
    'JPPPkkkkPPPJ',
    'JqqqqqqqqqqJ',
    'JJJJJJJJJJJJ'
  ],

  // The beach ball, the first thing in the shop: red, white and blue with a gold band.
  firstThing: [
    '....kkkk....',
    '..kkRPPBkk..',
    '.kRRRPPBBBk.',
    '.kRhRPPBBBk.',
    'kRRRRPPBBBNk',
    'kRRRRPPBBBNk',
    'kxRRRPPBBNNk',
    'kxRRRqPBBNNk',
    '.kxRRqqBNNk.',
    '.kGGGGGGGyk.',
    '..kkyyyykk..',
    '....kkkk....'
  ],

  // A bone, for a good pal.
  goodPal: [
    '............',
    '............',
    '.KK......KK.',
    'KWWK....KWCK',
    'KWWWKKKKWWCK',
    '.KWWWWWWWCK.',
    '.KWWWWWWCCK.',
    'KWWCKKKKKCCK',
    'KWCK....KCCK',
    '.KK......KK.',
    '............',
    '............'
  ],

  // A gold star.
  fullMarks: [
    '.....YY.....',
    '.....YY.....',
    '....YgGY....',
    '....YgGY....',
    'YYYYYgGGYYYY',
    'YggggGGGGGyY',
    '.YGGGGGGGyY.',
    '..YGGGGGyY..',
    '..YGGyYGyY..',
    '.YGGyY.YGyY.',
    '.YGyY...YyY.',
    '.YY......YY.'
  ],

  // A wizard's hat with a star.
  sage: [
    '.....44.....',
    '....4114....',
    '....4124....',
    '...41224....',
    '...4G2234...',
    '..41gG2234..',
    '..412G22334.',
    '.4122222334.',
    '.41222223334',
    '.4444444444.',
    '412222222334',
    '444444444444'
  ],

  monthFlame: recoloured(FLAME, BLUE_FLAME),

  // A calendar page with a green tick.
  calendarHat: [
    ...CALENDAR_TOP,
    'JPPPPPPPPPPJ',
    'JPPPPPPPPFPJ',
    'JPPPPPPPFFPJ',
    'JPFPPPPFFPPJ',
    'JPFFPPFFPPPJ',
    'JPPFFFFPPPPJ',
    'JqqqFFqqqqqJ',
    'JJJJJJJJJJJJ'
  ],

  // Two ladders side by side, a wooden one and a gold one.
  sundial: [
    'E...E.Y...Y.',
    'EaaaE.YgGGY.',
    'E...E.Y...Y.',
    'E...E.Y...Y.',
    'EaaaE.YgGGY.',
    'E...E.Y...Y.',
    'E...E.Y...Y.',
    'EaaaE.YgGGY.',
    'E...E.Y...Y.',
    'E...E.Y...Y.',
    'EaaaE.YgGGY.',
    'E...E.Y...Y.'
  ],

  // A gold crown, for the top level.
  soulmate: [
    '............',
    '............',
    'Y....YY....Y',
    'YY..YggY..YY',
    'YgY.YGGY.YgY',
    'YGgYGGGGYGGY',
    'YGGGGRRGGGyY',
    'YGGGRrRRGGyY',
    'YGGGGRRGGyyY',
    'YyyyyyyyyyyY',
    'YYYYYYYYYYYY',
    '............'
  ],

  // A black mortarboard with its gold tassel.
  schoolDone: [
    '.....kk.....',
    '...kkiikk...',
    '.kkiiijjjkk.',
    'kiiijGjjjjjk',
    '.kkjjjGjjkk.',
    '...kkjjGkk..',
    '..kJkkkkGk..',
    '..kJJJJJGk..',
    '..kJJJJJGk..',
    '...kkkkYYY..',
    '.......YYY..',
    '............'
  ],

  // A full bowl.
  steadyMeals: [
    '............',
    '............',
    '....YYYY....',
    '..YYgGGgYY..',
    '.LYGGGGGGyL.',
    'LnLLLLLLLLBL',
    'LhnnnnnnnnBL',
    'LnBBBBBBBBNL',
    '.LnBBBBBBNL.',
    '..LBBBBBNL..',
    '...LNNNNL...',
    '..LLLLLLLL..'
  ],

  // A question mark: nobody knows tomorrow.
  nobodyKnows: [
    '..LLLLLLL...',
    '.LnnnnnnBL..',
    'LnBLLLLLBBL.',
    'LBL....LBBL.',
    '.L....LBBNL.',
    '.....LBBNL..',
    '....LBBNL...',
    '....LLLL....',
    '............',
    '....LLLL....',
    '....LnNL....',
    '....LLLL....'
  ],

  // A medal with a 10.
  tenRounds: [
    '..LBBLXRRX..',
    '...LBLXRX...',
    '....LBRX....',
    '...YYYYYY...',
    '..YgGGGGyY..',
    '.YgGkGkkkyY.',
    '.YGkkGkGkyY.',
    '.YGGkGkGkyY.',
    '.YGGkGkkkyY.',
    '..YGGGGGyY..',
    '...YYYYYY...',
    '............'
  ],

  // A gravestone on the grass.
  laidToRest: [
    '............',
    '....JJJJ....',
    '...JiiiIJ...',
    '..JiIIIIjJ..',
    '..JiIkIIjJ..',
    '..JikkkIjJ..',
    '..JiIkIIjJ..',
    '..JiIkIIjJ..',
    '..JiIIIIjJ..',
    '..JiIIIIjJ..',
    '.QQQQQQQQQQ.',
    'FFFFFFFFFFFF'
  ],

  // A blue calendar page with a question mark: the first daily month.
  firstDaily: [
    ...DAILY_TOP,
    'JPPPLLLPPPPJ',
    'JPPLPPPLPPPJ',
    'JPPPPPPLPPPJ',
    'JPPPPPLPPPPJ',
    'JPPPPLPPPPPJ',
    'JPPPPPPPPPPJ',
    'JqqqqLqqqqqJ',
    'JJJJJJJJJJJJ'
  ],

  // A blue calendar page with a 7.
  sevenDailies: [
    ...DAILY_TOP,
    'JPPPPPPPPPPJ',
    'JPPLLLLLPPPJ',
    'JPPPPPPLPPPJ',
    'JPPPPPLPPPPJ',
    'JPPPPLPPPPPJ',
    'JPPPPLPPPPPJ',
    'JqqqqqqqqqqJ',
    'JJJJJJJJJJJJ'
  ],

  // A blue calendar page with a 30, in a gold frame: the long one.
  thirtyDailies: [
    ...DAILY_TOP,
    'YPPPPPPPPPPY',
    'YPLLLPLLLPPY',
    'YPPPLPLPLPPY',
    'YPPLLPLPLPPY',
    'YPPPLPLPLPPY',
    'YPLLLPLLLPPY',
    'YqqqqqqqqqqY',
    'YYYYYYYYYYYY'
  ]
}

// The greys a badge not earned yet is drawn in, darkest first, as for the stamps.
const GREYS = ['J', 'j', 'I', 'i', 'M']

const lightOf = (hex) => {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const lightOfChar = (char) => lightOf(FIXED[LEGEND[char]])

const nearestGrey = (light) => {
  const gapOf = (grey) => Math.abs(lightOfChar(grey) - light)

  return GREYS.reduce((best, grey) => (gapOf(grey) < gapOf(best) ? grey : best))
}

const GREY_OF = Object.fromEntries(
  Object.keys(LEGEND)
    .filter((char) => FIXED[LEGEND[char]])
    .map((char) => [char, nearestGrey(lightOfChar(char))])
)

const GREY_ICONS = Object.fromEntries(
  Object.entries(BADGE_ICONS).map(([key, rows]) => [key, recoloured(rows, GREY_OF)])
)

/**
 * A badge's rows: in colour once earned, in greys before. Null for an unknown key.
 * @param {string} key
 * @param {boolean} [earned]
 * @returns {string[]|null}
 */
export const badgeRowsOf = (key, earned = true) => {
  if (!BADGE_ICONS[key]) return null

  return earned ? BADGE_ICONS[key] : GREY_ICONS[key]
}
