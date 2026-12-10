import { describe, expect, it } from 'vitest'
import { DEMO_CARDS } from '@/app/lib/demo'
import { BUNDLED_NUMBERS, bundledDailyOf, DAILY_COINS } from '@/app/lib/daily'
import { averageOf, planDaysOf, printedOf } from '@/app/lib/plan/round'
import { seedOf } from '@/app/lib/pet/engine/seed'
import { habitatCardOf } from '@/app/lib/share/build'
import { drawnStateOf } from '@/app/lib/share/draw'
import { buysOf, mealDaysOf, paidOfBuys } from '@/app/lib/share/buys'
import {
  dailyAnswerCardOf,
  dailyCardOf,
  dailyPointsOf,
  dailyReadyLineOf,
  dailyResultOf,
  loadDailyMonth,
  squaresOf
} from '@/app/lib/share/daily'
import {
  answerCardOf,
  answerResultOf,
  duelCardOf,
  duelDaysOf,
  duelReadyLineOf,
  isDuelSound,
  rivalOf
} from '@/app/lib/share/duel'
import { sharePriceOf } from '@/app/lib/share/fields'
import { wordsOf, xLengthOf } from '@/app/lib/share/links'
import { cardOfCode, codeOf, isSoundCard } from '@/app/lib/share/payload'
import { smallPetOf } from '@/app/lib/share/pet'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'
import { shareImageSvg } from '@/app/lib/share/image'
import { cardViewOf } from '@/app/lib/share/view'

// The reply loop: a challenge carries the sender's buys, the friend plays it and sends back an
// answer with both rounds in it, and the sender opens the answer without playing. The daily
// month link does the same on a real month, its coin hidden.

const MONTH = { month: 'crash', price: 0.0234 }

const DAYS = duelDaysOf(MONTH)

const SENDER = [{ day: 3, usd: 2 }, { day: 9, usd: 3 }, { day: 17, usd: 2 }, { day: 29, usd: 3 }]
const FRIEND = [{ day: 1, usd: 1 }, { day: 6, usd: 4 }, { day: 12, usd: 3 }, { day: 24, usd: 2 }]

const PET = SAMPLE_CARDS[0].card.pet

// Long dashes, built from their code points so this file has none in it.
const DASHES = new RegExp(`[${ String.fromCodePoint(0x2013, 0x2014) }]`)

const roundOn = (days, spend, fed = 7) => ({ paid: paidOfBuys(days, spend), fed, spend })

const sampleOf = (label) => SAMPLE_CARDS.find((row) => row.label === label).card

const textsOf = (card) => {
  const words = wordsOf(card)

  return [words.title, words.stat, words.line, ...words.chips, ...words.posts]
}

describe('the buys in a code', () => {
  it('merge a day bought twice, drop empty days and keep day order', () => {
    const spend = [{ day: 9, usd: 3 }, { day: 3, usd: 1 }, { day: 3, usd: 1 }, { day: 20, usd: 0 }]

    expect(buysOf([...spend, { day: 29, usd: 5 }])).toEqual([
      { day: 3, usd: 2 },
      { day: 9, usd: 3 },
      { day: 29, usd: 5 }
    ])

    expect(buysOf(spend)).toBeNull()
    expect(buysOf(null)).toBeNull()
    expect(mealDaysOf(SENDER)).toHaveLength(10)
  })

  it('pay the price the card says, so a link cannot claim a better one', () => {
    const card = duelCardOf({ ...MONTH, result: roundOn(DAYS, SENDER), pet: PET })
    const cheaper = { ...card, paid: sharePriceOf(card.paid * 0.9) }
    const moved = { ...card, buys: [{ day: 2, usd: 2 }, ...SENDER.slice(1)] }
    const short = { ...card, buys: SENDER.slice(1) }
    const backwards = { ...card, buys: [...SENDER].reverse() }

    // Day 3's 5 dollars written as two rows: the same price paid, so only the day order turns
    // it away.
    const merged = [{ day: 3, usd: 5 }, ...SENDER.slice(2)]
    const mergedCard = duelCardOf({ ...MONTH, result: roundOn(DAYS, merged), pet: PET })
    const split = [{ day: 3, usd: 2 }, { day: 3, usd: 3 }, ...SENDER.slice(2)]
    const twice = { ...mergedCard, buys: split }

    expect(isSoundCard(mergedCard)).toBe(true)

    expect(isSoundCard(card)).toBe(true)
    expect(cardOfCode(codeOf(card))).toEqual(card)

    const tampered = [cheaper, moved, short, backwards, twice]

    tampered.forEach((bad) => {
      expect(isSoundCard(bad)).toBe(false)
      expect(codeOf(bad)).toBeNull()
    })
  })

  it('show as 30 squares that X counts as 60 characters', () => {
    const squares = squaresOf(SENDER)

    expect([...squares]).toHaveLength(30)
    expect([...squares].filter((square) => square === '\u{1F7E9}')).toHaveLength(4)
    expect(xLengthOf(squares)).toBe(60)
    expect(xLengthOf('Longtails, 30 days.')).toBe(19)
  })
})

