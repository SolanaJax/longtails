import { describe, expect, it } from 'vitest'
import { lookCountOf } from '@/app/lib/attention'
import { DEMO_CARDS } from '@/app/lib/demo'
import { POPULAR_COINS } from '@/app/lib/popular'
import {
  habitatCardOf,
  planCardOf,
  weekCardOf,
  weekTestCardOf
} from '@/app/lib/share/build'
import { shareImageSvg } from '@/app/lib/share/image'
import { KINDS } from '@/app/lib/share/kinds'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'
import { printedOf } from '@/app/lib/plan/round'
import {
  POST_MOST,
  X_INTENT,
  xLengthOf,
  postTextOf,
  shareUrlOf,
  wordsOf,
  xIntentOf
} from '@/app/lib/share/links'
import { checkOf, fromBase64Url, toBase64Url } from '@/app/lib/share/bytes'
import { drawnWearOf } from '@/app/lib/share/draw'
import { paidOfBuys } from '@/app/lib/share/buys'
import { duelDaysOf } from '@/app/lib/share/duel'
import { sharePriceOf } from '@/app/lib/share/fields'
import {
  BADGE_KEYS,
  FLAME_DAYS,
  MONTH_KEYS,
  NEED_KEYS,
  SAMPLE_KEYS
} from '@/app/lib/share/lists'
import { cardOfCode, codeOf, isSoundCard } from '@/app/lib/share/payload'
import { sharePetOf } from '@/app/lib/share/pet'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'
import { BROKEN_VIEW, cardViewOf } from '@/app/lib/share/view'

const MONTH_NAMES = new Map([...LADDER, ...LADDER_TWO].map((month) => [month.key, month.name]))

const SAMPLE_PET = SAMPLE_CARDS[0].card.pet
const COIN_PET = SAMPLE_CARDS[1].card.pet
const UNNAMED_PET = { ...COIN_PET, mint: 'kgERWXbLfq6MHcWLd86a5dpmSvM86QhQrQjL2gGPbnD' }

// Every pet name a card can print: the sample pets', the popular coins', and none.
const NAMED_PETS = [
  ...SAMPLE_KEYS.map((sample) => ({ ...SAMPLE_PET, sample })),
  ...POPULAR_COINS.map((coin) => ({ ...COIN_PET, mint: coin.mint })),
  UNNAMED_PET
]

const ghostOf = (pet) => ({ ...pet, stage: 'ghost' })

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

// Buys at the edges: all 10 dollars on one day, on the first or the last, or spread out.
const EDGE_BUYS = [
  [{ day: 0, usd: 10 }],
  [{ day: 29, usd: 10 }],
  range(0, 9).map((day) => ({ day: day * 3, usd: 1 })),
  [{ day: 4, usd: 3 }, { day: 5, usd: 7 }]
]

const paidOf = (days, buys) => sharePriceOf(printedOf(paidOfBuys(days, buys)))

// A duel on each month at a small and a big price, paid at its lowest and its highest day, and
// with buys at the edges, old style and new, and the answers to them.
const duelsOf = (month) => [0.00000000064, 0.000019, 98765.4].flatMap((price) => {
  const days = duelDaysOf({ month, price })
  const closes = days.map((day) => day.close)
  const ends = [Math.min(...closes), Math.max(...closes)].map(sharePriceOf)
  const oldOf = (paid) => [1, 10].map((fed) => ({ kind: 'duel', month, price, paid, fed }))
  const old = ends.flatMap(oldOf)

  const bought = EDGE_BUYS.map((buys, index) => ({
    kind: 'duel',
    month,
    price,
    paid: paidOf(days, buys),
    fed: index + 1,
    buys,
    pet: SAMPLE_PET
  }))

  const answers = bought.map((card, index) => {
    const backBuys = EDGE_BUYS[(index + 1) % EDGE_BUYS.length]

    return {
      ...card,
      kind: 'answer',
      backPaid: paidOf(days, backBuys),
      backFed: 10,
      backBuys
    }
  })

  return [...old, ...bought, ...answers]
})

// Daily cards at the edges of their numbers and prices.
const DAILY_CARDS = [1, 99999].flatMap((number) => EDGE_BUYS.flatMap((buys) => {
  return [[0.001, 1000], [1000, 0.001], [0.98, 0.98]].map(([paid, planPaid]) => ({
    kind: 'daily',
    number,
    paid,
    planPaid,
    buys,
    pet: SAMPLE_PET
  }))
}))

