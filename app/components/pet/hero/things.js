// Things around the hero dog, drawn in the same style: a dark outline, lit from the top left.
// Floor things stand with their bottom row on the floor. Head things sit on top of the head.

export const FLOOR_THINGS = {
  bowlEmpty: [
    '..LLLLL..',
    '.LhnnnnL.',
    'LnNNNNNnL',
    'LnnnnnnnL',
    'LBBBBBBNL',
    '.LBBBBNL.',
    '..LLLLL..'
  ],
  bowlFull: [
    '...EEE...',
    '..EaAAE..',
    '.EaAAADE.',
    'LEAAAADEL',
    'LhnnnnnnL',
    'LBBBBBBNL',
    '.LBBBBNL.',
    '..LLLLL..'
  ],
  gift: [
    '.YY.YY.',
    'YgGYGgY',
    '.YYGYY.',
    'XXXYXXX',
    'XrrgrrX',
    'XxxGxxX',
    'XRRGRxX',
    'XRRGRxX',
    'XXXXXXX'
  ],
  suitcase: [
    '...EEE...',
    '..E...E..',
    'EEEEEEEEE',
    'EaaaaaaAE',
    'EAGAAAGDE',
    'EAAAAAADE',
    'EADDDDDDE',
    'EEEEEEEEE'
  ],
  ball: [
    '.JJJJ.',
    'JiIIIJ',
    'JiIIjJ',
    'JIIIjJ',
    'JIjjjJ',
    '.JJJJ.'
  ],
  friend: [
    '..YYY..',
    '.YgGGY.',
    'YgGkGyY',
    'YGGGGGY',
    'YyGGGyY',
    '.YYYYY.',
    '..y.y..'
  ],
  paper: [
    'KKKKKKKK.',
    'KPPPPPPKK',
    'KPkkkkPKq',
    'KPPPPPPKq',
    'KPvvvvPKq',
    'KPPPPPPKq',
    'KPvvvPPKq',
    'KKKKKKKKK'
  ],
  lead: [
    'UU',
    'OU',
    'OU',
    'OU',
    'OU',
    'OU',
    'OU',
    'UU'
  ]
}

// Head things: a crown, a hat, the ice pack for a sick dog, a plaster for an unwell one, the
// ghost's halo and the sleep z. `at` is the top left corner on the 32 by 30 dog grid.
export const HEAD_THINGS = {
  crown: {
    at: [12, 0],
    rows: [
      'Y..YY..Y',
      'YgYgGYGY',
      'YGGRGGyY',
      'YyyyyyyY'
    ]
  },
  hat: {
    at: [10, 0],
    rows: [
      '....ZZZZ....',
      '...ZffHHZ...',
      '..ZfHHHHVZ..',
      'ZZZZZZZZZZZZ',
      'ZVVVVVVVVVVZ'
    ]
  },
  icePack: {
    at: [11, 0],
    rows: [
      '....XX....',
      '..LLRRLL..',
      '.LnnnBBBL.',
      'LnBBBBBBNL',
      '.LLLLLLLL.'
    ]
  },
  plaster: {
    at: [16, 4],
    rows: [
      '.KKKKK.',
      'KWWCWWK',
      '.KKKKK.'
    ]
  },
  halo: {
    at: [10, 0],
    rows: [
      '...gggggg...',
      '.gG......Gg.',
      '...GGGGGG...'
    ]
  },
  glasses: {
    at: [7, 8],
    rows: [
      '.kkkk........kkkk.',
      'k....kkkkkkkk....k',
      'k....k......k....k',
      'k....k......k....k',
      '.kkkk........kkkk.'
    ]
  }
}

// A well-known coin's own hat, worn in place of the plain hat (pet/lib/famous.js). `knit` is
// dogwifhat's: a pink knitted beanie with a ribbed cuff.
export const BRAND_HATS = {
  knit: {
    at: [10, -1],
    rows: [
      '....mmmm....',
      '..mmpppptm..',
      '.mphpppppptm',
      'mppppppppptm',
      'mptptptptptm',
      'mmmmmmmmmmmm'
    ]
  }
}

