// What a token is, read from its Coingecko name, symbol, description and categories, so the pet
// can look like it: a dog coin is a dog, a frog coin is a frog.
//
// A wrong animal is worse than none, so this only says yes when the name says it plainly. The
// name and symbol decide first. Description and categories are read only when those say nothing,
// so a pet never turns from one animal into another when its token info arrives later.

export const SPECIES = [
  'dog',
  'cat',
  'frog',
  'bear',
  'panda',
  'monkey',
  'penguin',
  'bird',
  'fish',
  'pig',
  'bunny',
  'fox',
  'dragon',
  'bull',
  'robot',
  'alien'
]

export const ITEMS = ['hat', 'crown', 'glasses']

export const NO_KIND = { species: null, items: [] }

// Tickers that are an animal even though the name does not say so.
const TICKERS = {
  WIF: { species: 'dog', items: ['hat'] },
  BONK: { species: 'dog' },
  SHIB: { species: 'dog' },
  FLOKI: { species: 'dog' },
  MYRO: { species: 'dog' },
  SAMO: { species: 'dog' },
  NEIRO: { species: 'dog' },
  POPCAT: { species: 'cat' },
  MEW: { species: 'cat' },
  MOG: { species: 'cat' },
  MICHI: { species: 'cat' },
  TOSHI: { species: 'cat' },
  CWIF: { species: 'cat', items: ['hat'] },
  PEPE: { species: 'frog' },
  APU: { species: 'frog' },
  PENGU: { species: 'penguin' },
  PONKE: { species: 'monkey' },
  APE: { species: 'monkey' },
  MUMU: { species: 'bull' }
}

// Stablecoins and big project coins never get an animal, whatever their name says.
const PLAIN_TICKERS = new Set([
  'USDC',
  'USDT',
  'PYUSD',
  'USDS',
  'USDE',
  'USD1',
  'FDUSD',
  'DAI',
  'EURC',
  'SOL',
  'WSOL',
  'MSOL',
  'JITOSOL',
  'BSOL',
  'JUP',
  'JLP',
  'JTO',
  'PYTH',
  'RAY',
  'ORCA',
  'BTC',
  'WBTC',
  'CBBTC',
  'ETH',
  'WETH',
  'RENDER',
  'HNT',
  'DRIFT',
  'KMNO',
  'TNSR',
  'MNDE'
])

const PLAIN_NAME = /\b(usd|stablecoin|wrapped|staked|bridged|wormhole)\b/

// One row per animal: the words that name it. A phrase in `unless` means the name is about
// something else, like a bear market.
const SPECIES_WORDS = [
  {
    species: 'dog',
    words: [
      'dog', 'doge', 'doggo', 'doggy', 'puppy', 'pup', 'pupper', 'shiba', 'inu', 'corgi',
      'hound', 'pug', 'poodle', 'husky', 'beagle', 'terrier', 'chihuahua', 'dachshund',
      'bulldog', 'samoyed', 'kabosu', 'cheems', 'akita'
    ],
    unless: ['hot dog']
  },
  {
    species: 'cat',
    words: [
      'cat', 'kitty', 'kitten', 'kitties', 'meow', 'neko', 'mew', 'michi', 'tabby', 'catto',
      'maneki', 'nyan'
    ]
  },
  { species: 'frog', words: ['frog', 'froggy', 'toad', 'pepe', 'kermit', 'apu', 'ribbit'] },
  {
    species: 'bear',
    words: ['bear', 'teddy', 'grizzly'],
    unless: ['bear market', 'bear run', 'bear trap']
  },
  { species: 'panda', words: ['panda'] },
  {
    species: 'monkey',
    words: ['monkey', 'monke', 'monkee', 'chimp', 'gorilla', 'baboon', 'orangutan', 'bored ape']
  },
  { species: 'penguin', words: ['penguin', 'pengu', 'pingu', 'noot'] },
  {
    species: 'bird',
    words: [
      'bird', 'birb', 'birdie', 'parrot', 'owl', 'pigeon', 'duck', 'chick', 'chicken', 'hen',
      'rooster', 'crow', 'raven', 'eagle', 'hawk', 'robin', 'sparrow', 'toucan', 'flamingo',
      'goose', 'duckling'
    ]
  },
  {
    species: 'fish',
    words: [
      'fish', 'fishy', 'goldfish', 'koi', 'tuna', 'salmon', 'guppy', 'carp', 'catfish',
      'dogfish', 'pufferfish', 'blowfish', 'clownfish', 'swordfish'
    ]
  },
  { species: 'pig', words: ['pig', 'piggy', 'piglet', 'hog', 'boar', 'swine', 'oink'] },
  { species: 'bunny', words: ['bunny', 'rabbit', 'bunnies', 'hare'] },
  { species: 'fox', words: ['fox', 'foxy', 'kitsune', 'fennec'] },
  { species: 'dragon', words: ['dragon', 'wyvern'] },
  {
    species: 'bull',
    words: ['bull', 'bison', 'buffalo', 'cow'],
    unless: ['bull market', 'bull run', 'bull trap']
  },
  {
    species: 'robot',
    words: ['robot', 'robo', 'bot', 'droid', 'android', 'cyborg', 'mecha', 'automaton']
  },
  { species: 'alien', words: ['alien', 'ufo', 'martian', 'extraterrestrial'] }
]