const DAILY_ANSWERS = DAILY_CARDS.map((card, index) => ({
  ...card,
  kind: 'dailyAnswer',
  backPaid: [0.001, 1000, card.paid][index % 3],
  backBuys: EDGE_BUYS[index % EDGE_BUYS.length]
}))

// A small pet of each shape, for a habitat's others.
const SMALL_PETS = [
  { ...SAMPLE_PET },
  { seed: 2 ** 32 - 1, species: 'cat', hue: 359, letter: 'Z', stage: 'baby', mood: 'sad',
    wear: 'scarf', level: 10 }
]

const IDS = { sender: 'AAAAAAAA', friend: '________' }

// A week with nothing in it, and each part of a week on its own.
const EMPTY_WEEK = {
  kind: 'week',
  playDays: 1,
  right: 0,
  total: 0,
  flat: 0,
  planRounds: 0,
  passed: 0,
  months: 0,
  pet: SAMPLE_PET
}

const WEEK_PARTS = [
  { right: 3, total: 3, flat: 1 },
  { planRounds: 1 },
  { fed: 1 },
  { months: 1 },
  { passed: 1 }
]


// Cards at the edges of every field, for every kind.
const EDGE_CARDS = [
  ...range(2, 10).map((level) => ({ kind: 'level', pet: { ...SAMPLE_PET, level } })),
  ...range(1, 7).map((unit) => ({ kind: 'unit', unit, pet: SAMPLE_PET })),
  ...range(1, 7).map((rank) => ({ kind: 'rank', rank, pet: SAMPLE_PET })),
  ...FLAME_DAYS.map((days) => ({ kind: 'flame', days, pet: SAMPLE_PET })),
  ...range(0, 8).map((right) => ({ kind: 'weekTest', week: 999, right, of: 8, pet: SAMPLE_PET })),
  {
    kind: 'week',
    playDays: 7,
    right: 999,
    total: 999,
    flat: 999,
    planRounds: 999,
    passed: 999,
    months: 12,
    pet: SAMPLE_PET,
    fed: 999
  },
  ...WEEK_PARTS.map((part) => ({ ...EMPTY_WEEK, ...part })),
  {
    kind: 'week',
    playDays: 1,
    right: 0,
    total: 0,
    flat: 0,
    planRounds: 0,
    passed: 0,
    months: 0,
    pet: SAMPLE_PET
  },
  ...MONTH_KEYS.map((month) => ({ kind: 'month', month, pet: SAMPLE_PET })),
  ...[1, 2].map((ladder) => ({ kind: 'ladder', ladder, pet: SAMPLE_PET })),
  { kind: 'plan', outcome: 'won', by: 1, pet: SAMPLE_PET },
  { kind: 'plan', outcome: 'lost', by: 9999, pet: SAMPLE_PET },
  { kind: 'plan', outcome: 'tie', by: 0, pet: SAMPLE_PET },
  ...[null, 0, 100].map((down) => ({ kind: 'ghost', down, pet: ghostOf(SAMPLE_PET) })),
  ...NEED_KEYS.map((need) => ({
    kind: 'habitat',
    pets: 9999,
    unwell: 9999,
    ghosts: 9999,
    need,
    health: ['weak', 'unwell'].includes(need) ? 0 : null,
    pet: SAMPLE_PET,
    wallet: null
  })),
  ...NEED_KEYS.map((need) => ({
    kind: 'habitat',
    pets: 9999,
    unwell: 4999,
    ghosts: 9999,
    need,
    health: ['weak', 'unwell'].includes(need) ? 100 : null,
    pet: SAMPLE_PET,
    wallet: null,
    checkups: 5000,
    untraded: 9999,
    cantSell: 9999,
    others: range(1, 5).map((index) => SMALL_PETS[index % 2])
  })),
  ...NEED_KEYS.map((need) => ({
    kind: 'habitat',
    pets: 9999,
    unwell: 4999,
    ghosts: 9999,
    need,
    health: ['weak', 'unwell'].includes(need) ? 100 : null,
    pet: SAMPLE_PET,
    wallet: null,
    checkups: 5000,
    untraded: 9999,
    cantSell: 9999,
    others: [],
    popular: true
  })),
  ...[[0, 9999], [4999, 5000], [1, 1]].map(([unwell, checkups]) => ({
    kind: 'habitat',
    pets: 9999,
    unwell,
    ghosts: 0,
    need: 'checkup',
    health: null,
    pet: SAMPLE_PET,
    wallet: null,
    checkups
  })),
  ...BADGE_KEYS.map((badge) => ({ kind: 'badge', badge })),
  ...MONTH_KEYS.flatMap(duelsOf),
  ...DAILY_CARDS,
  ...DAILY_ANSWERS,
  { kind: 'visit', pet: SAMPLE_PET, from: IDS.sender },
  { kind: 'thanks', pet: SAMPLE_PET, to: IDS.sender, from: IDS.friend }
]

