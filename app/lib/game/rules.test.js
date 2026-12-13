import { describe, expect, it } from 'vitest'
import { DAY, HOUR } from '@/app/lib/format'
import { newGameBook, newPetGame } from '@/app/lib/game/book'
import { lookLadderOf } from '@/app/lib/game/levels'
import {
  GUESS_BUCKETS_LINE,
  GUESS_LINE_PERCENT,
  GUESS_PAYS,
  GUESS_PAY_LINE,
  answerWalkIn,
  collectAllIn,
  collectGuessIn,
  finishWalkIn,
  giftOf,
  giveTreatIn,
  greetIn,
  guessBandOf,
  guessIn,
  guessOutcomeOf,
  guessPayLineOf,
  guessPayOf,
  luckyPatIn,
  openGiftIn,
  resolveGuessesIn,
  seeLevelUpIn,
  treatStopOf,
  usualMoveFor,
  usualMoveOf,
  usualMoveOfMoves,
  walkTreatsFor,
  wearIn
} from '@/app/lib/game/rules'
import { callsLineOf } from '@/app/lib/game/words'
import { newCareRecord } from '@/app/lib/pet/care'
import { answerPetQuizIn } from '@/app/lib/school/petQuiz'
import { finishLessonIn } from '@/app/lib/school/rules'

// 2026-12-07 at 12:00 UTC.
const NOON = Date.UTC(2026, 11, 7, 12)

const pet = (address, fields = {}) => ({
  address,
  mood: 'calm',
  stage: 'adult',
  isStablecoin: false,
  ...fields
})

const PETS = [
  pet('A', { move24h: 0 }),
  pet('B', { mood: 'happy', move24h: 12 }),
  pet('C', { mood: 'sad', move24h: -9 }),
  pet('D', { move24h: 2 }),
  pet('EGG', { stage: 'egg' }),
  pet('GHOST', { stage: 'ghost' }),
  pet('USD', { isStablecoin: true })
]

const worldOf = ({ game = {}, care = {}, now = NOON } = {}) => ({
  game: { ...newGameBook(), ...game },
  care,
  pets: new Map(PETS.map((item) => [item.address, item])),
  now
})

// Runs actions one after another on the same world, as the hook does.
const play = (world, ...steps) => {
  return steps.reduce((current, [rule, ...args]) => {
    const { game, care } = rule({ ...current, now: current.now }, ...args)

    return { ...current, game, care }
  }, world)
}

describe('treats', () => {
  it('turn into bond, one each', () => {
    const { game, care, change } = giveTreatIn(worldOf({ game: { treats: 2 } }), 'A')

    expect(game.treats).toBe(1)
    expect(care.A.bond).toBe(1)
    expect(change).toMatchObject({ ok: true, treats: -1, bond: 1, levelBefore: 1, levelAfter: 1 })
  })

  it('say when a treat unlocks a look', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 4 } }
    const { change, game } = giveTreatIn(worldOf({ game: { treats: 1 }, care }), 'A')

    expect(change).toMatchObject({ levelBefore: 1, levelAfter: 2, look: 'bow' })
    expect(game.pets.A.seenLevel).toBe(2)
  })

  it('stop at 5 a pet a day, and start again tomorrow', () => {
    const five = Array.from({ length: 5 }, () => [giveTreatIn, 'A'])
    const fed = play(worldOf({ game: { treats: 10 } }), ...five)

    expect(giveTreatIn(fed, 'A').change).toEqual({ ok: false, reason: 'full' })
    expect(giveTreatIn(fed, 'B').change.ok).toBe(true)
    expect(giveTreatIn({ ...fed, now: NOON + DAY }, 'A').change.ok).toBe(true)
  })

  it('are not taken by ghosts and eggs, and need a treat to give', () => {
    const world = worldOf({ game: { treats: 3 } })

    expect(giveTreatIn(world, 'GHOST').change.reason).toBe('cannotEat')
    expect(giveTreatIn(world, 'EGG').change.reason).toBe('cannotEat')
    expect(giveTreatIn(worldOf(), 'A').change.reason).toBe('noTreats')
  })

  it('count as a day together', () => {
    const { care } = giveTreatIn(worldOf({ game: { treats: 1 } }), 'A')

    expect(care.A).toMatchObject({ daysTogether: 1, lastCheckInDay: '2026-12-07' })
  })

  it('go in several at once, as many as the wallet has and the pet still takes', () => {
    const three = giveTreatIn(worldOf({ game: { treats: 10 } }), 'A', 3)
    const rest = giveTreatIn({ ...worldOf(), ...three }, 'A', 9)
    const few = giveTreatIn(worldOf({ game: { treats: 2 } }), 'A', 4)

    expect(three.change).toMatchObject({ ok: true, treats: -3, given: 3, bond: 3 })
    expect(rest.change).toMatchObject({ treats: -2, given: 2, bond: 2 })
    expect(rest.game.treats).toBe(5)
    expect(few.change).toMatchObject({ treats: -2, given: 2 })
  })

  it('say why a pet takes no more', () => {
    const five = giveTreatIn(worldOf({ game: { treats: 10 } }), 'A', 5)
    const day = '2026-12-07'
    const petGameOf = (mint) => five.game.pets[mint] ?? {}

    expect(treatStopOf(PETS[0], petGameOf('A'), day)).toBe('Full of treats today. More tomorrow.')
    expect(treatStopOf(PETS[1], petGameOf('B'), day)).toBe(null)
    expect(treatStopOf(PETS[4], {}, day)).toBe('Still an egg. Treats once it hatches.')
    expect(treatStopOf(PETS[5], {}, day)).toBe('Ghosts don\'t eat treats.')
  })
})

