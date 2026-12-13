import { describe, expect, it } from 'vitest'
import { LESSONS, LESSON_KEYS, lessonOf } from '@/app/lib/school/lessons'
import { isGhost, numberOf, rngOf } from '@/app/lib/school/numbers'
import {
  REAL_WALLET_CARDS,
  REAL_WALLET_DAY,
  REAL_WALLET_PETS
} from '@/app/lib/school/realWallet.fixture'

// A wallet like a real one (realWallet.fixture.js): per lesson, the first two rounds of one day,
// how many questions are about the player's own coins, about example pets, or about no pet.
// BEFORE is the school before the rule moved, AFTER is with the moved rule and the wallet
// makers (ghosts.restAll, pools.sheetSale, swings.walletMove). AFTER's own counts are the floor:
// a drop means a lesson asks a real wallet less about itself, so look before lowering one.
const BEFORE = {
  average: { own: 8, example: 0, none: 0 },
  dips: { own: 3, example: 5, none: 0 },
  plans: { own: 7, example: 0, none: 1 },
  mood: { own: 4, example: 4, none: 0 },
  energy: { own: 7, example: 1, none: 0 },
  size: { own: 5, example: 3, none: 0 },
  pools: { own: 8, example: 0, none: 0 },
  holders: { own: 8, example: 0, none: 0 },
  keys: { own: 4, example: 2, none: 2 },
  trims: { own: 7, example: 1, none: 0 },
  tooBig: { own: 8, example: 0, none: 0 },
  ghosts: { own: 5, example: 0, none: 3 },
  comebacks: { own: 6, example: 2, none: 0 },
  swings: { own: 2, example: 6, none: 0 },
  chasing: { own: 2, example: 6, none: 0 },
  slippage: { own: 7, example: 1, none: 0 },
  fees: { own: 6, example: 0, none: 2 },
  newCoins: { own: 5, example: 0, none: 3 },
  together: { own: 1, example: 1, none: 6 },
  stablecoins: { own: 0, example: 2, none: 6 },
  time: { own: 0, example: 1, none: 7 }
}

// Plans has one own question less than after item 13: a question never mixes own and example
// pets now, and the wallet's own faces cannot answer plans.swingsMore, so it is asked about
// examples only and takes the place of an own question.
const AFTER = {
  average: { own: 8, example: 0, none: 0 },
  dips: { own: 3, example: 5, none: 0 },
  plans: { own: 6, example: 1, none: 1 },
  mood: { own: 4, example: 4, none: 0 },
  energy: { own: 7, example: 1, none: 0 },
  size: { own: 5, example: 3, none: 0 },
  pools: { own: 8, example: 0, none: 0 },
  holders: { own: 8, example: 0, none: 0 },
  keys: { own: 4, example: 2, none: 2 },
  trims: { own: 7, example: 1, none: 0 },
  tooBig: { own: 8, example: 0, none: 0 },
  ghosts: { own: 6, example: 0, none: 2 },
  comebacks: { own: 6, example: 2, none: 0 },
  swings: { own: 2, example: 6, none: 0 },
  chasing: { own: 2, example: 6, none: 0 },
  slippage: { own: 7, example: 1, none: 0 },
  fees: { own: 6, example: 0, none: 2 },
  newCoins: { own: 4, example: 1, none: 3 },
  together: { own: 1, example: 1, none: 6 },
  stablecoins: { own: 0, example: 2, none: 6 },
  time: { own: 0, example: 1, none: 7 }
}