export const Z_BIG = ['zzzzz', '...z.', '..z..', '.z...', 'zzzzz']
export const Z_SMALL = ['zzzz', '..z.', '.z..', 'zzzz']

export const HEART = ['RR.RR', 'RrRRR', 'RRRRx', '.RRx.', '..x..']

// What the dog eats, by meal size: a bone that is longer for a bigger meal. The dog holds it
// sideways in its mouth.
export const BITES = {
  crumb: [
    '.KK....KK.',
    'KWWKKKKWWK',
    '.KWWWWWWK.',
    '.KWWWWWWK.',
    'KWWKKKKWWK',
    '.KK....KK.'
  ],
  snack: [
    '.KK......KK.',
    'KWWKKKKKKWWK',
    '.KWWWWWWWWK.',
    '.KWWWWWWWWK.',
    'KWWKKKKKKWWK',
    '.KK......KK.'
  ],
  meal: [
    '.KKK......KKK.',
    'KWWWKKKKKKWWWK',
    '.KWWWWWWWWWWK.',
    '.KWWWWWWWWWWK.',
    'KWWWKKKKKKWWWK',
    '.KKK......KKK.'
  ]
}

// Bits that fly off the bone while the dog chews, in the air beside its chin.
export const CHEW_CRUMBS = [[7, 16, 'W'], [6, 18, 'W'], [24, 17, 'W']]

export const BONE = BITES.meal

// What the plain pet eats: a choc chip cookie with a bite out of it, bigger for a bigger meal.
export const COOKIES = {
  crumb: [
    '.EEE..',
    'EaaAE.',
    'EaAkAE',
    'EAAADE',
    '.EDDE.',
    '..EE..'
  ],
  snack: [
    '..EEE...',
    '.EaaAE..',
    'EaAkAAEE',
    'EaAAAAAE',
    'EAAkAAAE',
    'EAAAAkDE',
    '.EAADDE.',
    '..EEEE..'
  ],
  meal: [
    '..EEEE....',
    '.EaaAAE...',
    'EaAkAAAEE.',
    'EaAAAAAAAE',
    'EAAAAkAAAE',
    'EAkAAAAADE',
    'EAAAAAkADE',
    '.EAAAADDE.',
    '..EDDDDE..',
    '...EEEE...'
  ]
}

// The leash, from the post on the floor to the collar.
export const LEAD = {
  at: [2, 19],
  rows: [
    '.......xx',
    '.....xx..',
    '....x....',
    '...x.....',
    '.xx......'
  ]
}

export const COLLAR = 'XRRRRRRRRRRX'

// The chain from the ball to a cuff on the front leg, on the scene grid.
export const CHAIN = {
  at: [6, 26],
  rows: [
    '......JiiiJ',
    '......i....',
    '.....J.....',
    '.iJiJ......'
  ]
}

// A treat, the free kind: a star biscuit, warm cream with pink icing and two sprinkles, lit from
// the top left. Every hand-drawn pet eats the same one, so it never looks like a paid meal.
export const TREAT = [
  '....Y....',
  '...YwY...',
  '.YYwwcYY.',
  'YwwppnccY',
  '.YwpwpcY.',
  '..YptpY..',
  '.YwcYcyY.',
  'YcyY.YcyY',
  '.YY...YY.'
]

// The common pickup on a walk: a small gold twinkle.
export const CRUMB = [
  '..g..',
  '..G..',
  'gGhGg',
  '..G..',
  '..g..'
]

// What a pet must not jump into on a walk: a red bramble burr, spiky all round.
export const THORN = [
  'X..XX..X',
  '.XXrRXX.',
  'XrRRRRxX',
  'XRRRRxxX',
  '.XXRxXX.',
  'X..XX..X'
]