// The edge cards with every pet name in them.
const withPet = (card, pet) => {
  if (!card.pet) return card

  const shown = card.pet.stage === 'ghost'
    ? ghostOf(pet)
    : { ...pet, level: card.pet.level }

  return { ...card, pet: shown }
}

const withEveryPet = (card) => (card.pet ? NAMED_PETS.map((pet) => withPet(card, pet)) : [card])

const ALL_CARDS = EDGE_CARDS.flatMap(withEveryPet)

const textsOf = (card) => {
  const { title, stat, line, rows, chips, points, posts } = wordsOf(card)

  return [title, stat, line, ...posts, ...rows, ...chips, ...points]
}

const sentencesOf = (text) => text.split(/(?<=[.!?])\s+/).filter(Boolean)

const wordCountOf = (text) => text.split(/\s+/).filter(Boolean).length

// Long dashes, built from their code points so this file has none in it.
const DASHES = new RegExp(`[${ String.fromCodePoint(0x2013, 0x2014) }]`)

// Things the cards must never say: advice, promises, or that a plan wins or saves.
const NEVER = [
  DASHES,
  /\bbuy now\b|\bsell now\b|\byou should\b/i,
  /guarantee|profit|get rich|moon soon/i,
  /plan (always )?(wins|beats)|beats? the plan most|stops? (a|the) fall\b(?<!not stop a fall)/i,
  /prices? (always )?(go|goes) up/i
]

