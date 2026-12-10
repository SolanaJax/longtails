// One 12 by 12 pixel icon per school lesson, in the pets' legend (hero/sprite.js) and fixed
// colours. Each has its own shape so it still reads greyed out on a locked lesson. LessonIcon in
// Icons.js draws them; this file has no JSX so tests and plain code can read the rows.
export const LESSON_ICONS = {
  // A balance scale with gold on both pans.
  average: [
    '.....JJ.....',
    '....JiiJ....',
    'JJJJJiiJJJJJ',
    'JiiiiiIIIIjJ',
    'JJJJJIjJJJJJ',
    '..J..Ij..J..',
    '..J..Ij..J..',
    'JggGJIjJggGJ',
    '.JJJ.Ij.JJJ.',
    '....JIjJ....',
    '..JJiIIjJJ..',
    '..JJJJJJJJ..'
  ],

  // A price line that dips, bounces and falls into an arrow.
  dips: [
    '............',
    '............',
    '.X...X......',
    'XRX.XRX.....',
    'XxRXRxRX..X.',
    '.XxRxXxRXXRX',
    '..XxX.XxXRRX',
    '...X...XRRxX',
    '......XRRRxX',
    '.....XRxxxxX',
    '......XXXXX.',
    '............'
  ],

  // A calendar page with a day ticked off.
  plans: [
    '..JJ....JJ..',
    'XXJJXXXXJJXX',
    'XrRRRRRRRRxX',
    'XxxxxxxxxxxX',
    'vPPPPPPPPPqv',
    'vPvPvPvPPLqv',
    'vPPPPPPPLBqv',
    'vPvPvPPLBLqv',
    'vPPPLPLBLPqv',
    'vPvPBLBLPPqv',
    'vqqqqLLqqqqv',
    'vvvvvvvvvvvv'
  ],

  // A smiling face.
  mood: [
    '...YYYYYY...',
    '..YggGGGGY..',
    '.YggGGGGGyY.',
    'YgGGGGGGGGyY',
    'YGGkGGGGkGyY',
    'YGGkGGGGkGyY',
    'YGpGGGGGGpyY',
    'YGGkGGGGkyyY',
    '.YGGkkkkGyY.',
    '.YyGGGGGyyY.',
    '..YyyyyyyY..',
    '...YYYYYY...'
  ],

  // A lightning bolt.
  energy: [
    '......LLLLL.',
    '.....LhnnL..',
    '....LnnBL...',
    '...LnnBL....',
    '..LnnBLLLL..',
    '.LnnBBBBBL..',
    '.LLLLLnBL...',
    '.....LnBL...',
    '....LnBL....',
    '....LBL.....',
    '...LBL......',
    '...LL.......'
  ],

  // A small coin in front of a big one.
  size: [
    '............',
    '............',
    '............',
    '.....YYYYY..',
    '....YgggGGY.',
    '...YggGGGGyY',
    '...YgGGyGGyY',
    '.YYYGGGyGGyY',
    'YggGYGGyGGyY',
    'YgGyYGGGGyyY',
    'YGyyYyyyyyY.',
    '.YYY.YYYYY..'
  ],

  // A water drop.
  pools: [
    '.....LL.....',
    '.....LL.....',
    '....LnnL....',
    '....LnBL....',
    '...LnnBBL...',
    '..LnhnBBBL..',
    '..LnnBBBBL..',
    '.LnhnBBBBNL.',
    '.LnnBBBBBNL.',
    '.LnBBBBBNNL.',
    '..LNNNNNNL..',
    '...LLLLLL...'
  ],

  // Three people: two behind, one in front.
  holders: [
    '............',
    '............',
    '..LL....XX..',
    '.LnBL..XrRX.',
    '.LBNLYYXRxX.',
    '..LLYgGYXX..',
    '.LLLYGyYXXX.',
    'LnBBNYYrRRxX',
    'LLLYYYYYYXXX',
    '..YgGGGyyY..',
    '..YGGGyyyY..',
    '..YYYYYYYY..'
  ],

  // A key.
  keys: [
    '............',
    '............',
    '.YYYY.......',
    'YggGGY......',
    'Yg..GYYYYYYY',
    'YG..GGGGGGGY',
    'YGGGyYYYGYGY',
    '.YYYY..YyYYY',
    '.......YyY..',
    '.......YYY..',
    '............',
    '............'
  ],

  // Scissors.
  trims: [
    'J..........J',
    'iJ........Ji',
    'IiJ......JiI',
    '.IiJ....JiI.',
    '..IiJ..JiI..',
    '...IiJJiI...',
    '....JIjJ....',
    '.XXXX..XXXX.',
    'XrRRX..XRRrX',
    'XR.xX..Xx.RX',
    'XRxxX..XxxRX',
    '.XXX....XXX.'
  ],

  // A pie with one huge slice, the small one pulled out.
  tooBig: [
    '..kkk.......',
    '.kGGk.kkk...',
    'kgGGk.krRkk.',
    'kGGGk.krRRk.',
    'kkkkk.kRRRRk',
    '......kRRRRk',
    '.kkkkkkRRRRk',
    '.kRRRRRRRRxk',
    '.kRRRRRRRRxk',
    '..kRRRRRRxk.',
    '..kkxxxxxkk.',
    '....kkkkk...'
  ],

  // A small ghost.
  ghosts: [
    '...JJJJJJ...',
    '..JhMMMMMJ..',
    '.JhMMMMMMiJ.',
    '.JMMkMMkMiJ.',
    '.JMMkMMkMiJ.',
    '.JMMMMMMMiJ.',
    '.JMMMkkMMiJ.',
    '.JMMMMMMMiJ.',
    '.JMMMMMMiiJ.',
    '.JMiMMiMMiJ.',
    '.JiJiiJiiJJ.',
    '.J.J..J..J..'
  ],

  // A green arrow that falls, then climbs back up.
  comebacks: [
    '............',
    '............',
    '............',
    '.k....kkkkk.',
    'kQk..kQQQQFk',
    'kFQk..kQQQFk',
    '.kFQk.kQQQFk',
    '..kFQkQFkQFk',
    '...kFQFk.kFk',
    '....kFk...k.',
    '.....k......',
    '............'
  ],

  // A playground swing: a wooden frame, two ropes, a red seat.
  swings: [
    '.EEEEEEEEEE.',
    'EaOOOOOOOOUE',
    'EOEEEEEEEEUE',
    'EOE.j..j.EUE',
    'EOE.j..j.EUE',
    'EOE.j..j.EUE',
    'EOE.XXXX.EUE',
    'EOE.XrRX.EUE',
    'EOE.XXXX.EUE',
    'EOE......EUE',
    'EOE......EUE',
    'EEE......EEE'
  ],

  // A small rocket.
  chasing: [
    '.....XX.....',
    '....XrRX....',
    '...XrRRxX...',
    '...JPPPqJ...',
    '...JPnBqJ...',
    '...JPBNqJ...',
    '...JPPPqJ...',
    '..XJPPPqJX..',
    '.XRJPPPqJxX.',
    '.XXJJJJJJXX.',
    '....YGgY....',
    '.....YY.....'
  ],

  // A banana peel, its two sides flopped open.
  slippage: [
    '.....EE.....',
    '.....YE.....',
    '....YgGY....',
    '....YGyY....',
    '...YgGGyY...',
    '..YYwwwcYY..',
    '.YgYYwcYYyY.',
    'YgGY.YY.YGyY',
    'YGGY....YGyY',
    'YGyY....YyyY',
    '.YY......YY.',
    '............'
  ],

  // A toll gate: a post, a striped barrier and a coin to pay.
  fees: [
    '.......YYY..',
    '......YgGyY.',
    '.JJJ..YGGyY.',
    'JiIjJ..YYY..',
    'JIIjXXXXXXX.',
    'JIIjPPRRPPRX',
    'JIIjqqxxqqxX',
    'JIIjXXXXXXX.',
    'JIIjJ.......',
    'JIIjJ.......',
    'JJIjJJ......',
    'JJJJJJ......'
  ],

  // An egg with a sparkle.
  newCoins: [
    '.........g..',
    '....KKKKgGg.',
    '...KWWWCKg..',
    '..KWhWWWCK..',
    '..KWWWWWCK..',
    '.KWWWWWWWCK.',
    '.KWWGWWWWCK.',
    '.KWWWWWGWCK.',
    '.KWWWWWWCCK.',
    '..KWWWWCCK..',
    '...KCCCCK...',
    '....KKKK....'
  ],

  // Two coins under one green arrow, both going the same way.
  together: [
    '.......kk...',
    'kkkkkkkkQk..',
    'kQQQQQQQQQk.',
    'kFFFFFFFFFFk',
    'kkkkkkkkFk..',
    '.......kk...',
    '.YYYY..YYYY.',
    'YggGGYYggGGY',
    'YgGGyYYgGGyY',
    'YGGGyYYGGGyY',
    'YGyyyYYGyyyY',
    '.YYYY..YYYY.'
  ],

  // A coin with a 1 on it, resting on a spirit level.
  stablecoins: [
    '....YYYY....',
    '...YggyGY...',
    '..YgGyyGyY..',
    '..YGGGyGyY..',
    '..YGGGyGyY..',
    '..YGGyyyyY..',
    '...YyyyyY...',
    '....YYYY....',
    'JJJJJJJJJJJJ',
    'JiiiJQQJiiiJ',
    'JIIjJFFJIIjJ',
    'JJJJJJJJJJJJ'
  ],

  // An hourglass, most of its sand already run down.
  time: [
    'EEEEEEEEEEEE',
    'EaOOOOOOOOUE',
    '.EEEEEEEEEE.',
    '..LnnnnnnL..',
    '...LnGGnL...',
    '....LGGL....',
    '....LGGL....',
    '...LnGGnL...',
    '..LnGGGGGL..',
    '.EEEEEEEEEE.',
    'EaOOOOOOOOUE',
    'EEEEEEEEEEEE'
  ]
}

export const LESSON_ICON_KEYS = Object.keys(LESSON_ICONS)
