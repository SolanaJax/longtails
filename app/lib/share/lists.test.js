import { describe, expect, it } from 'vitest'
import { isWear } from '@/app/components/pet/wear'
import { ATTENTION_ROWS } from '@/app/lib/attention'
import { FLAME_MILESTONES } from '@/app/lib/game/rules'
import { MOODS, STAGES } from '@/app/lib/pet/contract'
import { SCENARIOS } from '@/app/lib/pet/fixtures'
import { SPECIES } from '@/app/lib/pet/kind'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'
import { KINDS } from '@/app/lib/share/kinds'
import { BADGES } from '@/app/lib/share/badges'
import { BADGE_ICONS } from '@/app/lib/share/badgeIcons'
import {
  BADGE_KEYS,
  FLAME_DAYS,
  MONTH_KEYS,
  MOOD_KEYS,
  NEED_KEYS,
  SAMPLE_KEYS,
  SPECIES_KEYS,
  STAGE_KEYS,
  WEAR_KEYS
} from '@/app/lib/share/lists'

// Codes already shared point into these lists, so each item must stay one the game knows, and
// the places pinned here must never move.

const isKnownWear = (wear) => wear === null || wear === 'none' || isWear(wear)

describe('the share code lists', () => {
  it('only name things the game still has', () => {
    SAMPLE_KEYS.forEach((key) => expect(SCENARIOS[key]).toBeDefined())
    SPECIES_KEYS.slice(1).forEach((species) => expect(SPECIES).toContain(species))
    WEAR_KEYS.forEach((wear) => expect(isKnownWear(wear)).toBe(true))
    expect(STAGE_KEYS).toEqual(STAGES)
    expect(MOOD_KEYS).toEqual(MOODS)
    expect(FLAME_DAYS).toEqual(FLAME_MILESTONES)
    expect(MONTH_KEYS).toEqual([...LADDER, ...LADDER_TWO].map((month) => month.key))
    expect(NEED_KEYS.slice(1, -1)).toEqual(ATTENTION_ROWS.map((row) => row.reason))
    expect(NEED_KEYS.at(-1)).toBe('checkup')
    expect(BADGES.map((badge) => badge.key)).toEqual(BADGE_KEYS)
    expect(Object.keys(BADGE_ICONS).sort()).toEqual([...BADGE_KEYS].sort())
  })

  it('keep every item in its place', () => {
    expect(SAMPLE_KEYS.indexOf('healthyLarge')).toBe(0)
    expect(SAMPLE_KEYS.indexOf('deadToken')).toBe(15)
    expect(SPECIES_KEYS.indexOf('alien')).toBe(16)
    expect(WEAR_KEYS.indexOf('calendarHat')).toBe(18)
    expect(WEAR_KEYS.indexOf('scarf')).toBe(19)
    expect(MONTH_KEYS.indexOf('oneJump')).toBe(11)
    expect(NEED_KEYS.indexOf('news')).toBe(13)
    expect(BADGE_KEYS.indexOf('laidToRest')).toBe(20)
  })

  it('give every card kind its own number for good', () => {
    const numbers = KINDS.map((row) => [row.kind, row.code])

    expect(numbers).toEqual([
      ['level', 1],
      ['unit', 2],
      ['rank', 3],
      ['flame', 4],
      ['weekTest', 5],
      ['week', 6],
      ['month', 7],
      ['ladder', 8],
      ['plan', 9],
      ['ghost', 10],
      ['habitat', 11],
      ['badge', 12],
      ['duel', 13],
      ['visit', 14],
      ['thanks', 15],
      ['answer', 16],
      ['daily', 17],
      ['dailyAnswer', 18]
    ])
  })
})