describe('a challenge and its answer', () => {
  const challenge = duelCardOf({ ...MONTH, result: roundOn(DAYS, SENDER), pet: PET })

  it('plays against the sender\'s buys, and an old code against their price alone', () => {
    const old = sampleOf('Duel, a link from before buys')

    expect(rivalOf(challenge, 'Your friend')).toEqual({
      label: 'Your friend',
      paid: challenge.paid,
      buys: SENDER
    })

    expect(rivalOf(old, 'Your friend')).toEqual({ label: 'Your friend', paid: old.paid })
  })

  it('still opens a code made before buys and pets, as the same code', () => {
    const { buys: _buys, pet: _pet, ...before } = challenge
    const old = { ...before, paid: sharePriceOf(averageOf(DAYS, [4, 8])) }

    expect(cardOfCode(codeOf(old))).toEqual({ ...old, buys: null, pet: null })
    expect(codeOf(old)).toBe(codeOf({ ...old, buys: null, pet: null }))
    expect(isDuelSound(old)).toBe(true)
  })

  it('writes a pet with no buys before it, and reads both back', () => {
    const old = sampleOf('Duel, a link from before buys')
    const withPet = { ...old, pet: PET }

    expect(cardOfCode(codeOf(withPet))).toEqual(withPet)
    expect(codeOf(withPet).length).toBeGreaterThan(codeOf(old).length)
  })

  it('is a new kind, so a code says "play this" or "here is my answer"', () => {
    const answer = answerCardOf(challenge, roundOn(DAYS, FRIEND, 10))

    expect(answer).toMatchObject({ kind: 'answer', buys: SENDER, backBuys: FRIEND, pet: PET })
    expect(cardOfCode(codeOf(answer))).toEqual(answer)
    expect(cardViewOf(codeOf(answer)).title).toBe('I played your month')
    expect(cardViewOf(codeOf(challenge)).title).toBe('Same month, your turn')
  })

  it('turns away an answer whose second round does not pay its price', () => {
    const answer = answerCardOf(challenge, roundOn(DAYS, FRIEND, 10))
    const bragging = { ...answer, backPaid: sharePriceOf(answer.backPaid * 0.8) }

    expect(codeOf(bragging)).toBeNull()
    expect(answerCardOf(challenge, { ...roundOn(DAYS, FRIEND), fed: 0 })).toBeNull()
  })

  it('shows the sender both rounds, the sender as "you"', () => {
    const answer = answerCardOf(challenge, roundOn(DAYS, FRIEND, 10))
    const result = answerResultOf(answer)
    const senderPaidLess = answer.paid < answer.backPaid

    expect(result.you.fed).toBe(challenge.fed)
    expect(result.friend.fed).toBe(10)
    expect(result.between.who).toBe(senderPaidLess ? 'you' : 'friend')
    expect(result.luck).toMatch(/luck/)
  })

  it('answers an old code too, with only the friend\'s buys', () => {
    const old = sampleOf('Duel, a link from before buys')
    const days = duelDaysOf(old)
    const answer = answerCardOf(old, roundOn(days, FRIEND, 10))

    expect(answer).toMatchObject({ buys: null, backBuys: FRIEND, pet: null })
    expect(cardOfCode(codeOf(answer))).toEqual(answer)
  })
})

