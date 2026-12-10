import { describe, expect, it } from 'vitest'
import { ITEMS, kindOf, NO_KIND, SPECIES } from '@/app/lib/pet/kind'

// Real coin names and tickers, with the animal a person would draw for them.
const MATCHES = [
  ['dogwifhat', 'WIF', 'dog', ['hat']],
  ['Bonk', 'BONK', 'dog', []],
  ['Shiba Inu', 'SHIB', 'dog', []],
  ['FLOKI', 'FLOKI', 'dog', []],
  ['Dogecoin', 'DOGE', 'dog', []],
  ['Baby Doge Coin', 'BABYDOGE', 'dog', []],
  ['Myro', 'MYRO', 'dog', []],
  ['Samoyedcoin', 'SAMO', 'dog', []],
  ['Neiro', 'NEIRO', 'dog', []],
  ['Kabosu', 'KABOSU', 'dog', []],
  ['Akita Inu', 'AKITA', 'dog', []],
  ['Dog (Bitcoin)', 'DOG', 'dog', []],
  ['Doge King', 'DOGEKING', 'dog', ['crown']],
  ['POPCAT', 'POPCAT', 'cat', []],
  ['cat in a dogs world', 'MEW', 'cat', []],
  ['catwifhat', 'CWIF', 'cat', ['hat']],
  ['Mog Coin', 'MOG', 'cat', []],
  ['michi', 'MICHI', 'cat', []],
  ['Toshi', 'TOSHI', 'cat', []],
  ['Simon\'s Cat', 'CAT', 'cat', []],
  ['Maneki', 'MANEKI', 'cat', []],
  ['Nyan Cat', 'NYAN', 'cat', []],
  ['Fat Cat', 'FATCAT', 'cat', []],
  ['Pepe', 'PEPE', 'frog', []],
  ['Apu Apustaja', 'APU', 'frog', []],
  ['Frog on Sol', 'FROG', 'frog', []],
  ['Pudgy Penguins', 'PENGU', 'penguin', []],
  ['Noot Noot', 'NOOT', 'penguin', []],
  ['Ponke', 'PONKE', 'monkey', []],
  ['ApeCoin', 'APE', 'monkey', []],
  ['Monkey Coin', 'MONKEY', 'monkey', []],
  ['Bored Ape Coin', 'BAC', 'monkey', []],
  ['Teddy Bear', 'TEDDY', 'bear', []],
  ['Panda Swap', 'PANDA', 'panda', []],
  ['Smoking Chicken Fish', 'SCF', 'bird', []],
  ['Pigeon Coin', 'PIGEON', 'bird', []],
  ['Duck AI', 'DUCKAI', 'bird', []],
  ['Koi Finance', 'KOI', 'fish', []],
  ['Catfish', 'CATFISH', 'fish', []],
  ['Piggy Bank', 'PIGGY', 'pig', []],
  ['Bunny Hop', 'BUNNY', 'bunny', []],
  ['Fox Inu', 'FOXINU', 'fox', []],
  ['Kitsune', 'KIT', 'fox', []],
  ['Dragon Coin', 'DRAGON', 'dragon', []],
  ['Mumu the Bull', 'MUMU', 'bull', []],
  ['Bull Coin', 'BULL', 'bull', []],
  ['Robot Warriors', 'ROBO', 'robot', []],
  ['BonkBot', 'BONKBOT', 'robot', []],
  ['UFO Gaming', 'UFO', 'alien', []],
  ['Aliens', 'ALIEN', 'alien', []],
  ['Meme King', 'MKING', null, ['crown']],
  ['Nerd Glasses', 'NERD', null, ['glasses']],
  ['Hat Coin', 'HAT', null, ['hat']]
]