const ITEM_WORDS = [
  { item: 'hat', words: ['hat', 'beanie', 'tophat', 'sombrero', 'fedora'] },
  { item: 'crown', words: ['crown', 'king', 'queen', 'royal'] },
  { item: 'glasses', words: ['glasses', 'specs', 'sunglasses', 'shades', 'nerd'] }
]

// Memecoin names glue words together: popcat, babydoge, catcoin, dogwifhat. A glued word only
// counts when the rest of it is one of these, so catalyst, avocato and bullish stay plain.
const PREFIXES = [
  'pop', 'baby', 'mini', 'lil', 'little', 'big', 'fat', 'chad', 'giga', 'based', 'sad', 'mad',
  'happy', 'angry', 'grumpy', 'smol', 'cool', 'cute', 'super', 'mega', 'king', 'sir', 'mr',
  'space', 'moon', 'sol', 'cyber', 'pixel', 'bit', 'meme', 'magic', 'golden', 'rich', 'wild',
  'the', 'my', 'real', 'og', 'punk', 'degen', 'ninja', 'tiny', 'fluffy', 'chill'
]

const SUFFIXES = ['coin', 'inu', 'ai', 'dao', 'verse', 'land', 'world', 'club', 'army', 'cash']

// "dog wif hat": the animal before, the item after.
const WITH_WORDS = ['wif', 'with']

const pluralsOf = (word) => [word, `${ word }s`, `${ word }es`]

const SPECIES_BY_WORD = new Map(SPECIES_WORDS.flatMap((row) => {
  return row.words.flatMap((word) => pluralsOf(word).map((form) => [form, row]))
}))

const ITEM_BY_WORD = new Map(ITEM_WORDS.flatMap((row) => {
  return row.words.flatMap((word) => pluralsOf(word).map((form) => [form, row.item]))
}))

// "PopCat" and "dog-wif_hat" both become separate lowercase words.
const wordsOf = (text) => String(text ?? '')
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .toLowerCase()
  .split(/[^a-z]+/)
  .filter(Boolean)

const isPlain = ({ name, symbol }) => {
  const ticker = String(symbol ?? '').replace(/^\$/, '').toUpperCase()

  return PLAIN_TICKERS.has(ticker) || PLAIN_NAME.test(String(name ?? '').toLowerCase())
}

const gluedPart = (word, table) => {
  const afterPrefix = (part) => word.startsWith(part) && word.slice(part.length)
  const beforeSuffix = (part) => word.endsWith(part) && word.slice(0, -part.length)

  const rests = [
    ...PREFIXES.map(afterPrefix),
    ...SUFFIXES.map(beforeSuffix)
  ]

  const isKnown = (part) => part && table.has(part)
  const rest = rests.find(isKnown)

  return rest
    ? table.get(rest)
    : null
}