describe('the ready line a friend reads', () => {
  const challenge = duelCardOf({ ...MONTH, result: roundOn(DAYS, SENDER), pet: PET })
  const old = sampleOf('Duel, a link from before buys')
  const daily = sampleOf('Daily month')
  const lines = [duelReadyLineOf(challenge), duelReadyLineOf(old), dailyReadyLineOf(daily)]

  it('says who sent it, what it is, about how long, and no wallet', () => {
    lines.forEach((line) => {
      expect(line).toMatch(/^Your friend played /)
      expect(line).toContain('about 35 seconds, no wallet')
      expect(line).not.toMatch(DASHES)
    })

    expect(lines[0]).toContain('made-up month with OAK.')
    expect(lines[0]).toContain('Their buys show at the end.')
    expect(lines[1]).toContain('Their price shows at the end.')
    expect(lines[2]).toContain(`daily month ${ daily.number }`)
    expect(lines[2]).toContain('its name hidden')
  })
})

describe('the result words', () => {
  const planCard = (outcome) => ({ kind: 'plan', outcome, by: 120, pet: PET })

  it('say who paid less on a loss and colour a win, a loss and a tie apart', () => {
    expect(wordsOf(planCard('won'))).toMatchObject({ stat: '12% less', tone: 'won' })
    expect(wordsOf(planCard('lost'))).toMatchObject({ stat: 'Plan paid less', tone: 'lost' })
    expect(wordsOf({ ...planCard('tie'), by: 0 })).toMatchObject({
      stat: 'Same as plan',
      tone: 'tie'
    })
  })

  it('keep the luck line whole on the picture of every result', () => {
    const RESULT_KINDS = ['plan', 'duel', 'answer', 'daily', 'dailyAnswer']
    const isResult = ({ card }) => RESULT_KINDS.includes(card.kind)

    SAMPLE_CARDS.filter(isResult).forEach(({ card }) => {
      expect(shareImageSvg(cardViewOf(codeOf(card)))).toContain('luck')
    })
  })

  it('never say "my coins" on a card that may show the sample', () => {
    SAMPLE_CARDS.forEach(({ card }) => {
      textsOf(card).forEach((text) => expect(text).not.toMatch(/my (own )?coins/i))
    })
  })
})

describe('the daily month link', () => {
  const number = BUNDLED_NUMBERS[0]
  const answer = bundledDailyOf(number)
  const days = dailyPointsOf(answer)
  const plan = averageOf(days, planDaysOf(days.length))
  const sent = { ...roundOn(days, SENDER), planPaid: plan }
  const card = dailyCardOf({ number, result: sent, pet: PET })
  const coinWords = DAILY_COINS.flatMap((coin) => [coin.symbol, coin.name])
  const isCoinWord = (text) => (word) => text.includes(word)

  it('falls back to the bundled month, and is no dead end for a day not out yet', async () => {
    const day = Date.parse(`${ answer.day }T12:00:00Z`)
    const refused = async () => ({ ok: false })
    const broken = async () => {
      throw new Error('offline')
    }

    expect(await loadDailyMonth(number, { now: day, fetcher: refused })).toMatchObject({ days })
    expect(await loadDailyMonth(number, { now: day, fetcher: broken })).toMatchObject({ days })
    expect(await loadDailyMonth(number + 1, { now: day, fetcher: refused })).toEqual({
      notYet: true
    })

    expect(await loadDailyMonth(30000, { now: Date.parse('2300-01-01'), fetcher: refused }))
      .toEqual({ failed: true })
  })

  it('plays the scaled month, day 1 at $1.00', () => {
    expect(days).toHaveLength(30)
    expect(days[0].close).toBe(1)
  })

  it('carries the number, both prices and the buys, never the coin', () => {
    expect(card).toEqual({
      kind: 'daily',
      number,
      paid: sharePriceOf(printedOf(sent.paid)),
      planPaid: sharePriceOf(printedOf(plan)),
      buys: SENDER,
      pet: PET
    })

    expect(cardOfCode(codeOf(card))).toEqual(card)
    textsOf(card).forEach((text) => expect(coinWords.some(isCoinWord(text))).toBe(false))
  })

  it('posts the number, the squares and one result line inside 200 characters', () => {
    const { posts, squares } = wordsOf(card)

    expect(squares).toHaveLength(30)
    posts.forEach((post) => {
      expect(post).toContain(`aily month ${ number }`)
      expect(post).toContain(squaresOf(SENDER))
      expect(post).toMatch(/luck/i)
      expect(xLengthOf(post)).toBeLessThanOrEqual(200)
    })
  })

  it('works both rounds out again from the buys on the month, never from the link', () => {
    const result = dailyResultOf(days, { buys: FRIEND }, { buys: card.buys })

    expect(result.friend.paid).toBe(paidOfBuys(days, SENDER))
    expect(result.you.paid).toBe(paidOfBuys(days, FRIEND))
    expect(result.plan.paid).toBe(plan)
    expect(result.between.who).toBe(result.you.paid < result.friend.paid ? 'you' : 'friend')
  })

  it('answers with both rounds and the same number', () => {
    const back = dailyAnswerCardOf(card, roundOn(days, FRIEND, 9))

    expect(back).toMatchObject({
      kind: 'dailyAnswer',
      number,
      buys: SENDER,
      backBuys: FRIEND,
      pet: PET
    })

    expect(cardOfCode(codeOf(back))).toEqual(back)
    expect(wordsOf(back).title).toBe(`Daily month ${ number }: my answer`)
    expect(dailyAnswerCardOf(card, { ...roundOn(days, FRIEND), fed: 0 })).toBeNull()
  })
})

