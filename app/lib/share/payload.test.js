import { describe, expect, it } from 'vitest'
import {
  addressBytesOf,
  addressOf,
  checkOf,
  fromBase64Url,
  toBase64Url,
  writerOf
} from '@/app/lib/share/bytes'
import { ADDRESS, PET, PLAYER_ID, PRICE, sharePriceOf } from '@/app/lib/share/fields'
import { paidOfBuys } from '@/app/lib/share/buys'
import { duelDaysOf } from '@/app/lib/share/duel'
import { KINDS } from '@/app/lib/share/kinds'
import {
  CODE_VERSION,
  MAX_CODE_LENGTH,
  cardOfCode,
  codeOf,
  isSoundCard
} from '@/app/lib/share/payload'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'
import { rngOf } from '@/app/lib/seeded'

const randomOf = (seed) => {
  const rng = rngOf(seed)

  return { int: (count) => Math.floor(rng.next() * count), pick: rng.pick }
}

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const OAK_LEVEL = SAMPLE_CARDS[0].card

// A code written by hand: version, kind number, then raw field numbers, with a good check.
const handCode = (numbers, extra = []) => {
  const writer = writerOf()

  numbers.forEach((value) => writer.varint(value))
  writer.raw(extra)

  return toBase64Url([...writer.bytes, ...checkOf(writer.bytes)])
}

const randomAddress = (random) => addressOf(Array.from({ length: 32 }, () => random.int(256)))

const randomId = (random) => toBase64Url(Array.from({ length: 6 }, () => random.int(256)))

// Prices from a billionth of a dollar to a million.
const randomPrice = (random) => sharePriceOf(10 ** (random.int(15_000) / 1000 - 9))

// A random value each field could hold, made by trying values until the field takes one.
const fieldValue = (field, random, name) => {
  if (field === ADDRESS) return randomAddress(random)
  if (field === PET) return randomPet(random)
  if (field === PLAYER_ID) return randomId(random)
  if (field === PRICE) return randomPrice(random)
  if (NAMED_VALUES[name]) return namedValue(field, random, NAMED_VALUES[name])
  if (field.isValue(null) && random.int(2) === 0) return null
  if (field.list) return random.pick(field.list)

  const tries = [
    null,
    ...Array.from({ length: 40 }, () => random.int(10_000)),
    ...Array.from({ length: 40 }, () => random.int(12))
  ]

  const picks = tries.filter((value) => field.isValue(value))

  return picks[random.int(picks.length)]
}

const STAGES = ['egg', 'baby', 'kid', 'adult', 'elder', 'ghost']
const MOODS = ['ecstatic', 'happy', 'calm', 'worried', 'sad', 'devastated']
const WEARS = [null, 'none', 'bow', 'crown', 'gradCap', 'calendarHat']
const SPECIES = [null, 'dog', 'alien', 'robot']

const randomLook = (random) => ({
  stage: random.pick(STAGES),
  mood: random.pick(MOODS),
  wear: random.pick(WEARS),
  level: 1 + random.int(10)
})

const randomPet = (random) => {
  if (random.int(2) === 0) {
    const sample = random.pick(['healthyLarge', 'deadToken', 'almostNoData'])

    return { sample, ...randomLook(random) }
  }

  return {
    mint: randomAddress(random),
    species: random.pick(SPECIES),
    hue: random.int(363),
    letter: random.pick(['', 'A', 'Z', '0', '9']),
    ...randomLook(random)
  }
}

const randomSmallPet = (random) => {
  if (random.int(2) === 0) return { sample: 'deadToken', ...randomLook(random) }

  return {
    seed: random.int(2 ** 32),
    species: random.pick(SPECIES),
    hue: random.int(363),
    letter: random.pick(['', 'A', 'Z']),
    ...randomLook(random)
  }
}

// Up to 10 buying days, each with at least a dollar, 10 dollars in all.
const randomBuys = (random) => {
  const picked = Array.from({ length: 1 + random.int(10) }, () => random.int(30))
  const days = [...new Set(picked)].sort((a, b) => a - b)
  const usd = days.map(() => 1)

  Array.from({ length: 10 - days.length }).forEach(() => {
    usd[random.int(days.length)] += 1
  })

  return days.map((day, index) => ({ day, usd: usd[index] }))
}