describe('greet', () => {
  it('answers the gm need, a day together, with no bond and no treat', () => {
    const first = greetIn(worldOf(), 'A')
    const second = greetIn({ ...worldOf(), game: first.game, care: first.care }, 'B')

    expect(first.change).toMatchObject({ ok: true, treats: 0, bond: 0 })
    expect(first.care.A).toMatchObject({ bond: 0, daysTogether: 1, answered: { greet: NOON } })
    expect(second.change).toMatchObject({ ok: true, treats: 0, bond: 0 })
    expect(second.game.treats).toBe(0)
  })

  it('is not a daily goal and does not light the flame', () => {
    const { game } = greetIn(worldOf(), 'A')

    expect(game.today).toMatchObject({ gm: true, learn: false, care: false, guess: false })
    expect(game.flame.days).toBe(0)
  })

  it('takes one gm a pet a day', () => {
    const first = greetIn(worldOf(), 'A')

    const again = greetIn({ ...worldOf(), ...first }, 'A')

    expect(again.change).toEqual({ ok: false, reason: 'greeted' })
  })
})

describe('the walk\'s end question', () => {
  const walked = (world) => ({ ...world, ...finishWalkIn(world, 'A', { treats: 3 }) })

  it('pays 1 treat when right after a paid walk, once a day, and is not a paid play', () => {
    const after = walked(worldOf())
    const first = answerWalkIn(after, 'A', { right: true })
    const again = answerWalkIn({ ...after, ...first }, 'A', { right: true })

    expect(first.change).toEqual({ ok: true, treats: 1 })
    expect(first.game.treats).toBe(after.game.treats + 1)
    expect(first.game.pets.A.walkAnswerDay).toBe('2026-12-07')
    expect(first.game.today.paidPlays).toBe(after.game.today.paidPlays)
    expect(again.change).toEqual({ ok: true, treats: 0 })
  })

  it('pays nothing when wrong, before a paid walk, or for a pet not on screen', () => {
    expect(answerWalkIn(walked(worldOf()), 'A', { right: false }).change)
      .toEqual({ ok: true, treats: 0 })

    expect(answerWalkIn(worldOf(), 'A', { right: true }).change).toEqual({ ok: true, treats: 0 })
    expect(answerWalkIn(worldOf(), 'NOPE', { right: true }).change)
      .toEqual({ ok: false, reason: 'unknown', treats: 0 })
  })
})