// Each lesson opens on an idea question (no pet), asks at most 2 sums of different kinds, and a
// sum on a coin under $0.002 is asked about an example instead (its prices would run to 7
// decimals or more). So own counts are low where the lessons are mostly sums on tiny coins
// (size, trims, chasing, comebacks). Energy's two compares (more money traded, bigger trades)
// count as sums, so its rounds ask 2 sums. Together's day list (howManyFell) shows the wallet's
// own coins in the prompt and counts as none here. The wallet holds one stablecoin, on $1, which
// teaches, so Stablecoins asks about sample or made-up ones. together.otherWay reads faces, and
// the wallet's 3 own coins that moved are all calm, so Together has no own question here and
// asks the made-up mixedDay sum instead. These counts are the floor.
const FLOOR = {
  average: { own: 6, example: 0, none: 2 },
  dips: { own: 3, example: 3, none: 2 },
  plans: { own: 6, example: 1, none: 1 },
  mood: { own: 4, example: 4, none: 0 },
  energy: { own: 4, example: 2, none: 2 },
  size: { own: 2, example: 2, none: 4 },
  pools: { own: 8, example: 0, none: 0 },
  holders: { own: 8, example: 0, none: 0 },
  keys: { own: 4, example: 2, none: 2 },
  trims: { own: 4, example: 2, none: 2 },
  tooBig: { own: 7, example: 0, none: 1 },
  ghosts: { own: 6, example: 0, none: 2 },
  comebacks: { own: 4, example: 2, none: 2 },
  swings: { own: 2, example: 6, none: 0 },
  chasing: { own: 1, example: 3, none: 4 },
  slippage: { own: 6, example: 1, none: 1 },
  fees: { own: 5, example: 0, none: 3 },
  newCoins: { own: 5, example: 0, none: 3 },
  together: { own: 0, example: 0, none: 8 },
  stablecoins: { own: 0, example: 2, none: 6 },
  time: { own: 0, example: 1, none: 7 }
}

// The questions that ask a coin's day move, or lean on it.
const MOVE_IDS = [
  'mood.face',
  'mood.didBetter',
  'mood.movedMore',
  'mood.isUp',
  'mood.guessMove',
  'dips.dayKind',
  'dips.moreCoins',
  'dips.fellMore',
  'plans.bestDay',
  'plans.swingsMore',
  'trims.roseMost',
  'comebacks.backUp',
  'comebacks.twoDays',
  'comebacks.needsMost',
  'swings.afterSwing',
  'swings.guessDollars',
  'swings.sameSwing',
  'swings.swungMore',
  'swings.walletMove',
  'chasing.fewestCoins',
  'newCoins.priceSaysLittle',
  'together.otherWay',
  'together.howManyFell',
  'time.liveThree'
]

const WALLET = {
  ghosts: REAL_WALLET_PETS.filter(isGhost).length,
  coins: REAL_WALLET_CARDS.length
}

const petOf = new Map(REAL_WALLET_PETS.map((pet) => [pet.address, pet]))

const roundsOf = (key, rounds) => rounds.map((round) => {
  return lessonOf(key, REAL_WALLET_PETS, REAL_WALLET_DAY, round, WALLET)
})

const questionsOf = (key, rounds) => roundsOf(key, rounds).flatMap((lesson) => lesson.questions)

const refsOf = (question) => [question.pet, ...(question.options ?? [])].filter((ref) => ref?.mint)

const kindOf = (question) => {
  const refs = refsOf(question)
  if (refs.length === 0) return 'none'

  return refs.some((ref) => ref.example) ? 'example' : 'own'
}

const countsOf = (key) => {
  const counts = { own: 0, example: 0, none: 0 }

  for (const question of questionsOf(key, [0, 1])) counts[kindOf(question)] += 1

  return counts
}

const textsOf = (question) => [
  question.prompt,
  question.clue,
  question.why,
  ...(question.options ?? []).map((option) => option.text)
].filter((text) => typeof text === 'string')

// "From $0.00000000066 to $0.00000000066 is 0%": the two prices print the same. A price can end
// a sentence, so a last . , or : is not part of it.
const priceIn = (word) => word.replace(/[.,:]$/, '')

const sameFromTo = (text) => [...text.matchAll(/[Ff]rom (\S+) to (\S+)/g)]
  .filter(([, from, to]) => priceIn(from) === priceIn(to))
  .map(([match]) => match)