// Fields whose values the tries below would never hit, by name. A field that may be empty is
// empty half the time.
const NAMED_VALUES = {
  buys: randomBuys,
  backBuys: randomBuys,
  pet: randomPet,
  others: (random) => Array.from({ length: random.int(6) }, () => randomSmallPet(random)),
  popular: (random) => random.int(2) === 1
}

const namedValue = (field, random, make) => {
  return field.isValue(null) && random.int(2) === 0 ? null : make(random)
}

// A duel's price paid comes from its buys, or without them lies between the month's lowest and
// highest day. An answer's second price is worked out the same way.
const paidFor = (days, buys, random) => {
  if (buys) return sharePriceOf(paidOfBuys(days, buys))

  const closes = days.map((day) => day.close)
  const [low, high] = [Math.min(...closes), Math.max(...closes)]

  return sharePriceOf(low + (high - low) * random.int(1001) / 1000)
}

const withPaid = (card, random) => {
  const days = duelDaysOf(card)
  if (days.length === 0) return card

  const paid = paidFor(days, card.buys, random)

  return card.kind === 'answer'
    ? { ...card, paid, backPaid: paidFor(days, card.backBuys, random) }
    : { ...card, paid }
}

const PAID_BY_DAYS = new Set(['duel', 'answer'])

const randomCardOf = (row, random) => {
  const fields = row.fields.map(([name, field]) => [name, fieldValue(field, random, name)])
  const card = { kind: row.kind, ...Object.fromEntries(fields) }

  return PAID_BY_DAYS.has(card.kind) ? withPaid(card, random) : card
}

// Random cards of every kind, the sound ones only.
const randomCards = (count, seed) => {
  const random = randomOf(seed)

  const kindOf = (index) => KINDS[index % KINDS.length]

  return Array.from({ length: count }, (_, index) => randomCardOf(kindOf(index), random))
    .filter(isSoundCard)
}

describe('share codes', () => {
  it('round trips every sample card', () => {
    SAMPLE_CARDS.forEach(({ card }) => {
      const code = codeOf(card)

      expect(code).toMatch(/^[A-Za-z0-9_-]+$/)
      expect(cardOfCode(code)).toEqual(card)
    })
  })

  it('round trips random cards of every kind, each under the size limit', () => {
    const cards = randomCards(3000, 'share-round-trip')
    const kinds = new Set(cards.map((card) => card.kind))

    expect(kinds.size).toBe(KINDS.length)
    expect(cards.length).toBeGreaterThan(1000)

    cards.forEach((card) => {
      const code = codeOf(card)

      expect(code.length).toBeLessThanOrEqual(MAX_CODE_LENGTH)
      expect(cardOfCode(code)).toEqual(card)
    })
  })

  it('fits the widest habitat and the widest answer under the size limit', () => {
    const isShownHabitat = ({ card }) => card.kind === 'habitat' && card.wallet
    const isAnswer = ({ card }) => card.kind === 'answer'
    const habitat = SAMPLE_CARDS.find(isShownHabitat).card
    const answer = SAMPLE_CARDS.find(isAnswer).card
    const widest = { species: 'robot', hue: 362, letter: 'Z', stage: 'elder', mood: 'devastated' }
    const looks = { ...widest, wear: 'calendarHat', level: 10 }
    const pet = { mint: randomAddress(randomOf('m')), ...looks }
    const other = { seed: 2 ** 32 - 1, ...looks }
    const tenDays = Array.from({ length: 10 }, (_, index) => ({ day: 20 + index, usd: 1 }))
    const days = duelDaysOf(answer)
    const paid = sharePriceOf(paidOfBuys(days, tenDays))

    const cards = [
      {
        ...habitat,
        pets: 9999,
        unwell: 4999,
        checkups: 5000,
        ghosts: 9999,
        untraded: 9999,
        cantSell: 9999,
        pet,
        others: Array.from({ length: 5 }, () => other)
      },
      { ...answer, paid, buys: tenDays, backPaid: paid, backBuys: tenDays, pet }
    ]

    cards.forEach((card) => {
      expect(isSoundCard(card)).toBe(true)
      expect(codeOf(card).length).toBeLessThanOrEqual(MAX_CODE_LENGTH)
    })
  })

  it('keeps the first code ever written readable', () => {
    expect(codeOf(OAK_LEVEL)).toBe('AQEAAAQBAAMyVA')
    expect(cardOfCode('AQEAAAQBAAMyVA')).toEqual(OAK_LEVEL)
  })

  it('carries no wallet address unless the card has one', () => {
    const isHiddenHabitat = ({ card }) => card.kind === 'habitat' && !card.wallet
    const habitat = { ...SAMPLE_CARDS.find(isHiddenHabitat).card, others: [] }
    const bytes = fromBase64Url(codeOf(habitat))
    const withWallet = fromBase64Url(codeOf({ ...habitat, wallet: randomAddress(randomOf('w')) }))

    expect(bytes.length).toBeLessThan(32)
    expect(withWallet.length - bytes.length).toBeGreaterThanOrEqual(32)
    SAMPLE_CARDS.filter(({ card }) => card.kind !== 'habitat').forEach(({ card }) => {
      expect(codeOf({ ...card, wallet: randomAddress(randomOf('w')) })).toBeNull()
    })
  })
})

