import { describe, expect, it } from 'vitest'
import { appetiteLineOf } from '@/app/components/habitat/appetiteLine'

const petOf = (level, kinds = []) => ({
  state: { stage: 'adult', appetite: { level, reason: '' } },
  care: { needs: kinds.map((kind) => ({ kind })) }
})

describe('appetiteLineOf', () => {
  it('never counts a pet hungry or stuffed because of a price move, nor a sick one', () => {
    const pets = [petOf('hungry'), petOf('full'), petOf('sick'), petOf('peckish')]

    expect(appetiteLineOf(pets)).toBe(null)
  })

  it('counts meals that are due, a sick pet\'s skip too', () => {
    const pets = [petOf('sick', ['skip']), petOf('peckish', ['meal']), petOf('full')]

    expect(appetiteLineOf(pets)).toBe('2 meals due')
  })

  it('says nothing when nobody needs food', () => {
    expect(appetiteLineOf([petOf('peckish'), petOf('none')])).toBe(null)
  })
})