describe('a small pet beside the habitat\'s main one', () => {
  const coin = { ...DEMO_CARDS.nervousToken.state, address: SAMPLE_CARDS[1].card.pet.mint }

  it('keeps the coin pet\'s seed, so it is drawn as the same pet', () => {
    const { seed: _seed, ...noSeed } = coin

    expect(smallPetOf(noSeed)).toMatchObject({ seed: seedOf(coin.address) })
    expect(smallPetOf({ ...coin, seed: 123456 })).toMatchObject({ seed: 123456 })
    expect(smallPetOf(coin).mint).toBeUndefined()
    expect(drawnStateOf(smallPetOf({ ...coin, seed: 123456 })).seed).toBe(123456)
  })
})

describe('the habitat card counts', () => {
  const states = Object.values(DEMO_CARDS).map((demo) => demo.state)

  it('takes the header\'s own counts and draws up to 5 more pets', () => {
    const counts = { pets: 20, untraded: 16, cantSell: 32, ghosts: 188 }
    const card = habitatCardOf(states, { counts })

    expect(card).toMatchObject({ pets: 20, untraded: 16, cantSell: 32, ghosts: 188 })
    expect(card.others.length).toBeGreaterThan(0)
    expect(card.others.length).toBeLessThanOrEqual(5)
    expect(cardOfCode(codeOf(card))).toEqual(card)

    const { stat, posts } = wordsOf({ ...card, pet: { ...card.pet, sample: undefined } })

    expect(stat).toBe('4 pets')
    expect(posts[0]).toContain('4 pets, plus 16 not traded today, plus 32 I likely can\'t sell')
  })

  // A friend who has never seen the game learns what it has, not how one pet feels today.
  it('says what the game has, and never one pet\'s news, mood or health', () => {
    const pet = { ...SAMPLE_CARDS[1].card.pet, mint: 'kgERWXbLfq6MHcWLd86a5dpmSvM86QhQrQjL2gGPbnD' }
    const habitat = sampleOf('Habitat')
    const cards = [habitat, { ...habitat, pet }, { ...habitat, need: 'news' }]

    cards.forEach((card) => {
      const words = wordsOf(card)
      const texts = [words.title, words.stat, ...words.points, ...words.posts].join(' ')

      expect(words.line).toBe('')
      expect(words.chips).toEqual([])
      expect(words.points).toHaveLength(3)
      expect(texts).not.toMatch(/needs me most|fresh news|a look today|health \d/i)
    })
  })

  it('names a sample habitat and a popular one as theirs, never "my"', () => {
    const habitat = sampleOf('Habitat')
    const mine = { ...habitat, pet: { ...habitat.pet, sample: undefined } }

    expect(wordsOf(habitat).title).toBe('A sample Longtails habitat')
    expect(wordsOf(sampleOf('Habitat, popular coins')).title).toBe('Popular coins as pets')
    expect(wordsOf(mine).title).toBe('My Longtails habitat')
    wordsOf(habitat).posts.forEach((post) => expect(post).not.toMatch(/\bmy\b/i))
  })
})
