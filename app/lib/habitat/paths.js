import { isSolanaAddress } from '@/app/lib/solana/address'

// Keep the home page independent of the sample data, game rules and share card builders.
export const DEMO_WALLET = 'demo'
export const POPULAR_WALLET = 'popular'
export const VISITED_PREFIX = 'longtails:visited:'
export const GAME_PREFIX = 'longtails:game:'
export const gameKeyOf = (scope) => `${ GAME_PREFIX }${ scope }`

const HABITAT_NAMES = [DEMO_WALLET, POPULAR_WALLET]

const isHabitat = (scope) => HABITAT_NAMES.includes(scope) || isSolanaAddress(scope)

const visitsOf = (storage) => {
  try {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))

    return keys
      .filter((key) => key?.startsWith(VISITED_PREFIX))
      .map((key) => ({ scope: key.slice(VISITED_PREFIX.length), at: Number(storage.getItem(key)) }))
  } catch {
    return []
  }
}

const isPlayed = (storage) => ({ scope, at }) => {
  if (!Number.isFinite(at) || !isHabitat(scope)) return false

  try {
    return storage.getItem(gameKeyOf(scope)) !== null
  } catch {
    return false
  }
}

const newestFirst = (a, b) => b.at - a.at

// A first-time player has no saved habitat. Friend links can still open the sample.
export const savedHabitatOf = (storage) => {
  const last = visitsOf(storage).filter(isPlayed(storage)).sort(newestFirst)[0]

  return last ? `/w/${ last.scope }` : null
}

export const lastHabitatOf = (storage) => savedHabitatOf(storage) ?? `/w/${ DEMO_WALLET }`