describe('walks', () => {
  it.each([[0, 0], [1, 1], [3, 3], [4, 4], [5, 5], [9, 5]])('%s grabbed pays %s', (got, treats) => {
    expect(walkTreatsFor({ treats: got })).toBe(treats)
  })

  it('pay nothing for an idle walk, no treats and no bond', () => {
    const { change, care } = finishWalkIn(worldOf(), 'A', { treats: 0, streak: 0, total: 40 })

    expect(change).toMatchObject({ ok: true, treats: 0, paid: true, bond: 0 })
    expect(care.A?.bond ?? 0).toBe(0)
  })

  it('count a paid catch as care and light the flame', () => {
    const { change, game } = finishWalkIn(worldOf(), 'A', { treats: 3 })

    expect(game.today).toMatchObject({ walk: true, learn: false, care: true, guess: false })
    expect(game.flame.days).toBe(1)
    expect(change).toMatchObject({ giftPacked: false, milestone: null })
  })

  it('pay only the first walk of a pet each day, with 2 bond, and keep the best', () => {
    const first = finishWalkIn(worldOf(), 'A', { treats: 3, streak: 12, crumbs: 40, total: 60 })
    const again = finishWalkIn({ ...worldOf(), ...first }, 'A', { treats: 2, streak: 30 })

    expect(first.change).toMatchObject({
      ok: true,
      treats: 3,
      paid: true,
      bond: 2,
      levelBefore: 1,
      levelAfter: 1,
      look: null,
      newBest: true
    })

    expect(first.care.A.bond).toBe(2)
    expect(again.change).toMatchObject({ treats: 0, paid: false, bond: 0, newBest: true })
    expect(again.care.A.bond).toBe(2)
    expect(again.game.pets.A.bestWalk).toEqual({ streak: 30, treats: 3 })
    expect(again.game.treats).toBe(3)
  })

  it('say when the walk\'s bond unlocks a look', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 4 } }
    const { change, game } = finishWalkIn(worldOf({ care }), 'A', { treats: 1 })

    expect(change).toMatchObject({ treats: 1, levelBefore: 1, levelAfter: 2, look: 'bow' })
    expect(game.pets.A.seenLevel).toBe(2)
  })

  it('pay at most 2 plays a day across the wallet', () => {
    const walks = ['A', 'B'].map((mint) => [finishWalkIn, mint, { treats: 1 }])
    const walked = play(worldOf(), ...walks)
    const third = finishWalkIn(walked, 'C', { treats: 1 })

    expect(walked.game.treats).toBe(2)
    expect(third.change).toMatchObject({ treats: 0, paid: false })
  })

  it('clean up odd results', () => {
    const { change } = finishWalkIn(worldOf(), 'A', { treats: 4.7, streak: -3, total: 'x' })

    expect(change.best).toEqual({ streak: 0, treats: 4 })
    expect(change.treats).toBe(4)
  })
})

