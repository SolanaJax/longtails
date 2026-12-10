import { FIXED } from '@/app/components/pet/hero/ramp'
import { LEGEND } from '@/app/components/pet/hero/sprite'

// One 12 by 12 pixel stamp per month of the two Beat the plan month ladders, drawn like the
// lesson icons (lessonIcons.js): the pets' legend and fixed colours. A month not cleared yet
// shows the same stamp in greys. StampIcon in Icons.js draws them; this file has no JSX so tests
// and plain code can read the rows.
export const STAMP_ICONS = {
  // A snail on its way up.
  climb: [
    '............',
    '........k..k',
    '........k..k',
    '..EEEE..kkkk',
    '.EaaaAE.kQQk',
    'EaDDDDAEkkQk',
    'EaDaaDAEkQQk',
    'EADADDAEkQFk',
    'EADAAAAEkQFk',
    'kEDDDDEkQQFk',
    'kQEEEEQQQQFk',
    'kkkkkkkkkkk.'
  ],

  // A red and white parachute bringing a crate down.
  crash: [
    '...XXXXXX...',
    '.XXrPPrRPXX.',
    'XrRPPrRRPPxX',
    'XRRPPRRRPPxX',
    'XRxqqRxxqqxX',
    'XXX.XXXX.XXX',
    '.k..k..k..k.',
    '..k.k..k.k..',
    '...kk..kk...',
    '...EEEEEE...',
    '...EaOOUE...',
    '...EEEEEE...'
  ],

  // A wooden boomerang.
  roundTrip: [
    '............',
    '...EEEE.....',
    '..EaaaAEE...',
    '.EaAAAAAAEE.',
    '.EaADDDAAAAE',
    'EaAE...EEDDE',
    'EaAE.....EE.',
    'EaDE......k.',
    'EADE......k.',
    'EDE......k..',
    '.E...k.kk...',
    '.....kk.....'
  ],

  // A firework bursting: gold up and across, red and blue on the slants.
  spike: [
    '.....YY.....',
    '.X...gG...L.',
    'XrX..gG..LnL',
    '.XRX.GG.LBL.',
    '..XRXGGLBL..',
    'YgggggGGGGGY',
    'YGGGGGGyyyyY',
    '..LBLGyXRX..',
    '.LBL.Gy.XRX.',
    'LnL..Gy..XxX',
    '.L...Gy...X.',
    '.....YY.....'
  ],

  // Two flat pancakes with a pat of butter, on a plate.
  flat: [
    '............',
    '............',
    '............',
    '............',
    '....YYYY....',
    '.EEEYggYEEE.',
    'EaaaaaaaaaaE',
    '.EDyDDDDDDE.',
    'EaayaaaaaaaE',
    '.EDDDDDDDDE.',
    'EaaaaaaaaaaE',
    '.EEEEEEEEEE.'
  ],

  // An empty bowl.
  nearZero: [
    '............',
    '............',
    '..LLLLLLLL..',
    '.LNNNNNNNNL.',
    'LnNNNNNNNNBL',
    'LhnnnnnnnnBL',
    'LnBBBBBBBBNL',
    '.LnBBBBBBNL.',
    '..LBBBBBNL..',
    '...LNNNNL...',
    '..LLLLLLLL..',
    '............'
  ],

  // A wave curling over.
  doubleDip: [
    '............',
    '....LLLLL...',
    '..LLnuuhhL..',
    '.LnnBBLLuhL.',
    '.LnBBL..LhL.',
    'LnBBL....L..',
    'LnBBL.......',
    'LnBBBL....L.',
    'LnBBBBLLLLnL',
    'LBBBBBBnnnBL',
    'LNNBBBBBBBNL',
    'LLLLLLLLLLLL'
  ],

  // A gold leaf falling.
  lateDrop: [
    '..........YY',
    '.k......YYgY',
    '......YYggGY',
    '..k..YgGGGyY',
    '....YgGGGYyY',
    '....YgGGYGyY',
    '...YgGGYGyyY',
    '...YGGYGyyY.',
    '...YGYGyyY..',
    '..YYyyyYY...',
    '.Y.YYYY.....',
    'Y...........'
  ],

  // A red and blue kite with a bowed tail.
  fakeOut: [
    '...kk.......',
    '..krnk......',
    '.krRBnk.....',
    'krRRBBNk....',
    'kBBNRRxk....',
    '.kBNRxk.....',
    '..kNxk......',
    '...kk.......',
    '....k...kk..',
    '.....k.kGyk.',
    '......k.kk.k',
    '..........kk'
  ],

  // A wooden staircase going up.
  stairs: [
    '........EEEE',
    '........EaaE',
    '........EOUE',
    '.....EEEEOUE',
    '.....EaaaOUE',
    '.....EOOOOUE',
    '..EEEEOOOOUE',
    '..EaaaOOOOUE',
    '..EOOOOOOOUE',
    'EEEOOOOOOOUE',
    'EaaOOOOOOOUE',
    'EEEEEEEEEEEE'
  ],

  // A blue bird flying, its wings up in a V.
  vee: [
    '............',
    'LL.......LL.',
    'LnL.....LnL.',
    'LnnL...LnnL.',
    '.LBnL.LnBL..',
    '.LBBnLnBBLL.',
    '..LBBnBBLnnL',
    'LL.LBBBBnkGG',
    'LBLLNBBBBBL.',
    '.LBBNNBBBNL.',
    '..LLLNNNNL..',
    '.....LLLL...'
  ],

  // A green frog, ready to jump.
  oneJump: [
    '.kkk....kkk.',
    'kWWWk..kWWWk',
    'kWkWkkkkWkWk',
    'kQWQQQQQQWFk',
    'kQQQQQQQQQFk',
    'kpQQQQQQQQpk',
    'kQkQQQQQQkFk',
    '.kQkkkkkkFk.',
    '.kQQQQQQFFk.',
    'kQQkQQQQkFFk',
    'kQQkkFFkkFFk',
    '.kkk.kk.kkk.'
  ]
}