describe('reading a code that is not one', () => {
  const NOT_CODES = [
    '',
    null,
    undefined,
    42,
    {},
    ['AQEAAAQBAAMyVA'],
    'A',
    '====',
    'AQEAAAQBAAMyVA=',
    'AQEAAAQBAAMyVA%20',
    'AQEAAAQBAAMyVA ',
    ' AQEAAAQBAAMyVA',
    'AQEAAAQBAAMyV',
    'AQEAAAQBAAMyVAA',
    'not-a-card',
    '../../etc/passwd',
    '<script>alert(1)</script>',
    'A'.repeat(MAX_CODE_LENGTH + 1),
    '😀'
  ]

  it('gives null, never a throw', () => {
    NOT_CODES.forEach((code) => expect(cardOfCode(code)).toBeNull())
  })

  it('gives null for thousands of random strings', () => {
    const random = randomOf('share-garbage')

    Array.from({ length: 4000 }, () => {
      const length = 1 + random.int(80)

      return Array.from({ length }, () => BASE64URL[random.int(64)]).join('')
    }).forEach((code) => {
      const card = cardOfCode(code)

      expect(card === null || isSoundCard(card)).toBe(true)
    })
  })

  it('turns any one changed letter of a code into a broken link or a sound card', () => {
    const codes = SAMPLE_CARDS.map(({ card }) => codeOf(card))
    let changed = 0
    let read = 0

    codes.forEach((code) => {
      [...code].forEach((char, at) => {
        [...BASE64URL].filter((other) => other !== char).forEach((other) => {
          const card = cardOfCode(`${ code.slice(0, at) }${ other }${ code.slice(at + 1) }`)

          changed += 1
          if (card === null) return

          read += 1
          expect(isSoundCard(card)).toBe(true)
        })
      })
    })

    // The 16-bit check lets about 1 change in 65,536 through, and those must still be sound.
    expect(read / changed).toBeLessThan(0.001)
  })

  it('gives null for every cut-short code', () => {
    SAMPLE_CARDS.forEach(({ card }) => {
      const code = codeOf(card)

      Array.from({ length: code.length - 1 }, (_, length) => code.slice(0, length))
        .forEach((part) => expect(cardOfCode(part)).toBeNull())
    })
  })

  it('reads a well-checked code only when every part is right', () => {
    const good = [CODE_VERSION, 1, 0, 0, 4, 1, 0, 3]

    expect(cardOfCode(handCode(good))).toEqual(OAK_LEVEL)

    const broken = {
      version: [2, ...good.slice(1)],
      kind: [CODE_VERSION, 99, ...good.slice(2)],
      shape: [CODE_VERSION, 1, 5, ...good.slice(3)],
      sample: [CODE_VERSION, 1, 0, 99, ...good.slice(4)],
      level: [CODE_VERSION, 1, 0, 0, 4, 1, 0, 10],
      levelOne: [CODE_VERSION, 1, 0, 0, 4, 1, 0, 0],
      short: good.slice(0, -1)
    }

    Object.values(broken).forEach((numbers) => expect(cardOfCode(handCode(numbers))).toBeNull())
    expect(cardOfCode(handCode(good, [0]))).toBeNull()
  })

  it('reads a number only in its shortest spelling', () => {
    const writer = writerOf()

    writer.raw([CODE_VERSION, 1, 0, 0, 4, 1, 0, 0x83, 0x00])

    const code = toBase64Url([...writer.bytes, ...checkOf(writer.bytes)])

    expect(cardOfCode(code)).toBeNull()
  })

  it('reads a ghost card only with a ghost, and a plan tie only at zero', () => {
    const ghost = SAMPLE_CARDS.find(({ card }) => card.kind === 'ghost').card
    const tie = { kind: 'plan', outcome: 'tie', by: 0, pet: OAK_LEVEL.pet }

    expect(codeOf({ ...ghost, pet: { ...ghost.pet, stage: 'adult' } })).toBeNull()
    expect(codeOf(tie)).not.toBeNull()
    expect(codeOf({ ...tie, by: 3 })).toBeNull()
    expect(codeOf({ ...tie, outcome: 'won' })).toBeNull()
  })
})