describe('guesses', () => {
  const later = (world, ms) => ({ ...world, now: world.now + ms })

  it('settle 20 hours later on the 24 hour move then, and pay 2 on collect', () => {
    const guessed = play(worldOf(), [guessIn, 'B', 'up'], [guessIn, 'C', 'up'])
    const tooSoon = resolveGuessesIn(guessed.game, guessed.pets, NOON + 19 * HOUR)
    const settled = resolveGuessesIn(guessed.game, guessed.pets, NOON + 20 * HOUR)

    expect(tooSoon.pets.B.result).toBeNull()
    expect(settled.pets.B.result).toMatchObject({ choice: 'up', outcome: 'up', right: true })
    expect(settled.pets.C.result).toMatchObject({ outcome: 'down', right: false, treats: 0 })

    const world = later({ ...guessed, game: settled }, 20 * HOUR)
    const right = collectGuessIn(world, 'B')
    const wrong = collectGuessIn({ ...world, game: right.game }, 'C')

    expect(right.change).toEqual({ ok: true, treats: 2, right: true })
    expect(wrong.game.treats).toBe(2)
    expect(wrong.game.pets.B.calls).toEqual({ right: 1, total: 1 })
    expect(wrong.game.pets.C.calls).toEqual({ right: 0, total: 1 })
    expect(wrong.game.calls).toEqual({ right: 1, total: 2 })
    expect(wrong.game.record).toEqual({ right: 1, total: 2, flat: 0 })
    expect(wrong.game.pets.C.result).toBeNull()
  })

  it('pay the same 2 for every right guess, and cost nothing', () => {
    const guessed = play(
      worldOf({ game: { treats: 0 } }),
      [guessIn, 'A', 'flat'],
      [guessIn, 'B', 'up'],
      [guessIn, 'C', 'down']
    )

    const settled = resolveGuessesIn(guessed.game, guessed.pets, NOON + DAY)
    const treatsOf = (mint) => settled.pets[mint].result.treats

    expect(guessed.game.treats).toBe(0)
    expect(GUESS_PAYS).toEqual({ up: 2, flat: 2, down: 2 })
    expect(guessPayOf()).toBe(2)
    expect(['A', 'B', 'C'].map(treatsOf)).toEqual([2, 2, 2])
    expect(Object.keys(guessIn(worldOf(), 'D', 'up').change).sort())
      .toEqual(['giftPacked', 'milestone', 'ok'])
  })

  it('count a move from +7% as up, from -7% as down and anything between as flat', () => {
    expect(GUESS_LINE_PERCENT).toBe(7)
    expect([7, 6, 0, -6, -7, 40, -55, null].map((move) => guessOutcomeOf(move)))
      .toEqual(['up', 'flat', 'flat', 'flat', 'down', 'up', 'down', null])
  })

  it('say the rule and the pay under the buttons', () => {
    expect(GUESS_PAY_LINE).toBe('Up means it rises 7% or more from your guess to when it ' +
      'settles, 20 hours or more later. Down means it falls 7% or more, flat anything in ' +
      'between. A right guess pays 2 treats.')

    expect(GUESS_BUCKETS_LINE)
      .toBe('Up: +7% or more. Flat: less than 7% either way. Down: -7% or more.')

    expect(guessPayLineOf()).toBe(GUESS_PAY_LINE)
  })

  // The tester read "Right 0 of 5..." then "POND: Right 0 of 4..." as one count changing.
  it('show the record next to always saying flat from 3 settled guesses, labelled', () => {
    expect(callsLineOf({ right: 1, total: 2, flat: 1 })).toBeNull()
    expect(callsLineOf({ right: 3, total: 9, flat: 4 }))
      .toBe('All pets: Right 3 of 9. Always saying flat: 4 of 9. Nobody knows tomorrow.')

    expect(callsLineOf({ right: 0, total: 4, flat: 0 }, 'POND'))
      .toBe('POND: Right 0 of 4. Always saying flat: 0 of 4. Nobody knows tomorrow.')
  })

  it('collect every settled guess at once, counting each in the calls and the record', () => {
    const guessed = play(
      worldOf(),
      [guessIn, 'A', 'flat'],
      [guessIn, 'B', 'up'],
      [guessIn, 'C', 'up']
    )

    const settled = resolveGuessesIn(guessed.game, guessed.pets, NOON + DAY)
    const world = later({ ...guessed, game: settled }, DAY)
    const all = collectAllIn(world)

    expect(all.change).toEqual({ ok: true, treats: 4, right: 2, collected: 3 })
    expect(all.game.treats).toBe(4)
    expect(all.game.calls).toEqual({ right: 2, total: 3 })
    expect(all.game.record).toEqual({ right: 2, total: 3, flat: 1 })
    expect(Object.values(all.game.pets).every((petGame) => petGame.result === null)).toBe(true)
    expect(collectAllIn({ ...world, game: all.game }).change)
      .toEqual({ ok: false, reason: 'nothingToCollect' })
  })

  it('say the move and what it counts as in the result', () => {
    const pets = new Map([['A', pet('A', { symbol: 'POND', move24h: -14 })]])
    const guessed = play(worldOf(), [guessIn, 'A', 'up'])
    const settled = resolveGuessesIn(guessed.game, pets, NOON + DAY)

    expect(settled.pets.A.result).toMatchObject({
      choice: 'up',
      outcome: 'down',
      move: -14,
      since: 'day',
      right: false,
      treats: 0,
      line: 'You said up. POND fell 14% in the last 24 hours. Down: 7% or more down.'
    })
  })

  it('save the price at the guess and settle on the move since then', () => {
    const priced = (priceUsd, move24h) => {
      return new Map([['A', pet('A', { symbol: 'POND', move24h, priceUsd })]])
    }

    const guessed = play({ ...worldOf(), pets: priced(2, 0) }, [guessIn, 'A', 'up'])
    const settled = resolveGuessesIn(guessed.game, priced(2.3, -20), NOON + DAY)

    expect(guessed.game.pets.A.guess).toMatchObject({ choice: 'up', at: NOON, price: 2 })
    expect(settled.pets.A.result).toMatchObject({
      outcome: 'up',
      move: 15,
      since: 'guess',
      right: true,
      treats: 2,
      line: 'You said up. POND rose 15% since your guess. Up: 7% or more up.'
    })
  })

  it('read a coin\'s usual move as the median size of its daily moves, from 3 days on', () => {
    expect(usualMoveOfMoves([3, -6, 4])).toBe(4)
    expect(usualMoveOfMoves([3, -6, 4, -10])).toBe(5)
    expect(usualMoveOfMoves([0, 0.2, -0.1])).toBe(1)
    expect(usualMoveOfMoves([12, -4])).toBeNull()
    expect(usualMoveOf([100, 106, 100, 104])).toBe(6)
    expect(usualMoveOf([100, null, 106])).toBeNull()
  })

  it('size the guess band at about two thirds of the usual move, 7 when it is not known', () => {
    expect([null, 1, 2, 3, 6, 9, 19].map(guessBandOf)).toEqual([7, 1, 1, 2, 4, 6, 13])
  })

  it('take the usual move the screen passes, else the moves the visits saw', () => {
    const moves = [2, -5, 6].map((move, index) => ({ day: `2026-12-0${ index + 1 }`, move }))

    expect(usualMoveFor({ usualMove: 9 }, { moves })).toBe(9)
    expect(usualMoveFor({}, { moves })).toBe(5)
    expect(usualMoveFor({}, { moves: moves.slice(0, 2) })).toBeNull()
  })

  it('save the coin\'s band with the guess and settle with it', () => {
    const priced = (priceUsd) => {
      return new Map([['A', pet('A', { symbol: 'POND', move24h: 0, priceUsd, usualMove: 6 })]])
    }

    const guessed = play({ ...worldOf(), pets: priced(2) }, [guessIn, 'A', 'up'])
    const settled = resolveGuessesIn(guessed.game, priced(2.1), NOON + DAY)

    expect(guessed.game.pets.A.guess).toMatchObject({ price: 2, band: 4 })
    expect(settled.pets.A.result).toMatchObject({
      outcome: 'up',
      move: 5,
      band: 4,
      right: true,
      line: 'You said up. POND rose 5% since your guess. Up: 4% or more up.'
    })
  })

  it('settle a guess saved before bands on 7%', () => {
    const pets = new Map([['A', pet('A', { symbol: 'POND', move24h: 0, priceUsd: 2.1 })]])
    const guess = { choice: 'up', at: NOON, price: 2 }
    const game = { ...newGameBook(), pets: { A: { ...newPetGame(), guess } } }

    expect(resolveGuessesIn(game, pets, NOON + DAY).pets.A.result)
      .toMatchObject({ outcome: 'flat', band: 7, right: false })
  })

  it('wait while the price now is not known, for a guess that saved one', () => {
    const priced = (price) => new Map([['A', pet('A', { move24h: 3, priceUsd: price })]])
    const guessed = play({ ...worldOf(), pets: priced(2) }, [guessIn, 'A', 'flat'])

    expect(resolveGuessesIn(guessed.game, priced(null), NOON + DAY).pets.A.guess).not.toBeNull()
    expect(resolveGuessesIn(guessed.game, priced(2), NOON + DAY).pets.A.result)
      .toMatchObject({ move: 0, since: 'guess', right: true })
  })

  it('take no guess on an asleep coin: flat would be a free right answer', () => {
    const asleep = new Map([
      ['S', pet('S', { move24h: 0, asleep: true })],
      ['Z', pet('Z', { move24h: 0, conditions: ['asleep'] })]
    ])

    const world = { ...worldOf(), pets: asleep }

    expect(guessIn(world, 'S', 'flat').change.reason).toBe('cannotGuess')
    expect(guessIn(world, 'Z', 'flat').change.reason).toBe('cannotGuess')
  })

  it('say flat for a small move or none', () => {
    const pets = new Map([
      ['A', pet('A', { symbol: 'BEAM', move24h: 3 })],
      ['B', pet('B', { symbol: 'OAK', move24h: 0 })]
    ])

    const guessed = play(worldOf(), [guessIn, 'A', 'flat'], [guessIn, 'B', 'down'])
    const settled = resolveGuessesIn(guessed.game, pets, NOON + DAY)

    expect(settled.pets.A.result.line)
      .toBe('You said flat. BEAM rose 3% in the last 24 hours. Flat: under 7% either way.')

    expect(settled.pets.A.result.right).toBe(true)
    expect(settled.pets.B.result.line)
      .toBe('You said down. OAK did not move in the last 24 hours. Flat: under 7% either way.')
  })

  it('wait to settle while the move is not known, and take no guess on such a pet', () => {
    const guessed = play(worldOf(), [guessIn, 'A', 'flat'])
    const unknown = new Map([['A', pet('A', { move24h: null })]])

    expect(resolveGuessesIn(guessed.game, unknown, NOON + DAY).pets.A.guess).not.toBeNull()
    expect(guessIn({ ...worldOf(), pets: unknown }, 'A', 'up').change.reason).toBe('cannotGuess')
  })

  it('allow one a pet a day, 3 open per wallet, and none for stablecoins, eggs or ghosts', () => {
    const three = play(
      worldOf(),
      [guessIn, 'A', 'flat'],
      [guessIn, 'B', 'flat'],
      [guessIn, 'C', 'down']
    )

    expect(guessIn(three, 'D', 'flat').change.reason).toBe('cannotGuess')
    expect(guessIn(three, 'A', 'down').change.reason).toBe('cannotGuess')

    for (const mint of ['USD', 'EGG', 'GHOST']) {
      expect(guessIn(worldOf(), mint, 'flat').change.reason).toBe('cannotGuess')
    }

    expect(guessIn(worldOf(), 'A', 'calm').change.reason).toBe('badChoice')
  })

  it('keep a guess open while its pet is not on screen, without holding a place', () => {
    const guessed = play(worldOf(), [guessIn, 'A', 'flat'])
    const gone = new Map([['B', PETS[1]]])

    expect(resolveGuessesIn(guessed.game, gone, NOON + DAY).pets.A.guess).not.toBeNull()
  })
})

