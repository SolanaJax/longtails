import { CONDITIONS, MOODS, STAGES } from '@/app/lib/pet/contract'

// Sample PetState objects for the lab, built from the contract. No market data involved.

export const PALETTES = {
  violet: ['#9945ff', '#14f195', '#101010'],
  bonk: ['#f8a41b', '#fbe3b0', '#3c2412'],
  jupiter: ['#c7f284', '#00bef0', '#13222c'],
  dog: ['#d8a87c', '#f4dfc6', '#7d4a2b'],
  usd: ['#2775ca', '#ffffff'],
  lilac: ['#e6dafe', '#7142cf', '#242235'],
  neon: ['#c200fb', '#3772ff', '#5ac4be'],
  mono: ['#000000', '#ffffff', '#7f7f7f'],
  rose: ['#ff4f8b', '#ffd1e0', '#2d0a18'],
  sea: ['#1fb6a6', '#0e3b43', '#f2c14e']
}

// A stand-in logo: a round badge with the symbol's first letter, as a data URL.
export const logoFor = (symbol, palette) => {
  const [main = '#888888', second = '#ffffff'] = palette || []
  const letter = String(symbol || '?').slice(0, 1).toUpperCase()

  const svg = [
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>`,
    `<circle cx='32' cy='32' r='32' fill='${ main }'/>`,
    `<circle cx='32' cy='32' r='22' fill='none' stroke='${ second }' stroke-width='4'/>`,
    `<text x='32' y='42' font-size='28' font-family='sans-serif' font-weight='700'`,
    ` text-anchor='middle' fill='${ second }'>${ letter }</text>`,
    '</svg>'
  ].join('')

  return `data:image/svg+xml;charset=utf-8,${ encodeURIComponent(svg) }`
}

const NAMES = {
  violet: ['Solana Pal', 'SOLP'],
  bonk: ['Bonkers', 'BONKR'],
  jupiter: ['Jupe', 'JUPE'],
  dog: ['Dog Hat', 'DHAT'],
  usd: ['Steady Coin', 'STDY'],
  lilac: ['Lilac Oracle', 'LILA'],
  neon: ['Neon Ray', 'NRAY'],
  mono: ['Plain Token', 'PLN'],
  rose: ['Rosebud', 'ROSE'],
  sea: ['Sea Shell', 'SHELL']
}

/**
 * @param {Object} options
 * @returns {import('@/app/lib/pet/contract').PetState}
 */
export const samplePet = ({
  seed = 7,
  palette = 'violet',
  stage = 'adult',
  mood = 'calm',
  energy = 50,
  health = 90,
  conditions = [],
  appetite = null,
  logo = true
} = {}) => {
  const colours = PALETTES[palette] || null
  const [name, symbol] = NAMES[palette] || ['Mystery Token', 'MYST']

  return {
    address: `sample-${ seed }-${ palette || 'none' }`,
    name,
    symbol,
    imageUrl: logo && colours ? logoFor(symbol, colours) : null,
    palette: colours,
    seed,
    stage,
    mood,
    energy,
    health,
    conditions,
    appetite,
    vitals: [],
    headline: `${ name } is ${ mood }.`,
    holding: null,
    updatedAt: 0
  }
}

export const LIVING_STAGES = STAGES.filter((stage) => stage !== 'ghost')

export const CONDITION_KEYS = Object.keys(CONDITIONS)

export { MOODS, STAGES, CONDITIONS }

export const BUSY = [
  {
    title: 'Selling off, scared and leashed',
    pet: {
      seed: 11,
      palette: 'bonk',
      mood: 'worried',
      conditions: ['packing', 'nervous', 'leash']
    }
  },
  {
    title: 'Fading pool, bad news, asleep',
    pet: {
      seed: 23,
      palette: 'jupiter',
      mood: 'sad',
      health: 30,
      conditions: ['asleep', 'thin', 'news']
    }
  },
  {
    title: 'Party with friends on a weight',
    pet: {
      seed: 5,
      palette: 'neon',
      mood: 'ecstatic',
      energy: 95,
      conditions: ['crowd', 'stuck', 'news']
    }
  },
  {
    title: 'Everything at once',
    pet: {
      seed: 42,
      palette: 'rose',
      mood: 'devastated',
      health: 15,
      conditions: CONDITION_KEYS
    }
  },
  {
    title: 'Elder with a crowd, packing',
    pet: {
      seed: 8,
      palette: 'sea',
      stage: 'elder',
      mood: 'happy',
      conditions: ['crowd', 'packing', 'leash']
    }
  },
  {
    title: 'Baby, nervous news day',
    pet: {
      seed: 3,
      palette: 'lilac',
      stage: 'baby',
      mood: 'worried',
      conditions: ['news', 'nervous']
    }
  }
]

export const SEED_SHOWCASE = [
  { seed: 1, palette: 'violet' },
  { seed: 2, palette: 'bonk' },
  { seed: 3, palette: 'jupiter' },
  { seed: 4, palette: 'dog' },
  { seed: 5, palette: 'usd' },
  { seed: 6, palette: 'lilac' },
  { seed: 7, palette: 'neon' },
  { seed: 8, palette: 'mono' },
  { seed: 9, palette: 'rose' },
  { seed: 10, palette: 'sea' },
  { seed: 1234, palette: null },
  { seed: 98765, palette: null }
]