describe('the card words', () => {
  it('cover every kind with a sample card', () => {
    const kinds = new Set(SAMPLE_CARDS.map(({ card }) => card.kind))

    KINDS.forEach((row) => expect(kinds.has(row.kind)).toBe(true))
  })

  it('are sound cards at every edge, with every pet name', () => {
    expect(ALL_CARDS.length).toBeGreaterThan(2000)
    ALL_CARDS.forEach((card) => expect(isSoundCard(card)).toBe(true))
  })

  it('keep every wording of the X post to 200 characters, with at most one tag', () => {
    ALL_CARDS.forEach((card) => {
      wordsOf(card).posts.forEach((post) => {
        expect(xLengthOf(post), post).toBeLessThanOrEqual(POST_MOST)
        expect((post.match(/#/g) ?? []).length).toBeLessThanOrEqual(1)
        expect(post).toContain('Longtails')
      })
    })
  })

  it('give each kind three wordings, and each card always the same one', () => {
    const picked = new Map()

    ALL_CARDS.forEach((card) => {
      const { posts, post } = wordsOf(card)
      const seen = picked.get(card.kind) ?? new Set()

      expect(new Set(posts).size).toBe(3)
      expect(posts).toContain(post)
      expect(postTextOf({ ...card })).toBe(post)
      picked.set(card.kind, seen.add(posts.indexOf(post)))
    })

    KINDS.forEach((row) => expect(picked.get(row.kind).size).toBeGreaterThan(1))
  })

  it('never use dashes, advice or promises', () => {
    ALL_CARDS.flatMap(textsOf).forEach((text) => {
      NEVER.forEach((pattern) => expect(text).not.toMatch(pattern))
    })
  })

  // A ladder month's line is the month's own lesson from plan/ladder.js, word for word.
  it('keep titles to 8 words and each sentence of a line to 18', () => {
    ALL_CARDS.forEach((card) => {
      const { title, line } = wordsOf(card)
      const lines = card.kind === 'month' ? [] : sentencesOf(line)

      expect(wordCountOf(title)).toBeLessThanOrEqual(8)
      lines.forEach((sentence) => expect(wordCountOf(sentence)).toBeLessThanOrEqual(18))
    })
  })

  it('say a few rounds of Beat the plan are luck, whoever won', () => {
    ['won', 'lost', 'tie'].forEach((outcome) => {
      const card = { kind: 'plan', outcome, by: outcome === 'tie' ? 0 : 39, pet: SAMPLE_PET }

      expect(wordsOf(card).line).toContain('either way by luck')
      wordsOf(card).posts.forEach((post) => expect(post).toContain('either way by luck'))
    })

    ALL_CARDS.filter((card) => card.kind === 'duel').forEach((card) => {
      expect(wordsOf(card).line).toContain('mostly luck')
      wordsOf(card).posts.forEach((post) => expect(post).toMatch(/your turn/i))
    })
  })

  it('keep a duel\'s month secret until it is played', () => {
    ALL_CARDS.filter((card) => card.kind === 'duel').forEach((card) => {
      const month = [...MONTH_NAMES].find(([key]) => key === card.month)[1]

      textsOf(card).forEach((text) => expect(text).not.toContain(month))
    })
  })

  it('name a coin only when the game knows its ticker', () => {
    const named = { kind: 'level', pet: { ...COIN_PET, level: 3 } }
    const unnamed = { kind: 'level', pet: { ...UNNAMED_PET, level: 3 } }

    expect(wordsOf(named).title).toBe('BONK reached level 3')
    expect(wordsOf(unnamed).title).toBe('My pet reached level 3')
  })
})

describe('links', () => {
  const card = SAMPLE_CARDS[0].card

  it('make the card page link from the origin', () => {
    expect(shareUrlOf(card, 'https://example.com/')).toBe(`https://example.com/s/${ codeOf(card) }`)
    expect(shareUrlOf({ kind: 'nope' }, 'https://example.com')).toBeNull()
    expect(xIntentOf({ kind: 'nope' }, 'https://example.com')).toBeNull()
  })

  it('make the X post link with the text and the card link', () => {
    const intent = xIntentOf(card, 'https://example.com')
    const query = new URL(intent).searchParams

    expect(intent.startsWith(`${ X_INTENT }?text=`)).toBe(true)
    expect(intent).not.toContain('+')
    expect(query.get('text')).toBe(postTextOf(card))
    expect(query.get('url')).toBe(shareUrlOf(card, 'https://example.com'))
  })
})

describe('the card view', () => {
  it('reads every sample card', () => {
    SAMPLE_CARDS.forEach(({ card }) => {
      const view = cardViewOf(codeOf(card))

      expect(view.ok).toBe(true)
      expect(view.card).toEqual(card)
      expect(view.main?.href ?? null).toBe(card.wallet ? `/w/${ card.wallet }` : null)
    })
  })

  it('says a broken link is broken', () => {
    expect(cardViewOf('nope')).toBe(BROKEN_VIEW)
    expect(BROKEN_VIEW.title).toBe('This link is broken')
    expect(BROKEN_VIEW.main).toBeNull()
  })

  it('offers a wallet\'s pets only when the card carries the wallet', () => {
    const shown = SAMPLE_CARDS.find(({ card }) => card.wallet).card
    const hidden = { ...shown, wallet: null }
    const shownView = cardViewOf(codeOf(shown))
    const hiddenView = cardViewOf(codeOf(hidden))

    expect(shownView.main).toMatchObject({ key: 'visit', href: `/w/${ shown.wallet }` })
    expect(hiddenView.main).toBeNull()
    expect(JSON.stringify({ ...hiddenView, card: null })).not.toContain(shown.wallet)
    expect(shareImageSvg(shownView)).not.toContain(shown.wallet)
  })

  it('draws the unit\'s hat, the calendar hat, and nothing on a ghost', () => {
    const view = (card) => cardViewOf(codeOf(card))

    expect(view({ kind: 'unit', unit: 1, pet: SAMPLE_PET }).wear).toBe('chefHat')
    expect(view({ kind: 'ladder', ladder: 1, pet: SAMPLE_PET }).wear).toBe('calendarHat')
    expect(view({ kind: 'level', pet: { ...SAMPLE_PET, wear: 'crown' } }).wear).toBe('crown')
    expect(view({ kind: 'ghost', down: 9, pet: { ...ghostOf(SAMPLE_PET), wear: 'crown' } }).wear)
      .toBeNull()
  })
})

describe('the card image', () => {
  const views = [...SAMPLE_CARDS.map(({ card }) => cardViewOf(codeOf(card))), BROKEN_VIEW]

  it('is a 1200 by 630 SVG with the words in it', () => {
    views.forEach((view) => {
      const svg = shareImageSvg(view)

      expect(svg.startsWith('<svg')).toBe(true)
      expect(svg).toContain('width="1200" height="630"')
      expect(svg).not.toMatch(/NaN|undefined|\[object/)
      if (view.ok) expect(svg).toContain(view.stat)
    })
  })

  // A result's line ends on its luck words, so a cut line would drop them.
  it('never cuts the line of a result short, at the widest numbers too', () => {
    const RESULT_KINDS = ['plan', 'duel', 'answer', 'daily', 'dailyAnswer']
    const isResult = (card) => RESULT_KINDS.includes(card.kind)

    EDGE_CARDS.filter(isResult).forEach((card) => {
      const svg = shareImageSvg(cardViewOf(codeOf(card)))

      expect(svg, wordsOf(card).line).not.toContain('…')
    })
  })

  // The words start at x 620 and may run 490 wide, inside the card's panel.
  it('keeps every chip inside the words\' width, at the widest counts too', () => {
    const habitats = ALL_CARDS.filter((card) => card.kind === 'habitat').slice(0, 40)
    const wide = habitats.map((card) => cardViewOf(codeOf(card)))
    const chipRects = /<rect x="(\d+)" y="\d+" width="(\d+)" height="44"/g

    views.concat(wide).forEach((view) => {
      const chips = [...shareImageSvg(view).matchAll(chipRects)]

      chips.forEach(([, x, width]) => expect(Number(x) + Number(width)).toBeLessThanOrEqual(1110))
    })
  })

  // The points sit at x 650, under the big number and clear of the footer line at y 558.
  it('draws a habitat\'s points whole, above the footer, at the widest counts too', () => {
    const habitats = ALL_CARDS.filter((card) => card.kind === 'habitat')
    const pointRows = /<text x="650" y="(\d+)"[^>]*font-size:(\d+)px[^>]*>([^<]*)<\/text>/g

    habitats.forEach((card) => {
      const view = cardViewOf(codeOf(card))
      const rows = [...shareImageSvg(view).matchAll(pointRows)]

      expect(rows.map((row) => row[3])).toEqual(view.points)
      rows.forEach(([, y, size]) => {
        expect(Number(y)).toBeLessThanOrEqual(524)
        expect(Number(size)).toBeGreaterThanOrEqual(28)
      })
    })
  })

  it('scales its pixel art by whole numbers only', () => {
    views.forEach((view) => {
      const scales = [...shareImageSvg(view).matchAll(/scale\(([^)]+)\)/g)].map((match) => match[1])

      scales.forEach((scale) => expect(Number.isInteger(Number(scale))).toBe(true))
    })
  })

  it('escapes what it prints', () => {
    const svg = shareImageSvg({ ...views[0], title: '<b>&' })

    expect(svg).toContain('&lt;b&gt;&amp;')
    expect(svg).not.toContain('<b>&')
  })
})

describe('building cards from the game', () => {
  const states = Object.values(DEMO_CARDS).map((card) => card.state)

  it('makes a sound habitat card with no wallet unless given one', () => {
    const card = habitatCardOf(states)

    expect(isSoundCard(card)).toBe(true)
    expect(card.wallet).toBeNull()
    expect(card.pets + card.ghosts).toBe(states.length)
    expect(habitatCardOf([])).toBeNull()

    const wallet = 'EXaU9vGzHHyYih5vWjwr1rh8b3YPhrqEHqhqXVtNkTf8'

    expect(habitatCardOf(states, { wallet }).wallet).toBe(wallet)
  })

  it('makes a Beat the plan card from a round, and none for a round that does not count', () => {
    expect(planCardOf({ outcome: 'won', by: 0.0391, counts: true }, SAMPLE_PET).by).toBe(39)
    expect(planCardOf({ outcome: 'tie', by: 0.004, counts: true }, SAMPLE_PET).by).toBe(0)
    expect(planCardOf({ outcome: 'lost', by: 25, counts: true }, SAMPLE_PET).by).toBe(9999)
    expect(planCardOf({ outcome: 'won', by: 0.2, counts: false }, SAMPLE_PET)).toBeNull()
  })

  it('turns any pet into a card pet', () => {
    states.forEach((state) => expect(sharePetOf(state)).toMatchObject({ level: 1 }))
    expect(sharePetOf(DEMO_CARDS.healthyLarge.state, { level: 4 })).toEqual({
      sample: 'healthyLarge',
      stage: 'elder',
      mood: 'calm',
      wear: null,
      level: 4
    })

    const bonk = {
      ...DEMO_CARDS.nervousToken.state,
      address: COIN_PET.mint,
      symbol: 'BONK',
      palette: null
    }

    expect(sharePetOf(bonk, { level: 99, wear: 'shades' })).toMatchObject({
      mint: COIN_PET.mint,
      species: 'dog',
      letter: 'B',
      wear: 'shades',
      level: 10
    })

    expect(sharePetOf({ ...bonk, address: 'not a mint' })).toBeNull()
  })
})

describe('the habitat card counts as the habitat header does', () => {
  const states = Object.values(DEMO_CARDS).map((card) => card.state)
  const living = states.filter((state) => state.stage !== 'ghost')
  const isTroubled = (state) => lookCountOf([state]).total > 0
  const troubledMints = living.filter(isTroubled).map((state) => state.address)

  it('splits the pets into check-ups and unwell with the header\'s own count', () => {
    range(0, troubledMints.length).forEach((count) => {
      const waiting = new Set(troubledMints.slice(0, count))
      const card = habitatCardOf(states, { waiting })
      const header = lookCountOf(living, waiting)

      expect(isSoundCard(card)).toBe(true)
      expect([card.checkups, card.unwell]).toEqual([header.waiting, header.rest])
      expect(wordsOf(card).posts[0]).toContain(header.text ?? '')
    })
  })

  it('leaves out a pet checked on today, as the header does', () => {
    range(0, troubledMints.length).forEach((count) => {
      const answered = troubledMints.slice(0, count)
      const waiting = troubledMints.slice(count, count + 2)
      const card = habitatCardOf(states, { waiting, answered })
      const header = lookCountOf(living, new Set(waiting), new Set(answered))

      expect([card.checkups, card.unwell]).toEqual([header.waiting, header.rest])
      expect(card.checkups + card.unwell).toBe(troubledMints.length - count)
    })
  })

  it('never names the trouble or prints a health number while a check-up waits', () => {
    const card = habitatCardOf(states, { waiting: troubledMints })

    expect(troubledMints.length).toBeGreaterThan(2)
    expect(card).toMatchObject({ need: 'checkup', health: null, unwell: 0 })
    expect(textsOf(card).join(' ')).not.toMatch(/health \d/i)
  })

  it('turns away counts that do not add up', () => {
    const card = SAMPLE_CARDS.find((row) => row.card.kind === 'habitat').card

    expect(isSoundCard({ ...card, unwell: card.pets, checkups: 1 })).toBe(false)
    expect(isSoundCard({ ...card, untraded: card.pets + 1 })).toBe(false)
    expect(isSoundCard({ ...card, checkups: -1 })).toBe(false)
    expect(isSoundCard({ ...card, checkups: null })).toBe(false)
    expect(isSoundCard({ ...EMPTY_WEEK, fed: 1000 })).toBe(false)
  })

  it('prints a health number only for a pet whose health is known', () => {
    const card = habitatCardOf(states)

    expect(card.health === null || Number.isInteger(card.health)).toBe(true)
    expect(['weak', 'unwell'].includes(card.need)).toBe(card.health !== null)
  })

  it('still reads a code made before the check-up count', () => {
    const sample = SAMPLE_CARDS.find((row) => row.card.kind === 'habitat').card
    const { checkups, untraded: _untraded, cantSell: _cantSell, ...rest } = sample
    const { others: _others, popular: _popular, ...old } = rest
    const card = { ...old, unwell: old.unwell + checkups }
    const filled = { ...card, checkups: 0, untraded: 0, cantSell: 0, others: [], popular: false }

    expect(cardOfCode(codeOf(card))).toEqual(filled)
    expect(codeOf(card)).toBe(codeOf(filled))
    expect(wordsOf(card).posts[0]).toContain(`${ card.unwell } unwell, ${ card.ghosts } ghosts`)
    expect(wordsOf(card).stat).toBe(`${ card.pets } pets`)
  })
})

describe('the week card', () => {
  const lineOf = (part) => wordsOf({ ...EMPTY_WEEK, ...part }).line

  it('turns away a code that writes an empty tail', () => {
    const bytes = fromBase64Url(codeOf(EMPTY_WEEK)).slice(0, -2)
    const codeFor = (list) => toBase64Url([...list, ...checkOf(list)])

    expect(cardOfCode(codeFor(bytes))).toEqual({ ...EMPTY_WEEK, fed: 0 })
    expect(cardOfCode(codeFor([...bytes, 0]))).toBeNull()
    expect(cardOfCode(codeFor([...bytes, 5]))).toEqual({ ...EMPTY_WEEK, fed: 5 })
  })

  it('closes on what the week really had, first part first', () => {
    expect(lineOf(WEEK_PARTS[0])).toMatch(/^Guesses: .*Nobody knows the next day's move\.$/)
    expect(lineOf(WEEK_PARTS[1])).toContain('can go either way by luck')
    expect(lineOf(WEEK_PARTS[2])).toContain('It does not stop a fall.')
    expect(lineOf(WEEK_PARTS[3])).toMatch(/^Month ladder: 1 cleared\./)
    expect(lineOf(WEEK_PARTS[4])).toBe('Lessons and practice: 1 round passed.')
    expect(lineOf({})).toBe('A week of looking after coins as pets.')
  })

  it('lists the week\'s other parts under the line, never the one it already says', () => {
    const { line, rows } = wordsOf(SAMPLE_CARDS.find((row) => row.label === 'Your week').card)

    expect(rows).toHaveLength(4)
    rows.forEach((row) => expect(line).not.toContain(row))
  })

  it('only says nobody knows the next day\'s move after guesses', () => {
    ALL_CARDS.filter((card) => card.kind === 'week').forEach((card) => {
      expect(wordsOf(card).line.includes('Nobody knows')).toBe(card.total > 0)
    })
  })

  it('builds from the game\'s week, meals in', () => {
    const week = {
      playDays: 4,
      guesses: null,
      plan: null,
      rounds: { passed: 2, notPassed: 1 },
      meals: { fed: 3, skipped: 0, missed: 1 },
      ladder: null
    }

    const card = weekCardOf(week, SAMPLE_PET)

    expect(card).toMatchObject({ total: 0, passed: 2, fed: 3 })
    expect(wordsOf(card).line).toMatch(/^Meals fed: 3\./)
    expect(cardOfCode(codeOf(card))).toEqual(card)
    expect(weekCardOf({ ...week, playDays: 0 }, SAMPLE_PET)).toBeNull()
    expect(weekCardOf(week, null)).toBeNull()
  })
})

describe('the week test card', () => {
  it('is only made for a pass: 6 of 8 and up', () => {
    const grades = range(0, 8).map((right) => {
      return weekTestCardOf({ week: 3, right, of: 8 }, SAMPLE_PET) !== null
    })

    expect(grades).toEqual([false, false, false, false, false, false, true, true, true])
    expect(weekTestCardOf({ week: 3, right: 8, of: 8 }, null)).toBeNull()
    expect(weekTestCardOf({ week: 3, right: 0, of: 0 }, SAMPLE_PET)).toBeNull()
  })
})

describe('every card\'s words', () => {
  it('never print a percent ending in ".0"', () => {
    ALL_CARDS.forEach((card) => expect(textsOf(card).join(' ')).not.toMatch(/\d\.0%/))
  })
})

describe('the ghost card', () => {
  it('never prints how far the coin fell, from a new code or an old one', () => {
    ALL_CARDS.filter((card) => card.kind === 'ghost').forEach((card) => {
      const texts = textsOf(card).join(' ')

      expect(texts).not.toMatch(/%|Down |null/)
      expect(wordsOf(card).stat).toBe('Ghost')
      expect(cardOfCode(codeOf(card))).toEqual(card)
    })
  })
})

describe('what a card pet wears', () => {
  it('keeps one look from a list, and the scarf under a card\'s hat', () => {
    const state = DEMO_CARDS.healthyLarge.state

    expect(sharePetOf(state, { wear: ['beanie', 'scarf'] }).wear).toBe('beanie')
    expect(sharePetOf(state, { wear: ['nope', 'scarf'] }).wear).toBe('scarf')
    expect(sharePetOf(state, { wear: 'scarf' }).wear).toBe('scarf')
    expect(drawnWearOf({ ...SAMPLE_PET, wear: 'scarf' }, 'calendarHat')).toEqual([
      'calendarHat',
      'scarf'
    ])

    expect(drawnWearOf({ ...SAMPLE_PET, wear: 'bow' }, 'calendarHat')).toBe('calendarHat')
    expect(drawnWearOf({ ...SAMPLE_PET, wear: 'scarf' })).toBe('scarf')
  })
})