describe('goals and the gift', () => {
  const allGoals = [
    [finishLessonIn, 'average', { mistakes: 1 }],
    [answerPetQuizIn, 'A', { right: false, id: 'mood.face' }],
    [guessIn, 'B', 'up']
  ]

  it('packs the gift when all three goals are done, and it opens tomorrow', () => {
    const done = play(worldOf(), ...allGoals)

    expect(done.game.today).toMatchObject({ learn: true, care: true, guess: true })
    expect(giftOf(done.game.gift, NOON)).toEqual({
      packed: true,
      opensAt: Date.UTC(2026, 11, 8),
      ready: false,
      treats: 5
    })

    expect(openGiftIn(done).change).toEqual({ ok: false, reason: 'notReady' })

    const opened = openGiftIn({ ...done, now: Date.UTC(2026, 11, 8) })

    expect(opened.change).toEqual({ ok: true, treats: 5 })
    expect(opened.game.gift).toEqual({ step: 1, packedDay: null })
  })

  it('waits forever, then pays 7 on the seventh jar and starts a fresh page', () => {
    const waiting = { gift: { step: 6, packedDay: '2026-11-01' } }
    const opened = openGiftIn(worldOf({ game: waiting }))

    expect(opened.change.treats).toBe(7)
    expect(opened.game.gift.step).toBe(0)
  })

  it('says which action packed it', () => {
    const twoDone = play(worldOf(), ...allGoals.slice(0, 2))

    expect(guessIn(twoDone, 'B', 'up').change.giftPacked).toBe(true)
  })

  it('packs no second gift while one waits', () => {
    const waiting = { gift: { step: 2, packedDay: '2026-12-01' } }
    const done = play(worldOf({ game: waiting }), ...allGoals)

    expect(done.game.gift).toEqual(waiting.gift)
  })
})

