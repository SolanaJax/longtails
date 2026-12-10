import { LOGO_PIXELS } from '@/app/lab/pixel/logos'
import { samplePet } from '@/app/lab/samples'

// The states the hero lab shows for every hand-drawn creature. Plain JS, no JSX, so tests can
// use the same list.

export const BONK = ['#f19002', '#fbe3b0', '#3c2412']

export const dog = ({ palette = BONK, items = [], ...options } = {}) => ({
  ...samplePet({ seed: 3, palette: 'bonk', ...options }),
  palette,
  kind: { species: 'dog', items }
})

// The plain pet (a token with no animal) in five looks: real logos on their own colours, and
// one with no logo that keeps the cream coin.
export const PLAIN_LOOKS = [
  { name: 'USDC blue', palette: ['#2775ca', '#ffffff'], logo: LOGO_PIXELS.usdc },
  { name: 'JUP green', palette: ['#c7f284', '#101626'], logo: LOGO_PIXELS.jup },
  { name: 'PYTH purple', palette: ['#7142cf', '#e6dafe'], logo: LOGO_PIXELS.pyth },
  { name: 'SOL on orange', palette: BONK, logo: LOGO_PIXELS.sol },
  { name: 'No logo', palette: ['#e8538f', '#ffffff'], logo: null }
]

export const plainOf = ({ palette, logo }) => ({ items = [], ...options } = {}) => ({
  ...samplePet({ seed: 5, palette: 'bonk', ...options }),
  palette,
  logoPixels: logo,
  kind: { species: null, items }
})

// Twenty plain pets with their own seeds, colours and pixel logos (no logo picture, so the coins
// differ too): each seed picks its own ears, tail and marking.
const CROWD_PALETTES = [
  ['#2775ca', '#ffffff'],
  ['#c7f284', '#101626'],
  ['#7142cf', '#e6dafe'],
  ['#f19002', '#fbe3b0'],
  ['#e8538f', '#ffffff'],
  ['#14f195', '#101010'],
  ['#9945ff', '#14f195'],
  ['#ffd84d', '#1d2357'],
  ['#ff6b35', '#2b1a1f'],
  ['#3ac6d8', '#0b2b33'],
  ['#c23b3b', '#fff1d6'],
  ['#8b5a2b', '#f6e3c5'],
  ['#5fb37b', '#183824'],
  ['#b0a6c4', '#efeaf7'],
  ['#111111', '#ffffff'],
  ['#f79ac0', '#2d0a18'],
  ['#4f6bed', '#ffffff'],
  ['#e3c16f', '#3c2412'],
  ['#2fbf71', '#ffffff'],
  ['#ff4d6d', '#ffffff']
]

const CROWD_LOGOS = [
  LOGO_PIXELS.usdc,
  LOGO_PIXELS.jup,
  LOGO_PIXELS.pyth,
  LOGO_PIXELS.sol,
  null,
  LOGO_PIXELS.mew
]

const CROWD_MOODS = ['happy', 'calm', 'ecstatic', 'happy', 'calm']

export const PLAIN_CROWD = CROWD_PALETTES.map((palette, index) => {
  const logo = CROWD_LOGOS[index % CROWD_LOGOS.length]
  const mood = CROWD_MOODS[index % CROWD_MOODS.length]
  const name = `crowd-${ index }`

  const pet = plainOf({ palette, logo })({ seed: name, mood })

  return { name, pet: { ...pet, imageUrl: null } }
})

const appetite = (level) => ({ level, reason: '' })

// Each state: a name, the pet, and the props PetArt takes. `make` builds the pet for one
// creature from samplePet options plus `palette` and `items`.
export const statesOf = (make) => [
  { name: 'ecstatic', pet: make({ mood: 'ecstatic' }) },
  { name: 'happy', pet: make({ mood: 'happy' }) },
  { name: 'calm', pet: make({ mood: 'calm' }) },
  { name: 'worried', pet: make({ mood: 'worried' }) },
  { name: 'sad', pet: make({ mood: 'sad' }) },
  { name: 'devastated', pet: make({ mood: 'devastated' }) },
  { name: 'asleep', pet: make({ conditions: ['asleep'] }) },
  { name: 'nervous', pet: make({ mood: 'worried', conditions: ['nervous'] }) },
  { name: 'sulking', pet: make({ mood: 'sad' }), props: { sulking: true } },
  { name: 'petted', pet: make({ mood: 'happy' }), props: { reacting: true } },
  { name: 'hungry', pet: make({ mood: 'sad', appetite: appetite('hungry') }) },
  { name: 'sick', pet: make({ mood: 'sad', appetite: appetite('sick') }) },
  { name: 'full', pet: make({ mood: 'happy', appetite: appetite('full') }) },
  { name: 'eat $1', pet: make({ appetite: appetite('peckish') }), props: { meal: 'crumb' } },
  { name: 'eat $5', pet: make({ appetite: appetite('peckish') }), props: { meal: 'snack' } },
  { name: 'eat $20', pet: make({ appetite: appetite('peckish') }), props: { meal: 'meal' } },
  { name: 'unwell', pet: make({ health: 20 }) },
  { name: 'thin', pet: make({ conditions: ['thin'] }) },
  { name: 'egg', pet: make({ stage: 'egg' }) },
  { name: 'baby', pet: make({ stage: 'baby', mood: 'happy' }) },
  { name: 'kid', pet: make({ stage: 'kid', mood: 'happy' }) },
  { name: 'adult', pet: make({ mood: 'happy' }) },
  { name: 'elder', pet: make({ stage: 'elder' }) },
  { name: 'ghost', pet: make({ stage: 'ghost' }) },
  { name: 'hat', pet: make({ mood: 'happy', items: ['hat'] }) },
  { name: 'crown', pet: make({ mood: 'happy', items: ['crown'] }) },
  { name: 'glasses', pet: make({ items: ['glasses'] }) },
  { name: 'gift', pet: make({ mood: 'happy' }), props: { gift: true } },
  { name: 'packing', pet: make({ mood: 'worried', conditions: ['packing'] }) },
  { name: 'stuck', pet: make({ conditions: ['stuck'] }) },
  { name: 'leash', pet: make({ conditions: ['leash'] }) },
  { name: 'news', pet: make({ mood: 'happy', conditions: ['news'] }) },
  { name: 'crowd', pet: make({ mood: 'ecstatic', conditions: ['crowd'] }) },
  {
    name: 'everything',
    pet: make({
      mood: 'devastated',
      health: 15,
      items: ['crown', 'glasses'],
      conditions: ['asleep', 'thin', 'packing', 'stuck', 'news', 'crowd', 'leash'],
      appetite: appetite('sick')
    })
  }
]

export const HERO_STATES = statesOf(dog)
