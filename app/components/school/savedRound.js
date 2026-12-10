// A lesson or practice round in play, kept in localStorage: its questions, where it is and its
// misses. Leaving midway, a reload or a new tab picks it up where it was, misses and hearts
// included, so a restart can't wipe a miss. A finished or stopped round is cleared, and so are
// rounds left on an earlier day of the game's clock (clearOldRounds).

const PREFIX = 'longtails:round'

/**
 * One saved round per wallet, lesson and day of the game's clock.
 * @param {{ scope: string, key: string, day: number }} round
 */
export const roundIdOf = ({ scope, key, day }) => `${ PREFIX }:${ scope }:${ key }:${ day }`

const storageOf = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export const readRound = (id) => {
  try {
    const raw = storageOf()?.getItem(id)

    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// Storage full or blocked: the round still plays, it just won't come back after a reload.
export const writeRound = (id, round) => {
  try {
    storageOf()?.setItem(id, JSON.stringify(round))
  } catch {
    return null
  }
}

export const clearRound = (id) => {
  try {
    storageOf()?.removeItem(id)
  } catch {
    return null
  }
}

/**
 * How many times a lesson was started today, kept next to its saved round, so "Try again" after
 * a reload still builds a new round. Returns this start's number (0 for the first) and counts it.
 * @param {{ scope: string, key: string, day: number }} round
 */
export const takeRoundNumber = ({ scope, key, day }) => {
  const id = `${ PREFIX }:${ scope }:${ key }:starts:${ day }`

  try {
    const storage = storageOf()
    const taken = Number(storage?.getItem(id)) || 0
    storage?.setItem(id, String(taken + 1))

    return taken
  } catch {
    return 0
  }
}

const keysOf = (storage) => Array.from({ length: storage.length }, (_, index) => storage.key(index))

/**
 * Clears this wallet's rounds kept on any other day than `day`: a new day starts every lesson
 * fresh.
 * @param {{ scope: string, day: number }} today
 */
export const clearOldRounds = ({ scope, day }) => {
  try {
    const storage = storageOf()
    if (!storage) return

    const ours = `${ PREFIX }:${ scope }:`
    const isOld = (id) => id?.startsWith(ours) && !id.endsWith(`:${ day }`)

    keysOf(storage).filter(isOld).forEach((id) => storage.removeItem(id))
  } catch {
    return null
  }
}