const ownPetsOf = (question) => {
  return refsOf(question)
    .filter((ref) => !ref.example)
    .map((ref) => petOf.get(ref.mint))
    .filter(Boolean)
}

const isStill = (pet) => Math.abs(numberOf(pet, 'change24h') ?? 0) < 1

describe('a real-like wallet in school', () => {
  const ALL_ROUNDS = [0, 1, 2, 3]
  const everyQuestion = LESSON_KEYS.flatMap((key) => questionsOf(key, ALL_ROUNDS))

  it('keeps the before and after tables for every lesson', () => {
    expect(Object.keys(BEFORE).sort()).toEqual([...LESSON_KEYS].sort())
    expect(Object.keys(AFTER).sort()).toEqual([...LESSON_KEYS].sort())
    expect(Object.keys(FLOOR).sort()).toEqual([...LESSON_KEYS].sort())
  })

  it.each(LESSON_KEYS)('asks %s about its own coins at least as often as the floor', (key) => {
    expect(countsOf(key).own).toBeGreaterThanOrEqual(FLOOR[key].own)
  })

  // The same total as before, but BEFORE counted 4 questions on coins that did not move (mood.face
  // "TINY1 is 0%", mood.guessMove TINY5 +0.1%, dips.dayKind TINY4 -0.3%, newCoins.priceSaysLittle
  // TINY2 +0.2%). AFTER asks about the wallet's ghosts, big bag and share of the wallet instead.
  it('asks about its own coins as often as the floor, across the lessons', () => {
    const ownIn = (table) => Object.values(table).reduce((sum, row) => sum + row.own, 0)
    const now = LESSON_KEYS.reduce((sum, key) => sum + countsOf(key).own, 0)

    // One less: the plans.swingsMore question above. The floor trades own sums for idea questions.
    expect(ownIn(AFTER)).toBeGreaterThanOrEqual(ownIn(BEFORE) - 1)
    expect(now).toBeGreaterThanOrEqual(ownIn(FLOOR))
  })

  it('asks the new wallet questions about its own coins', () => {
    const asked = (id) => everyQuestion.filter((question) => question.id === id)
    const wallet = ['ghosts.restAll', 'pools.sheetSale', 'swings.walletMove']

    for (const id of wallet) {
      expect(asked(id).length, id).toBeGreaterThan(0)
      expect(asked(id).every((question) => kindOf(question) === 'own'), id).toBe(true)
    }
  })

  it('never shows a move from a price to the same price', () => {
    const problems = everyQuestion.flatMap((question) => {
      return textsOf(question).flatMap(sameFromTo).map((match) => `${ question.id }: ${ match }`)
    })

    expect(problems).toEqual([])
  })

  it('never asks the day move of its own coin that moved under 1%', () => {
    const isMoveQuestion = (question) => MOVE_IDS.includes(question.id)
    const problems = everyQuestion.filter(isMoveQuestion).flatMap((question) => {
      return ownPetsOf(question).filter(isStill).map((pet) => `${ question.id }: ${ pet.symbol }`)
    })

    expect(everyQuestion.some(isMoveQuestion)).toBe(true)
    expect(problems).toEqual([])
  })
})

