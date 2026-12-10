import { afterEach, describe, expect, it } from 'vitest'
import {
  clearOldRounds,
  clearRound,
  readRound,
  roundIdOf,
  takeRoundNumber,
  writeRound
} from '@/app/components/school/savedRound'

const memoryStorage = () => {
  const items = new Map()

  return {
    get length() {
      return items.size
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (id) => (items.has(id) ? items.get(id) : null),
    setItem: (id, value) => items.set(id, String(value)),
    removeItem: (id) => items.delete(id)
  }
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('full')
  },
  removeItem: () => {
    throw new Error('blocked')
  }
}

const ROUND = {
  built: { idea: 'An idea', questions: [{ id: 'q1', answer: 'a' }] },
  practice: false,
  play: { index: 1, missed: ['q1'], mistakes: 1, answer: null }
}

afterEach(() => {
  delete globalThis.window
})

describe('savedRound', () => {
  it('keeps one round per wallet, lesson and day', () => {
    const ids = [
      roundIdOf({ scope: 'demo', key: 'dips', day: 1 }),
      roundIdOf({ scope: 'demo', key: 'dips', day: 2 }),
      roundIdOf({ scope: 'demo', key: 'pools', day: 1 }),
      roundIdOf({ scope: 'wallet', key: 'dips', day: 1 })
    ]

    expect(new Set(ids).size).toBe(4)
  })

  it('gives back the round as it was kept, and nothing once cleared', () => {
    globalThis.window = { localStorage: memoryStorage() }
    const id = roundIdOf({ scope: 'demo', key: 'dips', day: 1 })

    expect(readRound(id)).toBe(null)
    writeRound(id, ROUND)
    expect(readRound(id)).toEqual(ROUND)

    clearRound(id)
    expect(readRound(id)).toBe(null)
  })

  it('plays on with no storage, or storage that throws', () => {
    const id = roundIdOf({ scope: 'demo', key: 'dips', day: 1 })

    expect(() => writeRound(id, ROUND)).not.toThrow()
    expect(readRound(id)).toBe(null)

    globalThis.window = { localStorage: brokenStorage }
    expect(() => writeRound(id, ROUND)).not.toThrow()
    expect(readRound(id)).toBe(null)
    expect(() => clearRound(id)).not.toThrow()
  })

  it('clears this wallet\'s rounds from other days, and nothing else', () => {
    const storage = memoryStorage()
    globalThis.window = { localStorage: storage }
    const today = roundIdOf({ scope: 'demo', key: 'dips', day: 12 })
    const yesterday = roundIdOf({ scope: 'demo', key: 'pools', day: 11 })
    const otherWallet = roundIdOf({ scope: 'wallet', key: 'dips', day: 11 })
    const day1 = roundIdOf({ scope: 'demo', key: 'dips', day: 1 })
    const ids = [today, yesterday, otherWallet, day1]

    ids.forEach((id) => writeRound(id, ROUND))
    storage.setItem('longtails:game:demo', '{}')
    clearOldRounds({ scope: 'demo', day: 12 })

    expect(ids.filter((id) => readRound(id))).toEqual([today, otherWallet])
    expect(storage.getItem('longtails:game:demo')).toBe('{}')
  })

  it('counts the starts of a lesson today across reloads, and a new day starts again', () => {
    const storage = memoryStorage()
    globalThis.window = { localStorage: storage }
    const dips = { scope: 'demo', key: 'dips', day: 12 }

    expect([takeRoundNumber(dips), takeRoundNumber(dips)]).toEqual([0, 1])
    expect(takeRoundNumber({ ...dips, key: 'pools' })).toBe(0)

    clearOldRounds({ scope: 'demo', day: 13 })
    expect(takeRoundNumber({ ...dips, day: 13 })).toBe(0)
    expect(takeRoundNumber(dips)).toBe(0)
  })
})
