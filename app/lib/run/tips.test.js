import { describe, expect, it } from 'vitest'
import { noTreatTipOf } from '@/app/lib/run/tips'

describe('noTreatTipOf', () => {
  it('tells a masher to tap once per jump, with the thorns it hit', () => {
    expect(noTreatTipOf({ presses: 60, planPresses: 12, thornHits: 3 })).toBe(
      'Tap once per jump. Mashing empties your jumps. You hit 3 thorns.'
    )

    expect(noTreatTipOf({ presses: 24, planPresses: 12, thornHits: 0 })).toBe(
      'Tap once per jump. Mashing empties your jumps.'
    )

    expect(noTreatTipOf({ presses: 30, planPresses: 12, thornHits: 1 })).toMatch(/hit 1 thorn\.$/)
  })

  it('tells a player who did not mash that each thorn costs a treat', () => {
    expect(noTreatTipOf({ presses: 15, planPresses: 12, thornHits: 2 })).toBe(
      'You hit 2 thorns. Each one costs a treat.'
    )
  })

  it('tells a player who hardly pressed to tap, and one who tapped to hold', () => {
    expect(noTreatTipOf({ presses: 2, planPresses: 12, thornHits: 0 })).toBe(
      'Tap to jump. The treats sit up on the jumps.'
    )

    expect(noTreatTipOf({ presses: 13, planPresses: 12, thornHits: 0 })).toBe(
      'Treats sit up high. Hold to jump higher, and try the springs.'
    )
  })
})
