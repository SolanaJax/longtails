import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { LESSONS, lessonOf } from '@/app/lib/school/lessons'
import { isGhost, rngOf } from '@/app/lib/school/numbers'
import {
  REAL_WALLET_CARDS,
  REAL_WALLET_DAY,
  REAL_WALLET_PETS
} from '@/app/lib/school/realWallet.fixture'

// Unit 7, "The long game": Together, Stablecoins and Time, on the sample days 1 to 12, the
// real-like wallet and a wallet with no pets, every round a player can replay in a day.
const KEYS = ['together', 'stablecoins', 'time']

const sampleOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

const utcDayOf = (day) => `2026-12-${ String(day).padStart(2, '0') }`

const REAL_WALLET = {
  ghosts: REAL_WALLET_PETS.filter(isGhost).length,
  coins: REAL_WALLET_CARDS.length
}

const WALLETS = [
  ...Array.from({ length: 12 }, (_, index) => {
    return [`sample day ${ index + 1 }`, sampleOn(index + 1), utcDayOf(index + 1), {}]
  }),
  ['real wallet', REAL_WALLET_PETS, REAL_WALLET_DAY, REAL_WALLET],
  ['no pets', [], utcDayOf(1), {}]
]

const ROUNDS = [0, 1, 2, 3]

const CASES = KEYS.flatMap((key) => WALLETS.map(([name, pets, day, wallet]) => {
  return [key, name, pets, day, wallet]
}))

const roundsOf = (key, pets, day, wallet) => {
  return ROUNDS.map((round) => lessonOf(key, pets, day, round, wallet))
}

const isSum = (question) => typeof question.sum === 'string'

// A round opens on an idea question, else, once the day has asked them all, on one with no sum
// and no slider (mixOf's openers).
const isOpener = (question) => !isSum(question) && question.type !== 'guess'

const textsOf = (question) => [
  question.prompt,
  question.voice,
  question.clue,
  question.why,
  ...(question.options ?? []).flatMap((option) => [option.text, option.note])
].filter((text) => typeof text === 'string')

// Words the long game never says: "always" where it means "often", a stablecoin "backed by"
// something as a fact, prices that go up over time, and buy or sell advice.
const NEVER_SAID = [
  /\balways\b/i,
  /\bbacked by\b/i,
  /\b(prices?|coins?|markets?)\b[^.]*\b(go|goes|rise|rises|grow|grows)\b[^.]*\bover time\b/i,
  /\b(you should|should buy|should sell|time to buy|time to sell|buy the dip)\b/i
]

const exampleOf = (lookup) => (mint) => lookup.get(mint)?.example === true

const mintsShown = (question) => [
  question.pet?.mint,
  question.fact?.mint,
  ...(question.fact?.shows ?? []),
  ...(question.options ?? []).map((option) => option.mint)
].filter(Boolean)

// A question about example pets, or a sum made up for the question, says so: "Say you hold",
// "sample coins", "a sample coin".
const MARKED = /\bSay\b|\b[Ss]ample\b/

const unmarkedIn = (question, isExample) => {
  const mints = mintsShown(question)
  const isOnExamples = mints.length > 0 && mints.every(isExample)
  const isMadeUpSum = mints.length === 0 && isSum(question)
  const isMarked = MARKED.test(question.prompt) || MARKED.test(question.voice ?? '')

  return (isOnExamples || isMadeUpSum) && !isMarked
}

const SENTENCE_END = /[.!?](?=\s|$)/

const wordsIn = (text) => text.trim().split(/\s+/).length

