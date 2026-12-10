import { describe, expect, it } from 'vitest'
import {
  APPETITE,
  CONDITION,
  MOOD,
  NEED,
  STAGE,
  VERDICT
} from '@/app/lib/pet/engine/names'

// names.js reads the contract lists by position. If the contract is reordered, this fails.
describe('names follow the contract', () => {
  it('maps every name to the matching contract string', () => {
    expect(STAGE).toEqual({
      EGG: 'egg',
      BABY: 'baby',
      KID: 'kid',
      ADULT: 'adult',
      ELDER: 'elder',
      GHOST: 'ghost'
    })

    expect(MOOD).toEqual({
      ECSTATIC: 'ecstatic',
      HAPPY: 'happy',
      CALM: 'calm',
      WORRIED: 'worried',
      SAD: 'sad',
      DEVASTATED: 'devastated'
    })

    expect(CONDITION).toEqual({
      ASLEEP: 'asleep',
      THIN: 'thin',
      PACKING: 'packing',
      NERVOUS: 'nervous',
      NEWS: 'news',
      CROWD: 'crowd',
      LEASH: 'leash',
      STUCK: 'stuck'
    })

    expect(VERDICT).toEqual({
      GOOD: 'good',
      WATCH: 'watch',
      BAD: 'bad',
      UNKNOWN: 'unknown',
      INFO: 'info'
    })


    expect(NEED).toEqual({
      GREET: 'greet',
      COMFORT: 'comfort',
      CELEBRATE: 'celebrate',
      CHECKUP: 'checkup',
      READ: 'read',
      REST: 'rest',
      FAREWELL: 'farewell',
      FEED: 'feed',
      MEAL: 'meal',
      SKIP: 'skip',
      GIFT: 'gift'
    })

    expect(APPETITE).toEqual({
      HUNGRY: 'hungry',
      PECKISH: 'peckish',
      FULL: 'full',
      SICK: 'sick',
      NONE: 'none'
    })
  })
})