// Every maker over many seeds, on the real wallet and on its ghosts alone (where examples stand
// in for most questions): a question is about the wallet's own pets or about example pets, never
// both, and an example pet is never called the player's.
describe('own pets and example pets on a real wallet', () => {
  const SEEDS = Array.from({ length: 30 }, (_, index) => `seed ${ index }`)
  const WALLETS = [REAL_WALLET_PETS, REAL_WALLET_PETS.filter(isGhost)]

  const questionsIn = (pets) => LESSONS.flatMap((lesson) => {
    return Object.entries(lesson.makers).flatMap(([id, make]) => SEEDS.map((seed) => {
      const question = make(pets, REAL_WALLET_DAY, { rng: rngOf(`${ id }|${ seed }`) })

      return question ? { ...question, id: `${ lesson.key }.${ id }` } : null
    }))
  }).filter(Boolean)

  const questions = WALLETS.flatMap(questionsIn)

  const petsOf = (question) => {
    return [question.pet, ...(question.options ?? []).filter((option) => option.mint)]
      .filter(Boolean)
  }

  const isMixed = (question) => {
    const kinds = new Set(petsOf(question).map((pet) => pet.example === true))

    return kinds.size > 1
  }

  // "Your POND", "your bag", "your wallet": words that say the pet is the player's.
  const CALLS_IT_YOURS = /\b[Yy]our (bag|wallet)\b|\bYour [A-Z0-9]{2,}\b/

  const isAboutExamples = (question) => {
    const pets = petsOf(question)

    return pets.length > 0 && pets.every((pet) => pet.example === true)
  }

  const callsAnExampleYours = (question) => {
    const texts = [question.prompt, question.voice, question.why].filter(Boolean)

    return isAboutExamples(question) && texts.some((text) => CALLS_IT_YOURS.test(text))
  }

  it('builds questions about example pets too', () => {
    expect(questions.some((question) => question.pet?.example === true)).toBe(true)
  })

  it('never mixes own pets and example pets in one question', () => {
    expect([...new Set(questions.filter(isMixed).map((question) => question.id))]).toEqual([])
  })

  it('never calls an example pet yours', () => {
    const ids = questions.filter(callsAnExampleYours).map((question) => question.id)

    expect([...new Set(ids)]).toEqual([])
  })
})

// A retry after a miss asks the same maker about another coin, and another own coin comes
// first. Worked sums are asked as choices, which a few own coins can't build (their wrong
// options read too close), and a round after another asks no question with its numbers again.
// A pick or an order asked again about the same coins in another order shows its answer on
// the miss instead (29 here). So 131 retries go to own coins and 9 to example pets (133 and 10
// before Mood, Dips and Swings each got a chart maker, which changed the order their makers are
// drawn in; this wallet has no daily prices, so it is asked no chart question. Then 132 and 27
// before Mood and Size each got an order maker: its two questions here show their answer).
const RETRIES = { ownToOwn: 131, ownToExample: 9, revealedAtMost: 29 }

describe('a retry on a real wallet', () => {
  const questions = LESSON_KEYS.flatMap((key) => questionsOf(key, [0, 1, 2, 3]))
  const owned = questions.filter((question) => kindOf(question) === 'own')

  // A pick or an order with no other coin to ask about shows its answer on a miss (reveal),
  // with no retry.
  const retried = owned.filter((question) => question.retry !== null)
  const retryKinds = retried.map((question) => kindOf(question.retry))

  it('asks about another own coin before an example pet', () => {
    const toOwn = retryKinds.filter((kind) => kind === 'own').length
    const toExample = retryKinds.filter((kind) => kind === 'example').length

    expect(toOwn).toBeGreaterThanOrEqual(RETRIES.ownToOwn)
    expect(toExample).toBeLessThanOrEqual(RETRIES.ownToExample)
    expect(owned.length - retried.length).toBeLessThanOrEqual(RETRIES.revealedAtMost)
  })

  it('never asks a missed pick or order again about the same coins in another order', () => {
    const isPick = (question) => ['pick', 'order'].includes(question.type)
    const mintsIn = (question) => (question.options ?? []).map((option) => option.mint).sort()
    const isSameCoins = (question) => {
      return question.retry !== null && mintsIn(question).join() === mintsIn(question.retry).join()
    }

    const isRevealed = (question) => question.reveal === true
    const unretried = questions.filter((question) => question.retry === null)

    expect(questions.filter(isPick).filter(isSameCoins)).toEqual([])
    expect(unretried.every(isPick)).toBe(true)
    expect(unretried.every(isRevealed)).toBe(true)
  })
})
