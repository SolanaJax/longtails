import { describe, expect, it } from 'vitest'
import { treatWantLineOf, treatsToLookOf } from '@/app/components/habitat/nextStep'

const LEVEL = { into: 3, need: 5, nextLook: 'flower' }

const funOf = (fields = {}) => ({ level: LEVEL, canTreat: true, ...fields })

describe('treats to a look', () => {
  it('counts the treats and names the look', () => {
    expect(treatsToLookOf(funOf())).toBe(2)
    expect(treatsToLookOf(funOf({ level: { ...LEVEL, need: null } }))).toBe(null)
    expect(treatWantLineOf({ pet: funOf(), symbol: 'SUNNY' }))
      .toBe('2 more treats: a flower for SUNNY')

    const shades = funOf({ level: { into: 4, need: 5, nextLook: 'shades' } })

    expect(treatWantLineOf({ pet: shades, symbol: 'X' })).toBe('1 more treat: shades for X')
  })
})
