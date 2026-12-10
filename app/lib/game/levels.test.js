import { describe, expect, it } from 'vitest'
import {
  LOOKS,
  firstLookOf,
  levelChangeOf,
  levelOf,
  lookLadderOf,
  lookLevelOf,
  looksAt
} from '@/app/lib/game/levels'

describe('levelOf', () => {
  it.each([
    [0, 1, 'New friend'],
    [4, 1, 'New friend'],
    [5, 2, 'Buddy'],
    [15, 3, 'Pal'],
    [29, 3, 'Pal'],
    [30, 4, 'Good pal'],
    [224, 9, 'Family'],
    [225, 10, 'Soulmate'],
    [9_999, 10, 'Soulmate']
  ])('bond %s is level %s, %s', (bond, level, name) => {
    expect(levelOf(bond)).toMatchObject({ level, name })
  })

  it('says how far into the level it is and what the next one unlocks', () => {
    expect(levelOf(20)).toEqual({ level: 3, name: 'Pal', into: 5, need: 15, nextLook: 'partyHat' })
  })

  it('has no next level or look at the top', () => {
    expect(levelOf(300)).toMatchObject({ level: 10, into: 75, need: null, nextLook: null })
  })

  it('reads a missing bond as 0', () => {
    expect(levelOf(undefined)).toMatchObject({ level: 1, into: 0 })
  })
})

describe('looks', () => {
  it('unlocks one look per level from level 2, in order', () => {
    expect(looksAt(1)).toEqual([])
    expect(looksAt(2)).toEqual(['bow'])
    expect(looksAt(4)).toEqual(['bow', 'flower', 'partyHat'])
    expect(looksAt(10)).toEqual(LOOKS)
    expect(LOOKS).toHaveLength(9)
  })

  it('unlocks a pet\'s looks in its own order, and says which level unlocks each', () => {
    const ladder = lookLadderOf('MintOne')

    expect(looksAt(3, 'MintOne')).toEqual(ladder.slice(0, 2))
    expect(levelOf(20, 'MintOne').nextLook).toBe(ladder[2])
    expect(levelChangeOf(4, 5, 'MintOne').look).toBe(ladder[0])
    expect(lookLevelOf(ladder[4], 'MintOne')).toBe(6)
    expect(lookLevelOf('chefHat', 'MintOne')).toBeNull()
  })

  it('puts a saved first look first and keeps the rest of the pet\'s order', () => {
    const own = lookLadderOf('MintOne')
    const ladder = lookLadderOf('MintOne', own[4])

    expect(ladder[0]).toBe(own[4])
    expect(ladder.slice(1)).toEqual(own.filter((look) => look !== own[4]))
    expect(lookLadderOf('MintOne', 'chefHat')).toEqual(own)
    expect(levelChangeOf(4, 5, ladder).look).toBe(own[4])
    expect(lookLevelOf(own[4], ladder)).toBe(2)
  })

  it('gives a new pet the first look of its own order that no other pet has', () => {
    const own = lookLadderOf('MintOne')

    expect(firstLookOf('MintOne', [])).toBe(own[0])
    expect(firstLookOf('MintOne', [own[0], own[1]])).toBe(own[2])
    expect(firstLookOf('MintOne', LOOKS)).toBe(own[0])
  })

  it('names the look a bond change unlocked', () => {
    expect(levelChangeOf(4, 5)).toEqual({ levelBefore: 1, levelAfter: 2, look: 'bow' })
    expect(levelChangeOf(5, 6)).toEqual({ levelBefore: 2, levelAfter: 2, look: null })
  })
})