describe('the day flame', () => {
  const dayLater = (world, days) => ({ ...world, now: NOON + days * DAY })

  const care = (mint) => [answerPetQuizIn, mint, { right: true, id: 'mood.face' }]

  it('lights once a day, on the first goal done', () => {
    const lit = play(worldOf(), [guessIn, 'A', 'flat'], care('A'))

    expect(lit.game.flame).toEqual({ days: 1, lastDay: '2026-12-07' })
  })

  it('only goes up, with no count lost for a missed day', () => {
    const flame = { days: 2, lastDay: '2026-11-01' }
    const { change, game } = answerPetQuizIn(worldOf({ game: { flame } }), 'A', { right: true })

    expect(game.flame).toEqual({ days: 3, lastDay: '2026-12-07' })
    expect(change.milestone).toBe(3)
  })

  it('says which action reached a milestone, once', () => {
    const flame = { days: 6, lastDay: '2026-12-06' }
    const world = worldOf({ game: { flame } })
    const first = guessIn(world, 'A', 'flat')
    const second = answerPetQuizIn({ ...world, game: first.game }, 'A', { right: true })
    const tomorrow = answerPetQuizIn(dayLater({ ...world, game: second.game }, 1), 'B', {})

    expect(first.change.milestone).toBe(7)
    expect(second.change.milestone).toBeNull()
    expect(tomorrow.change.milestone).toBeNull()
    expect(tomorrow.game.flame.days).toBe(8)
  })
})

describe('lucky pats', () => {
  it('give 1 bond, once a pet a day', () => {
    const first = luckyPatIn(worldOf(), 'A')
    const again = luckyPatIn({ ...worldOf(), ...first }, 'A')

    expect(first.care.A.bond).toBe(1)
    expect(again.change).toEqual({ ok: false, reason: 'patted' })
  })
})