// Names that must stay plain: no animal in them, an animal word used for something else, or a
// big brand or stablecoin.
const REFUSALS = [
  ['Fartcoin', 'FARTCOIN'],
  ['Goatseus Maximus', 'GOAT'],
  ['Peanut the Squirrel', 'PNUT'],
  ['Moo Deng', 'MOODENG'],
  ['OFFICIAL TRUMP', 'TRUMP'],
  ['Wojak', 'WOJAK'],
  ['Book of Meme', 'BOME'],
  ['Gigachad', 'GIGA'],
  ['Chill Guy', 'CHILLGUY'],
  ['ai16z', 'AI16Z'],
  ['Brett', 'BRETT'],
  ['Slerf', 'SLERF'],
  ['Catalyst', 'CTLST'],
  ['Avocato', 'AVO'],
  ['Copycat Finance', 'COPY'],
  ['Paper Hands', 'PAPER'],
  ['Bullish Degen', 'BULLISH'],
  ['Bull Run', 'BULLRUN'],
  ['Bear Market', 'BEARM'],
  ['Hot Dog', 'HOTDOG'],
  ['Dragonfly', 'DFLY'],
  ['Underdog', 'UNDER'],
  ['Apex', 'APEX'],
  ['Scatter', 'SCAT'],
  ['Category Labs', 'CATL'],
  ['Swift', 'SWIFT'],
  ['USD Coin', 'USDC'],
  ['Tether USD', 'USDT'],
  ['PayPal USD', 'PYUSD'],
  ['Wrapped SOL', 'SOL'],
  ['Jupiter', 'JUP'],
  ['Pyth Network', 'PYTH'],
  ['Raydium', 'RAY'],
  ['Orca', 'ORCA'],
  ['Jito', 'JTO'],
  ['Render', 'RENDER'],
  ['Helium', 'HNT'],
  ['Marinade staked SOL', 'MSOL'],
  ['Wrapped Bitcoin (Wormhole)', 'WBTC'],
  ['Dog Dollar USD', 'DOGUSD'],
  ['Bitcoin', 'BTC'],
  ['Kamino', 'KMNO'],
  ['Landwolf', 'WOLF']
]

describe('kindOf', () => {
  it.each(MATCHES)('reads %s (%s) as %s', (name, symbol, species, items) => {
    expect(kindOf({ name, symbol })).toEqual({ species, items })
  })

  it.each(REFUSALS)('leaves %s (%s) plain', (name, symbol) => {
    expect(kindOf({ name, symbol })).toEqual(NO_KIND)
  })

  it('only gives species and items it knows', () => {
    for (const [name, symbol] of MATCHES) {
      const kind = kindOf({ name, symbol })

      expect(kind.species === null || SPECIES.includes(kind.species)).toBe(true)
      expect(kind.items.every((item) => ITEMS.includes(item))).toBe(true)
    }
  })

  it('copes with missing and odd input', () => {
    expect(kindOf()).toEqual(NO_KIND)
    expect(kindOf(null)).toEqual(NO_KIND)
    expect(kindOf({ name: null, symbol: null, categories: null })).toEqual(NO_KIND)
    expect(kindOf({ name: 42, symbol: ['x'] })).toEqual(NO_KIND)
    expect(kindOf({ name: 'Plain', symbol: 'PLN', categories: 'Dog' })).toEqual(NO_KIND)
    expect(kindOf({ name: '$POPCAT', symbol: '$POPCAT' }).species).toBe('cat')
  })
})

describe('kindOf with token info', () => {
  it('uses one clear category when the name says nothing', () => {
    const token = { name: 'Gork', symbol: 'GORK', categories: ['Animal', 'Dog-Themed'] }

    expect(kindOf(token).species).toBe('dog')
  })

  it('refuses categories that name two animals', () => {
    const token = { name: 'Mystery', symbol: 'MYST', categories: ['Cat', 'Dog', 'Animal'] }

    expect(kindOf(token)).toEqual(NO_KIND)
  })

  it('reads a plain statement in the description', () => {
    const token = {
      name: 'Bnk',
      symbol: 'BNK',
      description: 'Bnk is a dog-themed memecoin on Solana.'
    }

    expect(kindOf(token).species).toBe('dog')
    expect(kindOf({ ...token, description: 'Toad is a frog who lives on Solana.' }).species)
      .toBe('frog')
  })

  it('ignores loose mentions in the description', () => {
    const descriptions = [
      'The first catalyst for the bear market recovery.',
      'This is a bull market token for degens.',
      'Born in a dog eat dog world, Fart is here to stay.',
      'A cat and a dog walk into a bar.'
    ]

    for (const description of descriptions) {
      expect(kindOf({ name: 'Plain', symbol: 'PLN', description })).toEqual(NO_KIND)
    }
  })

  it('lets the name win, so a pet never changes animal when its info arrives', () => {
    const quick = kindOf({ name: 'cat in a dogs world', symbol: 'MEW' })
    const full = kindOf({
      name: 'cat in a dogs world',
      symbol: 'MEW',
      description: 'A dog-themed parody.',
      categories: ['Dog', 'Animal']
    })

    expect(full).toEqual(quick)
  })

  it('never reads an animal from AI or pump categories', () => {
    const token = { name: 'Fartcoin', symbol: 'FARTCOIN', categories: ['Pump Fun', 'Ai Agents'] }

    expect(kindOf(token)).toEqual(NO_KIND)
  })
})
