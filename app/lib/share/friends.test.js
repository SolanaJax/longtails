import { describe, expect, it } from 'vitest'
import {
  PLAYER_KEY,
  POSTCARDS_KEY,
  VISIT_KEY,
  VISIT_TREATS,
  keepPostcard,
  keptPlayerIdOf,
  lastHabitatOf,
  letVisitIn,
  pendingPostcardsOf,
  pendingVisitOf,
  playerIdOf,
  postcardOf,
  thanksCardOf,
  visitCardOf,
  visitViewOf
} from '@/app/lib/share/friends'
import { codeOf } from '@/app/lib/share/payload'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'

// A Storage that keeps its items in a Map, like window.localStorage.
const storageOf = (items = {}) => {
  const map = new Map(Object.entries(items))

  return {
    get length() {
      return map.size
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  }
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  }
}

const OAK = SAMPLE_CARDS[0].card.pet

const bytesOf = (value) => () => Array(6).fill(value)

const SENDER = playerIdOf(storageOf(), bytesOf(1))
const FRIEND = playerIdOf(storageOf(), bytesOf(2))

describe('a player id', () => {
  it('is made once per browser and kept', () => {
    const storage = storageOf()
    const first = playerIdOf(storage)

    expect(first).toMatch(/^[\w-]{8}$/)
    expect(playerIdOf(storage)).toBe(first)
    expect(playerIdOf(storageOf())).not.toBe(first)
  })

  it('replaces a kept id that is not one', () => {
    const storage = storageOf({ [PLAYER_KEY]: 'not an id' })

    expect(keptPlayerIdOf(storage)).toBeNull()
    expect(playerIdOf(storage)).toMatch(/^[\w-]{8}$/)
  })

  it('is null when nothing can keep it', () => {
    expect(playerIdOf(null)).toBeNull()
    expect(playerIdOf(brokenStorage)).toBeNull()
  })
})

describe('a visit', () => {
  const card = visitCardOf(OAK, SENDER)
  const code = codeOf(card)

  it('carries the pet and the sender id, and brings a fixed number of treats', () => {
    expect(card).toEqual({ kind: 'visit', pet: OAK, from: SENDER })
    expect(visitViewOf(code)).toMatchObject({ from: SENDER, name: 'OAK', treats: VISIT_TREATS })
    expect(visitCardOf(OAK, null)).toBeNull()
    expect(visitViewOf(codeOf(SAMPLE_CARDS[0].card))).toBeNull()
  })

  it('waits in storage as its code once let in, but never for your own pet', () => {
    const friend = storageOf()

    expect(letVisitIn(friend, code, FRIEND)).toBe(true)
    expect(friend.getItem(VISIT_KEY)).toBe(code)
    expect(pendingVisitOf(friend)).toMatchObject({ code, from: SENDER })

    const sender = storageOf()

    expect(letVisitIn(sender, code, SENDER)).toBe(false)
    expect(pendingVisitOf(sender)).toBeNull()
    expect(letVisitIn(friend, 'not-a-card', FRIEND)).toBe(false)
    expect(pendingVisitOf(storageOf({ [VISIT_KEY]: 'junk' }))).toBeNull()
  })
})

describe('a thanks link and its postcard', () => {
  const visit = visitViewOf(codeOf(visitCardOf(OAK, SENDER)))
  const thanks = thanksCardOf(visit, FRIEND)
  const code = codeOf(thanks)

  it('goes back to the sender with their own pet', () => {
    expect(thanks).toEqual({ kind: 'thanks', pet: OAK, to: SENDER, from: FRIEND })
    expect(thanksCardOf(visit, SENDER)).toBeNull()
    expect(thanksCardOf(visit, null)).toBeNull()
  })

  it('counts only for the sender, as the friend id', () => {
    expect(postcardOf(code, SENDER)).toBe(FRIEND)
    expect(postcardOf(code, FRIEND)).toBeNull()
    expect(postcardOf(code, 'zzzzzzzz')).toBeNull()
    expect(postcardOf(code, null)).toBeNull()
    expect(postcardOf('junk', SENDER)).toBeNull()
  })

  it('cannot be made to oneself', () => {
    expect(codeOf({ kind: 'thanks', pet: OAK, to: SENDER, from: SENDER })).toBeNull()
  })

  it('waits to be collected, one per friend however often it is opened', () => {
    const storage = storageOf()
    const other = codeOf({ ...thanks, from: 'Other_id' })
    const sameFriend = codeOf({ ...thanks, pet: { ...OAK, mood: 'sad' } })

    expect(keepPostcard(storage, code, SENDER)).toBe(true)
    expect(keepPostcard(storage, code, SENDER)).toBe(true)
    expect(keepPostcard(storage, other, SENDER)).toBe(true)
    expect(keepPostcard(storage, sameFriend, SENDER)).toBe(true)
    expect(keepPostcard(storage, code, FRIEND)).toBe(false)
    expect(pendingPostcardsOf(storage, SENDER).map((card) => card.friend)).toEqual([
      FRIEND,
      'Other_id'
    ])

    expect(pendingPostcardsOf(storageOf({ [POSTCARDS_KEY]: '{oops' }), SENDER)).toEqual([])
  })
})

describe('the habitat a visit goes to', () => {
  it('is the one played last, or the sample', () => {
    const wallet = 'EXaU9vGzHHyYih5vWjwr1rh8b3YPhrqEHqhqXVtNkTf8'
    const storage = storageOf({
      'longtails:visited:demo': '100',
      'longtails:game:demo': '{}',
      [`longtails:visited:${ wallet }`]: '200',
      [`longtails:game:${ wallet }`]: '{}',
      'longtails:visited:popular': '300'
    })

    expect(lastHabitatOf(storage)).toBe(`/w/${ wallet }`)
    expect(lastHabitatOf(storageOf())).toBe('/w/demo')
    expect(lastHabitatOf(null)).toBe('/w/demo')
  })
})
