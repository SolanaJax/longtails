import { describe, expect, it } from 'vitest'
import {
  checkupRowId,
  healthPartsOf,
  partsShown,
  pointsText,
  toggleText
} from '@/app/components/sheet/healthParts'

const PARTS = [
  { key: 'liquidity', label: 'Pool size', points: -30, text: 'Only $40K in its pools.' },
  { key: 'topHolders', label: 'Top holders', points: -15, text: 'Ten wallets hold 61%.' },
  { key: 'liquidityChange', label: 'Pool change', points: -10, text: 'Pools shrank 40% today.' },
  { key: 'gtScore', label: 'Trust score', points: -5, text: 'GeckoTerminal scores it 41.' }
]

describe('healthPartsOf', () => {
  it('gives the parts for a living pet with a known health', () => {
    const state = { healthParts: PARTS }

    expect(healthPartsOf(state, { ghost: false, health: 40 })).toBe(PARTS)
  })

  it('gives an empty list when nothing cost points', () => {
    expect(healthPartsOf({ healthParts: [] }, { ghost: false, health: 100 })).toEqual([])
  })

  it('says nothing for ghosts, unknown health and data without parts', () => {
    expect(healthPartsOf({ healthParts: PARTS }, { ghost: true, health: 0 })).toBeNull()
    expect(healthPartsOf({ healthParts: PARTS }, { ghost: false, health: null })).toBeNull()
    expect(healthPartsOf({}, { ghost: false, health: 80 })).toBeNull()
  })
})

describe('showing the parts', () => {
  it('writes lost points with a minus sign', () => {
    expect(pointsText(-10)).toBe('-10')
    expect(pointsText(0)).toBe('0')
  })

  it('shows three parts until opened, then all of them', () => {
    expect(partsShown(PARTS, false)).toHaveLength(3)
    expect(partsShown(PARTS, true)).toHaveLength(4)
    expect(toggleText(PARTS, false)).toBe('Show all 4')
    expect(toggleText(PARTS, true)).toBe('Show fewer')
  })

  it('points each part at its check-up row', () => {
    expect(checkupRowId('topHolders')).toBe('checkup-topHolders')
  })
})