export const STAMP_KEYS = Object.keys(STAMP_ICONS)

// Stamps for things other than the month ladders, drawn the same way, with a grey "not yet": the
// postcard from a friend and the daily month.
export const SHARE_STAMPS = {
  // A postcard from a friend: a heart on the left, a stamp and the address on the right.
  postcard: [
    '............',
    'kkkkkkkkkkkk',
    'kPPPPPqGGGGk',
    'kRrPRRqGrRGk',
    'kRRRRRqGRxGk',
    'kPRRRPqGGGGk',
    'kPPRPPqPPPPk',
    'kPPPPPqvvvvk',
    'kPPPPPqPPPPk',
    'kqqqqqqvvvqk',
    'kkkkkkkkkkkk',
    '............'
  ],

  // The daily month: a calendar page, two rings through its blue top, a big question mark on it.
  daily: [
    '..k......k..',
    'knknnBBBBkBk',
    'kBkBBBBBBkNk',
    'kNNNNNNNNNNk',
    'kPPPLLLPPPqk',
    'kPPLPPPLPPqk',
    'kPPPPPPLPPqk',
    'kPPPPPLPPPqk',
    'kPPPPLPPPPqk',
    'kPPPPPPPPPqk',
    'kqqqqLqqqqqk',
    'kkkkkkkkkkkk'
  ]
}

export const SHARE_STAMP_KEYS = Object.keys(SHARE_STAMPS)

const ALL_STAMPS = { ...STAMP_ICONS, ...SHARE_STAMPS }

// The greys a stamp not cleared yet is drawn in, darkest first.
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

// Each colour of the legend to the grey closest to it in light, so the stamp keeps its shape.
const GREY_OF = new Map(
  Object.keys(LEGEND)
    .filter((char) => FIXED[LEGEND[char]])
    .map((char) => [char, nearestGrey(lightOfChar(char))])
)

const greyRow = (row) => [...row].map((char) => GREY_OF.get(char) ?? char).join('')

const GREY_STAMPS = Object.fromEntries(
  Object.entries(ALL_STAMPS).map(([key, rows]) => [key, rows.map(greyRow)])
)

/**
 * A stamp's rows: in colour once cleared, in greys before.
 * @param {string} key A month key from STAMP_KEYS, or one of SHARE_STAMP_KEYS
 * @param {boolean} [cleared]
 * @returns {string[]|null} Null for an unknown key
 */
export const stampRowsOf = (key, cleared = true) => {
  if (!ALL_STAMPS[key]) return null

  return cleared ? ALL_STAMPS[key] : GREY_STAMPS[key]
}