describe('writing a card that is not sound', () => {
  const pet = OAK_LEVEL.pet

  const NOT_SOUND = [
    null,
    {},
    { kind: 'nope', pet },
    { kind: 'level', pet: { ...pet, level: 1 } },
    { kind: 'level', pet: { ...pet, level: 11 } },
    { kind: 'level', pet: { ...pet, level: '4' } },
    { kind: 'level', pet: { ...pet, level: 4.5 } },
    { kind: 'level', pet: { ...pet, mood: 'angry' } },
    { kind: 'level', pet: { ...pet, sample: 'nope' } },
    { kind: 'level', pet: { ...pet, extra: 1 } },
    { kind: 'level', pet, extra: 1 },
    { kind: 'level' },
    { kind: 'weekTest', week: 2, right: 8, of: 7, pet },
    { kind: 'weekTest', week: 0, right: 1, of: 7, pet },
    { kind: 'week', playDays: 8, right: 0, total: 0, flat: 0, planRounds: 0, passed: 0, months: 0, pet },
    { kind: 'week', playDays: 3, right: 5, total: 4, flat: 0, planRounds: 0, passed: 0, months: 0, pet },
    { kind: 'flame', days: 5, pet },
    { kind: 'month', month: 'moon', pet },
    { kind: 'unit', unit: 8, pet },
    { kind: 'rank', rank: 0, pet },
    {
      kind: 'habitat',
      pets: 2,
      unwell: 3,
      ghosts: 0,
      need: null,
      health: null,
      pet,
      wallet: null
    },
    {
      kind: 'habitat',
      pets: 2,
      unwell: 1,
      ghosts: 0,
      need: 'thin',
      health: 40,
      pet,
      wallet: null
    },
    {
      kind: 'habitat',
      pets: 2,
      unwell: 1,
      ghosts: 0,
      need: null,
      health: null,
      pet,
      wallet: 'not an address'
    }
  ]

  it('gives null', () => {
    NOT_SOUND.forEach((card) => expect(codeOf(card)).toBeNull())
  })

  it('takes a coin pet only with a real address', () => {
    const coin = SAMPLE_CARDS[1].card

    expect(codeOf(coin)).not.toBeNull()
    expect(codeOf({ ...coin, pet: { ...coin.pet, mint: 'So1111' } })).toBeNull()
    expect(codeOf({ ...coin, pet: { ...coin.pet, mint: `${ coin.pet.mint }1` } })).toBeNull()
    expect(codeOf({ ...coin, pet: { ...coin.pet, hue: 363 } })).toBeNull()
  })
})

describe('the byte tools', () => {
  it('round trips base64url for every length', () => {
    const random = randomOf('share-base64')

    Array.from({ length: 300 }, (_, length) => Array.from({ length }, () => random.int(256)))
      .forEach((bytes) => expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes))
  })

  it('reads Solana addresses as 32 bytes and back', () => {
    const random = randomOf('share-base58')
    const known = [
      'So11111111111111111111111111111111111111112',
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      '11111111111111111111111111111111'
    ]

    known.forEach((address) => expect(addressOf(addressBytesOf(address))).toBe(address))
    Array.from({ length: 300 }, () => randomAddress(random)).forEach((address) => {
      expect(addressOf(addressBytesOf(address))).toBe(address)
    })

    expect(addressBytesOf('So1111111111111111111111111111111111111111O')).toBeNull()
    expect(addressBytesOf('1'.repeat(44))).toBeNull()
  })
})