// "dogwifhat" splits into the animal word "dog" and the item word "hat".
const withParts = (word) => {
  const glue = WITH_WORDS.find((part) => word.indexOf(part) > 0)
  if (!glue) return null

  const at = word.indexOf(glue)

  return { before: word.slice(0, at), after: word.slice(at + glue.length) }
}

const lookUp = (word, table) => table.get(word) ?? gluedPart(word, table)

const speciesRowOf = (word) => {
  const row = lookUp(word, SPECIES_BY_WORD)
  if (row) return row

  const parts = withParts(word)

  return parts
    ? lookUp(parts.before, SPECIES_BY_WORD)
    : null
}

const itemOf = (word) => {
  const item = lookUp(word, ITEM_BY_WORD)
  if (item) return item

  const parts = withParts(word)

  return parts
    ? lookUp(parts.after, ITEM_BY_WORD)
    : null
}

const phrasesOf = (words) => {
  const pairs = words.slice(1).map((word, index) => `${ words[index] } ${ word }`)

  return new Set([...words, ...pairs])
}

const isRuledOut = (row, phrases) => (row.unless ?? []).some((phrase) => phrases.has(phrase))

// The first animal the words name, in reading order. Two-word names like "bored ape" count too.
const speciesInWords = (words) => {
  const phrases = phrasesOf(words)
  const candidates = [...phrases].map((phrase) => {
    const row = phrase.includes(' ') ? SPECIES_BY_WORD.get(phrase) : speciesRowOf(phrase)

    return row && !isRuledOut(row, phrases) ? row.species : null
  })

  return candidates.find(Boolean) ?? null
}

const itemsInWords = (words) => words.map(itemOf).filter(Boolean)

const tickerOf = (symbol) => TICKERS[String(symbol ?? '').replace(/^\$/, '').toUpperCase()]

// The one animal a list of hints agrees on. Two different animals mean the hints are unsure.
const onlyOne = (found) => {
  const unique = [...new Set(found.filter(Boolean))]

  return unique.length === 1
    ? unique[0]
    : null
}

const categorySpecies = (category) => {
  const words = wordsOf(category).filter((word) => word !== 'themed')
  if (words.length !== 1) return null

  return SPECIES_BY_WORD.get(words[0])?.species ?? null
}

// Only plain statements count: "a dog-themed memecoin", "Toad is a frog".
const descriptionSpecies = (description) => {
  const text = String(description ?? '').toLowerCase()

  const isSaid = (word) => {
    const themed = new RegExp(`\\b${ word }[- ](themed|inspired)\\b`)
    const plainly = new RegExp(`\\bis an? ${ word }\\b`)

    return themed.test(text) || plainly.test(text)
  }

  const isAbout = (row) => {
    const ruledOut = (row.unless ?? []).some((phrase) => text.includes(phrase))

    return !ruledOut && row.words.some(isSaid)
  }

  const found = SPECIES_WORDS.filter(isAbout).map((row) => row.species)

  return onlyOne(found)
}

const fallbackSpecies = ({ description, categories }) => {
  const list = Array.isArray(categories) ? categories : []
  const fromCategories = onlyOne(list.map(categorySpecies))

  return fromCategories ?? descriptionSpecies(description)
}

/**
 * @param {Object} token
 * @param {string|null} [token.name]
 * @param {string|null} [token.symbol]
 * @param {string|null} [token.description]
 * @param {string[]} [token.categories]
 * @returns {{ species: string|null, items: string[] }}
 */
export const kindOf = (token = {}) => {
  const { name, symbol } = token ?? {}
  if (isPlain({ name, symbol })) return NO_KIND

  const ticker = tickerOf(symbol)
  const nameWords = wordsOf(name)
  const symbolWords = wordsOf(symbol)
  const fromNames = speciesInWords(nameWords) ?? speciesInWords(symbolWords)
  const species = ticker?.species ?? fromNames ?? fallbackSpecies(token ?? {})
  const items = [
    ...(ticker?.items ?? []),
    ...itemsInWords([...nameWords, ...symbolWords])
  ]

  if (!species && items.length === 0) return NO_KIND

  return { species, items: ITEMS.filter((item) => items.includes(item)) }
}
