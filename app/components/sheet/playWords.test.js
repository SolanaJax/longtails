import { describe, expect, it } from 'vitest'
import {
  canPlan,
  bondPointsText,
  daysTogetherText,
  gmKeyOf,
  guessKeyOf,
  guessWaitingText,
  jarOf,
  levelLineOf,
  moodChangeText,
  moodTrendOf,
  treatKeyOf,
  walkKeyOf
} from '@/app/components/sheet/playWords'

const petOf = (fields = {}) => ({
  treatsLeft: 5,
  walkPays: true,
  canGuess: true,
  guess: null,
  result: null,
  ...fields
})

const facts = (fields = {}) => ({
  pet: petOf(fields.pet),
  treats: 3,
  ghost: false,
  egg: false,
  state: { isStablecoin: false },
  ...fields,
  ...(fields.pet ? { pet: petOf(fields.pet) } : {})
})

describe('treatKeyOf', () => {
  it('works with treats in the wallet and room in the pet', () => {
    expect(treatKeyOf(facts())).toMatchObject({ available: true, why: null, done: false })
  })

  it('says why when the pet is full, the wallet is empty, or it is a ghost', () => {
    const full = treatKeyOf(facts({ pet: { treatsLeft: 0 } }))

    expect(full).toMatchObject({ available: false, done: true })
    expect(full.why).toMatch(/Full of treats/)
    expect(treatKeyOf(facts({ treats: 0 })).why).toMatch(/No treats yet/)
    expect(treatKeyOf(facts({ ghost: true }))).toMatchObject({ available: false, done: false })
  })

  it('names fullness before an empty wallet', () => {
    expect(treatKeyOf(facts({ treats: 0, pet: { treatsLeft: 0 } })).why).toMatch(/Full/)
  })
})

describe('gmKeyOf', () => {
  const item = { key: 'gm', label: 'gm', available: true, why: null }

  it('shows gm done once it was said today', () => {
    const said = gmKeyOf({ item, greeted: true, touchWaiting: false })

    expect(said).toMatchObject({ available: false, done: true, why: 'Said gm today.' })
  })

  it('stays open before gm, or while a comfort, cheer or rest waits', () => {
    expect(gmKeyOf({ item, greeted: false, touchWaiting: false })).toBe(item)
    expect(gmKeyOf({ item, greeted: true, touchWaiting: true })).toBe(item)
  })

  it('keeps the dock\'s own reason for a ghost', () => {
    const ghost = { ...item, available: false, why: 'Ghosts don\'t say gm back.' }

    expect(gmKeyOf({ item: ghost, greeted: true, touchWaiting: false })).toBe(ghost)
  })
})

describe('walkKeyOf', () => {
  it('has no mark, and works whether a walk pays or not', () => {
    expect(walkKeyOf(facts()).badge).toBe(null)
    expect(walkKeyOf(facts({ pet: { walkPays: false } }))).toMatchObject({
      available: true,
      badge: null
    })
  })

  it('walks for fun without a game', () => {
    expect(walkKeyOf({ pet: null, ghost: false })).toMatchObject({ available: true, badge: null })
  })

  it('does not walk ghosts', () => {
    expect(walkKeyOf(facts({ ghost: true })).available).toBe(false)
  })
})

const NO_GUESS_WORDS = 'No guess for this one right now.'

describe('guessKeyOf', () => {
  it('opens for a new guess, an open guess or a result', () => {
    const waiting = facts({ pet: { canGuess: false, guess: { choice: 'sad' } } })
    const settled = facts({ pet: { canGuess: false, result: { right: true } } })

    expect(guessKeyOf(facts()).available).toBe(true)
    expect(guessKeyOf(waiting).available).toBe(true)
    expect(guessKeyOf(settled).badge).toBe('!')
  })

  it('says why it is not offered in the rules\' words', () => {
    const asleep = 'Asleep: too few trades to move its price. No guesses until it wakes up.'

    expect(guessKeyOf(facts({ pet: { canGuess: false, guessStop: asleep } })).why).toBe(asleep)
    expect(guessKeyOf(facts({ pet: { canGuess: false } })).why).toBe(NO_GUESS_WORDS)
  })
})

describe('words', () => {
  it('says the guess and its result', () => {
    expect(guessWaitingText('up')).toBe('You said up. Come back tomorrow.')
    expect(guessWaitingText('flat')).toBe('You said flat. Come back tomorrow.')
  })

  it('names a level and its look', () => {
    expect(levelLineOf({ to: 2, look: 'bow' })).toBe('Level 2: Buddy. It can wear a bow now.')
    expect(levelLineOf({ to: 9, look: 'halo' })).toBe('Level 9: Family. It can wear a halo now.')
    expect(levelLineOf({ to: 5, look: 'shades' })).toMatch(/some shades/)
    expect(levelLineOf({ to: 1, look: null })).toBe('Level 1: New friend.')
  })

  it('reads the jar', () => {
    const sealed = { gift: { ready: false, packed: true, treats: 5 } }
    const open = { gift: { ready: false, packed: false, treats: 6 } }

    expect(jarOf({ gift: { ready: true, packed: true, treats: 5 } }).state).toBe('ready')
    expect(jarOf(sealed).text).toBe('Jar sealed. Opens tomorrow.')
    expect(jarOf(open).text).toBe('Jar: 0 of 3 goals')
    expect(jarOf({ ...open, goals: { done: 2 } }).text).toBe('Jar: 2 of 3 goals')
  })

  it('says a mood change and the days together', () => {
    const wild = { symbol: 'X', from: 'devastated', to: 'ecstatic' }

    expect(moodChangeText({ symbol: 'SOL', from: 'sad', to: 'happy' })).toBe('SOL sad to happy')
    expect(moodChangeText(wild)).toBe('X wrecked to pumping')
    expect(daysTogetherText(0)).toBe('Played together: 1 day')
    expect(daysTogetherText(1)).toBe('Played together: 1 day')
    expect(daysTogetherText(12)).toBe('Played together: 12 days')
  })

  it('labels the bond bar with bond points, not days', () => {
    expect(bondPointsText({ level: 1, into: 3, need: 5 })).toBe('Bond 3 / 5 to level 2')
    expect(bondPointsText({ level: 10, into: 40, need: null })).toBe('Top level')
  })

  it('says whether a mood got better or worse', () => {
    expect(moodTrendOf({ from: 'calm', to: 'sad' })).toBe('worse')
    expect(moodTrendOf({ from: 'worried', to: 'happy' })).toBe('better')
    expect(moodTrendOf({ from: 'calm', to: 'calm' })).toBe('same')
  })
})

describe('canPlan', () => {
  it('leaves out eggs, ghosts, stablecoins and staking tokens', () => {
    const adult = { stage: 'adult', isStablecoin: false, backing: null }

    expect(canPlan(adult)).toBe(true)
    expect(canPlan({ ...adult, stage: 'egg' })).toBe(false)
    expect(canPlan({ ...adult, isStablecoin: true, backing: 'stablecoin' })).toBe(false)
    expect(canPlan({ ...adult, backing: 'staking' })).toBe(false)
    expect(canPlan({ ...adult, backing: 'wrapped' })).toBe(true)
  })
})