describe('the long game', () => {
  it('is unit 7, three lessons, in this order', () => {
    const unit = LESSONS.filter((lesson) => lesson.unit === 7).map((lesson) => lesson.key)

    expect(unit).toEqual(KEYS)
    expect(LESSONS.at(-1).key).toBe('time')
  })

  it.each(CASES)('%s on %s asks 4 questions a round, with no sum first', (key, _, pets, day,
    wallet) => {
    const problems = roundsOf(key, pets, day, wallet).flatMap((lesson, round) => {
      const [first] = lesson.questions
      const isFirstIdea = round > 0 || first?.fact.rule === 'constant'

      return [
        lesson.questions.length === 4 ? null : `round ${ round }: ${ lesson.questions.length }`,
        isOpener(first) && isFirstIdea ? null : `round ${ round } opens on ${ first?.id }`
      ].filter(Boolean)
    })

    expect(problems).toEqual([])
  })

  it.each(CASES)('%s on %s asks at most 2 sums of 2 kinds and 1 true or false', (key, _, pets,
    day, wallet) => {
    const problems = roundsOf(key, pets, day, wallet).flatMap((lesson, round) => {
      const sums = lesson.questions.filter(isSum).map((question) => question.sum)
      const truths = lesson.questions.filter((question) => question.type === 'truth')
      const types = new Set(lesson.questions.map((question) => question.type))

      return [
        sums.length <= 2 ? null : `round ${ round }: ${ sums.length } sums`,
        new Set(sums).size === sums.length ? null : `round ${ round }: two ${ sums[0] } sums`,
        truths.length <= 1 ? null : `round ${ round }: ${ truths.length } true or false`,
        types.size >= 2 ? null : `round ${ round }: one type`
      ].filter(Boolean)
    })

    expect(problems).toEqual([])
  })

  it.each(CASES)('%s on %s keeps to its words and marks its examples', (key, _, pets, day,
    wallet) => {
    const lessons = roundsOf(key, pets, day, wallet)
    const lookup = new Map(pets.map((pet) => [pet.address, pet]))
    const isExample = (mint) => !lookup.has(mint) || exampleOf(lookup)(mint)
    const questions = lessons.flatMap((lesson) => lesson.questions)
    const texts = [lessons[0].idea, ...questions.flatMap(textsOf)]
    const said = texts.filter((text) => NEVER_SAID.some((words) => words.test(text)))
    const unmarked = questions.filter((question) => unmarkedIn(question, isExample))

    expect(said).toEqual([])
    expect(unmarked.map((question) => question.prompt)).toEqual([])
  })

  it.each(CASES)('%s on %s says its idea in 2 sentences about the teacher', (key, _, pets, day,
    wallet) => {
    const { idea, teacher } = lessonOf(key, pets, day, 0, wallet)
    const sentences = idea.split(SENTENCE_END).map((text) => text.trim()).filter(Boolean)

    expect(sentences).toHaveLength(2)
    expect(wordsIn(sentences[0])).toBeLessThanOrEqual(18)
    expect(sentences[1]).toContain(teacher.name)
    expect(idea).toMatch(/\d/)
  })
})

describe('the long game on a real-like wallet', () => {
  const ideaOf = (key) => lessonOf(key, REAL_WALLET_PETS, REAL_WALLET_DAY, 0, REAL_WALLET).idea

  it('counts the wallet\'s own coins that went the teacher\'s way', () => {
    expect(ideaOf('together')).toBe('Coins often rise and fall on the same day, so coins that ' +
      'move together are not separate bets. Today 4 of your 7 coins that moved fell, GRIFT ' +
      'among them: -12%.')
  })

  it('shows the wallet\'s own stablecoin on $1', () => {
    expect(ideaOf('stablecoins')).toBe('A stablecoin is meant to stay at $1, so it is for ' +
      'standing still, not for growing. USDC is at $1.00 today, right on $1.')
  })

  it('multiplies the teacher\'s own day three times', () => {
    expect(ideaOf('time')).toBe('Ups and downs multiply, they do not add: +10% three times on ' +
      '$100 is $133.10, not $130. Three days like GRIFT today, -12% each, would turn $100 into ' +
      '$68.15, not $64.00.')
  })

  it('asks about a stablecoin off $1 even when the wallet has none', () => {
    const questions = ROUNDS.flatMap((round) => {
      return lessonOf('stablecoins', REAL_WALLET_PETS, REAL_WALLET_DAY, round, REAL_WALLET)
        .questions
    })

    const ids = new Set(questions.map((question) => question.id))

    expect(ids.has('stablecoins.worthAt')).toBe(true)
    expect(ids.has('stablecoins.slipSign')).toBe(true)
  })
})

describe('a made-up stablecoin slip', () => {
  const make = (name) => LESSONS.find((lesson) => lesson.key === 'stablecoins').makers[name]

  // SUSD, the one stablecoin off $1, teaches and rests, and the sample SUSD is the one held, so
  // no pet can stand in: the question makes one up and says "Say you hold".
  const resting = (pet) => (pet.symbol === 'SUSD' ? { ...pet, resting: true } : pet)
  const pets = sampleOn(1).map(resting)

  it.each(['slipSign', 'worthAt', 'slipShare'])('%s says it is made up', (name) => {
    const question = make(name)(pets, utcDayOf(1), { rng: rngOf(name) })

    expect(question.pet).toBe(null)
    expect(question.prompt).toMatch(/^Say you hold/)
    expect(question.fact.mint).toBeUndefined()
  })
})
