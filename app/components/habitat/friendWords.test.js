import { describe, expect, it } from 'vitest'
import { momentOf, visitLineOf } from '@/app/components/habitat/friendWords'

const VISITOR = { code: 'v1', pet: { symbol: 'POND' }, name: 'POND', treats: 3 }
const FRIENDS = { count: 1, line: '1 postcard. 2 more for the friendship scarf.' }

describe('visitLineOf', () => {
  it('says the treats only when the visit brought some', () => {
    expect(visitLineOf(VISITOR)).toBe('POND came to visit and brought 3 treats.')
    expect(visitLineOf({ ...VISITOR, treats: 0 })).toBe('POND came to visit.')
    expect(visitLineOf({ ...VISITOR, treats: 1 })).toBe('POND came to visit and brought 1 treat.')
  })
})

describe('momentOf', () => {
  it('shows a new visitor first, then a new postcard, each once', () => {
    const game = { visitor: VISITOR, friends: FRIENDS }

    expect(momentOf({ game, seen: {} }).kind).toBe('visit')
    expect(momentOf({ game, seen: { visit: 'v1' } }).kind).toBe('postcard')
    expect(momentOf({ game, seen: { visit: 'v1', postcards: 1 } })).toBeNull()
  })

  it('waits for a new visit code and a higher postcard count', () => {
    const game = { visitor: { ...VISITOR, code: 'v2' }, friends: { ...FRIENDS, count: 2 } }

    expect(momentOf({ game, seen: { visit: 'v1', postcards: 2 } }).kind).toBe('visit')
    expect(momentOf({ game: { visitor: null, friends: null }, seen: {} })).toBeNull()
  })
})
