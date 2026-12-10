// A small seeded random, so the same seed always gives the same numbers. Pure.

const hashOf = (text) => {
  let hash = 2166136261

  for (const char of text) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  }

  return hash
}

/**
 * `next()` gives a number from 0 up to 1, `normal()` one from a bell curve around 0 (most
 * within 1 of it), `shuffle(items)` a shuffled copy and `pick(items)` one of them.
 * @param {string} seedText
 */
export const rngOf = (seedText) => {
  let state = hashOf(seedText) || 1

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }

  const shuffle = (items) => {
    const copy = [...items]

    for (let index = copy.length - 1; index > 0; index -= 1) {
      const other = Math.floor(next() * (index + 1))
      const moved = copy[index]

      copy[index] = copy[other]
      copy[other] = moved
    }

    return copy
  }

  const normal = () => {
    const first = Math.max(next(), 1e-12)

    return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * next())
  }

  return { next, normal, shuffle, pick: (items) => items[Math.floor(next() * items.length)] }
}
