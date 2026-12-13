import { HEAD_WEARS } from '@/app/components/pet/wear'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { actorOf } from '@/app/components/pet/sprite/scene'
import { FAMOUS_MINTS } from '@/app/components/pet/lib/famous'

export const OUTFITS = [...HEAD_WEARS, 'shades', 'glasses', 'scarf', 'collar', 'leash']

const FAMOUS_NAMES = [
  'SOL', 'USDC', 'JitoSOL', 'JUP', 'JTO', 'PYTH', 'RAY', 'ORCA',
  'BONK', 'WIF', 'TRUMP', 'FARTCOIN', 'PENGU', 'POPCAT', 'PUMP'
]

const PALETTES = {
  USDC: ['#2775ca', '#ffffff'],
  JitoSOL: ['#0eae78', '#d2f745'],
  JTO: ['#333333', '#ffffff'],
  TRUMP: ['#ce9545', '#462514'],
  PENGU: ['#4682b4', '#faf3dd'],
  POPCAT: ['#bc8062', '#fdf9f9'],
  WIF: ['#d49872', '#ffbeda']
}

export const FAMOUS = FAMOUS_MINTS.map((address, i) => {
  const symbol = FAMOUS_NAMES[i]
  const state = { ...stateOf('plain', COINS[0]), symbol, address, palette: PALETTES[symbol] }

  return { label: symbol, actor: actorOf({ state }) }
})

const MODES = {
  Life: ['baby', 'toddle', 'kid', 'adult', 'elder', 'sleep', 'icon', 'turn'],
  Mood: ['calm', 'happy', 'ecstatic', 'worried', 'sad', 'devastated'],
  Care: ['crumb', 'snack', 'meal', 'treat', 'pat', 'sulk', 'gift', 'hungry', 'peckish', 'full'],
  Health: [
    'thin', 'sick', 'meh', 'unwell', 'nervous', 'crowd', 'leash', 'packing', 'stuck', 'news'
  ],
  Game: ['walk', 'run', 'takeoff', 'air', 'land']
}

const propsFor = (mode) => {
  if (MODES.Mood.includes(mode)) return { mood: mode }
  if (['baby', 'kid', 'elder'].includes(mode)) return { stage: mode }
  if (['hungry', 'sick', 'peckish', 'full'].includes(mode)) return { appetite: { level: mode } }
  if (['meh', 'unwell'].includes(mode)) return { health: mode === 'meh' ? 50 : 23 }
  if (mode === 'sleep') return { conditions: ['asleep'] }
  if (MODES.Health.includes(mode)) return { conditions: [mode] }

  return {}
}

export const sampleOf = (kind, coin, mode, wear) => {
  const state = { ...stateOf(kind, coin), ...propsFor(mode) }
  const moving = MODES.Game.includes(mode) || ['toddle', 'turn'].includes(mode)
  const meal = ['crumb', 'snack', 'meal', 'treat'].includes(mode) ? { size: mode } : null
  const size = mode === 'icon' ? 24 : undefined

  return actorOf({
    state, wear, size, meal,
    action: moving ? mode : null,
    reacting: mode === 'pat',
    gift: mode === 'gift',
    sulking: mode === 'sulk'
  })
}

export const groupsOf = (kind, coin, wear) => Object.entries(MODES).map(([name, modes]) => ({
  name,
  samples: modes.map((label) => ({ label, actor: sampleOf(kind, coin, label, wear) }))
}))
