import { describe, expect, it } from 'vitest'
import { formatPrice } from '@/app/lib/format'
import { cardZerosNoteOf, priceBesideOf, zerosNoteOf } from '@/app/lib/plan/price'
import { spendOf, versusOf } from '@/app/lib/plan/round'
import {
  MYSTERY_LINE,
  SCALED_LINE,
  datesWordsOf,
  mysteryFactsOf,
  rivalHeadlineOf,
  rivalPaidOf,
  sourceLineOf
} from '@/app/lib/plan/words'

const FRIEND = 'Your friend'

const SMALL_DIGITS = '₀₁₂₃₄₅₆₇₈₉'

// "$0.0₆24" read by hand: the small digits are how many zeros follow the point.
const numberOf = (short) => {
  const [, small, digits] = short.match(/^\$0\.0([₀-₉]+)(\d+)$/)
  const zeros = Number([...small].map((digit) => SMALL_DIGITS.indexOf(digit)).join(''))

  return Number(`0.${ '0'.repeat(zeros) }${ digits }`)
}

describe('a friend\'s challenge', () => {
  it('leads with who paid less of the two, from the printed prices', () => {
    expect(rivalHeadlineOf(0.031, { label: FRIEND, paid: 0.032 }))
      .toBe('You paid 3.1% less than your friend')

    expect(rivalHeadlineOf(0.03535, { label: FRIEND, paid: 0.032 }))
      .toBe('You paid 10.5% more than your friend')

    expect(rivalHeadlineOf(1.5213, { label: FRIEND, paid: 1.5208 }))
      .toBe('A tie with your friend: the same price')

    expect(rivalHeadlineOf(1.522, { label: 'Alex', paid: 1.521 }))
      .toBe('A tie with Alex: 0.1% apart')
  })

  it('says who paid less the way the plan\'s headline does', () => {
    expect(versusOf(1, 1.1)).toMatchObject({ outcome: 'won' })
    expect(versusOf(1.1, 1)).toMatchObject({ outcome: 'lost' })
    expect(versusOf(1.004, 1)).toMatchObject({ outcome: 'tie' })
  })

  it('prints the friend\'s price with the digits of the prices beside it', () => {
    expect(rivalPaidOf({ label: FRIEND, paid: 0.032 }, [0.032, 0.03535]))
      .toBe('Your friend paid $0.03200 a coin.')
  })

  it('hands the days bought and the dollars of each to a friend link', () => {
    expect(spendOf([3, 0, 29, 7, 29, 29])).toEqual([
      { day: 0, usd: 1 },
      { day: 3, usd: 1 },
      { day: 7, usd: 1 },
      { day: 29, usd: 3 }
    ])

    expect(spendOf([])).toEqual([])
  })
})

describe('which month it is', () => {
  it('says a real month\'s days, with the year once in the same year', () => {
    expect(datesWordsOf({ from: '2025-11-03', to: '2025-12-02' })).toBe('3 Nov to 2 Dec 2025')
    expect(datesWordsOf({ from: '2025-12-28', to: '2026-01-26' }))
      .toBe('28 Dec 2025 to 26 Jan 2026')

    expect(datesWordsOf({ from: Date.UTC(2025, 10, 3), to: Date.UTC(2025, 11, 2) }))
      .toBe('3 Nov to 2 Dec 2025')

    expect(datesWordsOf(null)).toBeNull()
  })

  it('says on the end card where the prices came from', () => {
    expect(sourceLineOf({ madeUp: true })).toBe('Made-up prices.')
    expect(sourceLineOf({ dates: { from: '2025-11-03', to: '2025-12-02' } }))
      .toBe('Real prices, 3 Nov to 2 Dec 2025.')

    expect(sourceLineOf({})).toBeNull()
  })

  it('names the daily month\'s coin and days in the end card\'s caption', () => {
    const answer = { coin: { symbol: 'TRUMP' }, from: '2026-06-02', to: '2026-07-01' }

    expect(mysteryFactsOf(answer)).toBe('TRUMP · 2 Jun to 1 Jul 2026')
  })

  it('hides the daily month\'s coin and says its prices are scaled', () => {
    expect(MYSTERY_LINE).not.toMatch(/\$/)
    expect(SCALED_LINE).toBe('Prices are scaled so day 1 is $1.00.')
  })
})

describe('a tiny price explained', () => {
  it('says once what the counted zeros mean, and nothing for a price in full', () => {
    expect(zerosNoteOf(0.00002445))
      .toBe('$0.0₄2445 is $0.00002445: the small 4 counts the zeros after the point.')

    expect(zerosNoteOf(0.0151)).toBeNull()
    expect(cardZerosNoteOf([0.0151, 0.00002445])).toMatch(/^\$0\.0₄2445 is/)
    expect(cardZerosNoteOf([0.0151, 1.2])).toBeNull()
  })

  // The pet sheet prints formatPrice ("$0.0₆24") and a plan card its own digits ("$0.0₆2445"):
  // the note quotes each one exactly, and its long form is the same number.
  it('quotes the price as the caller printed it, and spells out that same number', () => {
    const prices = Array.from({ length: 400 }, (_, index) => {
      return (1 + (index * 7919) % 8000 / 1000) * 10 ** -(5 + index % 9)
    })

    const problemsOf = (price) => {
      const printed = [formatPrice(price), priceBesideOf(price, [price, price * 1.37])]
      const notes = [zerosNoteOf(price), zerosNoteOf(price, [price, price * 1.37])]

      return printed.flatMap((short, at) => {
        const match = notes[at]?.match(/^(\S+) is \$(\S+):/)
        if (!match) return [`${ price }: no note for ${ short }`]

        const [, quoted, long] = match
        const sameText = quoted === short
        const sameNumber = Number(long) === numberOf(short)

        return sameText && sameNumber ? [] : [`${ price }: "${ notes[at] }" for ${ short }`]
      })
    }

    expect(prices.flatMap(problemsOf)).toEqual([])
  })
})