describe('wear', () => {
  it('takes an unlocked look, bare or the kind\'s own, and refuses a locked one', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 15 } }
    const world = worldOf({ care })
    const [, second, third] = lookLadderOf('A')

    expect(wearIn(world, 'A', second).game.pets.A).toMatchObject({ wear: second, wearLevel: false })
    expect(wearIn(world, 'A', 'none').game.pets.A.wear).toBe('none')
    expect(wearIn(world, 'A', null).change).toEqual({ ok: true, wear: null })
    expect(wearIn(world, 'A', third).change).toEqual({ ok: false, reason: 'locked' })
  })

  it('takes the calendar hat once all six ladder months are cleared, on any pet', () => {
    const cleared = { plays: 1, cleared: true, best: null }
    const keys = ['climb', 'crash', 'roundTrip', 'spike', 'flat', 'nearZero']
    const ladderOf = (count) => {
      const months = Object.fromEntries(keys.slice(0, count).map((key) => [key, cleared]))

      return { plan: { ...newGameBook().plan, ladder: { from: 1, months } } }
    }

    expect(wearIn(worldOf({ game: ladderOf(5) }), 'A', 'calendarHat').change)
      .toEqual({ ok: false, reason: 'locked' })

    expect(wearIn(worldOf({ game: ladderOf(6) }), 'B', 'calendarHat').game.pets.B.wear)
      .toBe('calendarHat')
  })

  it('takes a school look once its unit is done, on any pet', () => {
    const lessons = Object.fromEntries(['mood', 'energy', 'size'].map((key) => {
      return [key, { days: 1, lastDay: '2026-12-07', perfect: false }]
    }))

    const world = worldOf({ game: { school: { lessons, quizDay: null } } })

    expect(wearIn(world, 'B', 'gradCap').change).toEqual({ ok: true, wear: 'gradCap' })
    expect(wearIn(world, 'B', 'detective').change).toEqual({ ok: false, reason: 'locked' })
    expect(wearIn(worldOf(), 'B', 'gradCap').change).toEqual({ ok: false, reason: 'locked' })
  })
})

describe('days together', () => {
  it('count a walk that earned no bond, so time with the pet is never lost', () => {
    const world = worldOf()
    const idle = { treats: 0, streak: 0, crumbs: 0, total: 20 }
    const walked = finishWalkIn(world, 'A', idle)

    expect(walked.change.bond ?? 0).toBe(0)
    expect(walked.care.A).toMatchObject({ bond: 0, daysTogether: 1 })

    const later = { ...world, game: walked.game, care: walked.care, now: world.now + 2 * DAY }

    expect(finishWalkIn(later, 'A', idle).care.A).toMatchObject({ daysTogether: 2 })
  })
})

describe('a level reached by an action', () => {
  it('puts its new look on in the same save, so a reload cannot lose it', () => {
    const world = worldOf({ game: { treats: 2 }, care: { A: { ...newCareRecord(NOON), bond: 4 } } })
    const { change, game } = giveTreatIn(world, 'A')

    expect(change).toMatchObject({ levelBefore: 1, levelAfter: 2, look: 'bow', lookWorn: true })
    expect(game.pets.A).toMatchObject({ wear: 'bow', wearLevel: true, seenLevel: 2 })
  })

  it('unlocks the looks in each pet\'s own order, the same looks for all', () => {
    const mints = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
    const firsts = mints.map((mint) => lookLadderOf(mint)[0])

    expect(new Set(firsts).size).toBeGreaterThan(3)
    expect(lookLadderOf('B')).toEqual(lookLadderOf('B'))
    expect([...lookLadderOf('B')].sort()).toEqual([...lookLadderOf('A')].sort())
  })

  it('offers the look instead when the pet wears one the player picked', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 14 } }
    const picked = { A: { ...newPetGame(), wear: 'bow', seenLevel: 2 } }
    const { change, game } = giveTreatIn(worldOf({ game: { treats: 1, pets: picked }, care }), 'A')

    expect(change).toMatchObject({ levelAfter: 3, look: lookLadderOf('A')[1], lookWorn: false })
    expect(game.pets.A).toMatchObject({ wear: 'bow', seenLevel: 3 })
  })

  it('replaces a look put on for the player (a unit or level look) by itself', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 14 } }
    const second = lookLadderOf('A')[1]

    for (const auto of [{ wear: 'chefHat', wearAuto: true }, { wear: 'bow', wearLevel: true }]) {
      const pets = { A: { ...newPetGame(), ...auto, seenLevel: 2 } }
      const { change, game } = giveTreatIn(worldOf({ game: { treats: 1, pets }, care }), 'A')

      expect(change.lookWorn).toBe(true)
      expect(game.pets.A).toMatchObject({ wear: second, wearAuto: false, wearLevel: true })
    }
  })

  it('applies the same rule to a level up from care, once the screen has shown it', () => {
    const care = { A: { ...newCareRecord(NOON), bond: 15 } }
    const second = lookLadderOf('A')[1]
    const bare = { A: { ...newPetGame(), seenLevel: 2 } }
    const picked = { A: { ...newPetGame(), wear: 'none', seenLevel: 2 } }
    const worn = seeLevelUpIn(worldOf({ game: { pets: bare }, care }), 'A')
    const offered = seeLevelUpIn(worldOf({ game: { pets: picked }, care }), 'A')

    expect(worn.change).toEqual({ ok: true, level: 3, look: second, lookWorn: true })
    expect(worn.game.pets.A).toMatchObject({ wear: second, wearLevel: true, seenLevel: 3 })
    expect(offered.change).toEqual({ ok: true, level: 3, look: second, lookWorn: false })
    expect(offered.game.pets.A).toMatchObject({ wear: 'none', seenLevel: 3 })
  })
})

describe('a refused action', () => {
  it('changes nothing', () => {
    const world = worldOf()
    const result = giveTreatIn(world, 'A')

    expect(result.game).toBe(world.game)
    expect(result.care).toBe(world.care)
  })
})

describe('daily rewards', () => {
  it.each([[3, 1], [7, 1], [14, 1], [30, 2], [60, 3], [100, 5]])(
    'awards day %i once, even after a break',
    (days, prize) => {
      const flame = { days: days - 1, lastDay: '2026-10-10' }
      const start = worldOf({ game: { flame } })
      const catchOne = { treats: 1, active: true }
      const walked = finishWalkIn(start, 'A', catchOne)
      const guess = guessIn({ ...start, game: walked.game }, 'B', 'up')

      expect(walked.change.milestone).toBe(days)
      expect(walked.game.treats).toBe(start.game.treats + 1 + prize)
      expect(guess.game.treats).toBe(walked.game.treats)
      expect(guess.change.milestone).toBeNull()
    }
  )

  it('does not light twice when the clock goes back', () => {
    const flame = { days: 6, lastDay: '2026-12-08' }
    const start = worldOf({ game: { flame } })
    const answer = answerPetQuizIn(start, 'A', { right: true })

    expect(answer.game.flame).toEqual(flame)
    expect(answer.change.milestone).toBeNull()
    expect(answer.game.treats).toBe(start.game.treats)
  })

  it('seals a full jar with a walk and pays a care answer milestone', () => {
    const flame = { days: 29, lastDay: '2026-12-05' }
    const start = worldOf({ game: { flame } })
    const answer = answerPetQuizIn(start, 'A', { right: false })
    expect(answer.game.treats).toBe(start.game.treats + 2)
    expect(answer.change.milestone).toBe(30)

    const lesson = [finishLessonIn, 'average', { mistakes: 1 }]
    const done = play(worldOf(), lesson, [guessIn, 'B', 'up'])
    const walked = finishWalkIn(done, 'A', { treats: 1, active: true })
    expect(walked.change.giftPacked).toBe(true)
    expect(walked.game.gift.packedDay).toBe('2026-12-07')
  })

  it('excludes idle walks, automatic walks and replays from care', () => {
    const start = worldOf()
    const idle = finishWalkIn(start, 'A', { treats: 0 })
    const bot = finishWalkIn(start, 'B', { treats: 2, active: false })
    const replay = finishWalkIn({ ...start, game: idle.game }, 'A', { treats: 1 })

    for (const result of [idle, bot, replay]) {
      expect(result.game.today.care).toBe(false)
      expect(result.game.flame.days).toBe(0)
    }
  })

  it('counts only opened jars toward a bigger jar', () => {
    const prizes = []
    let game = newGameBook()

    for (let index = 0; index < 14; index += 1) {
      const gift = { ...game.gift, packedDay: '2026-11-10' }
      const opened = openGiftIn(worldOf({ game: { ...game, gift } }))
      prizes.push(opened.change.treats)
      game = opened.game
      expect(openGiftIn(worldOf({ game })).change.ok).toBe(false)
    }

    expect(prizes).toEqual([5, 5, 5, 5, 5, 5, 7, 5, 5, 5, 5, 5, 5, 7])
  })
})
