import { describe, expect, it } from 'vitest'
import { feedWarningsOf } from '@/app/components/flows/words'
import { SAMPLE_FEED_QUOTE, SAMPLE_FEED_WARNING_QUOTE, SAMPLE_PLAN } from '@/app/lab/flows/samples'

const sumOf = (values) => values.reduce((total, value) => total + BigInt(value), 0n)

describe('SAMPLE_PLAN', () => {
  const holdings = SAMPLE_PLAN.transactions.flatMap((transaction) => transaction.holdings)

  it('burns real amounts, with one empty account that is only closed', () => {
    const empty = holdings.filter((item) => item.burnAmount === '0')

    const amounts = holdings.map((item) => item.burnAmount)

    expect(amounts).toEqual(['66000000', '1250000000000', '4200', '0'])
    expect(empty).toHaveLength(1)
  })

  it('adds up like a real plan', () => {
    const [transaction] = SAMPLE_PLAN.transactions

    expect(sumOf(holdings.map((item) => item.rentLamports))).toBe(BigInt(transaction.rentLamports))
    expect(SAMPLE_PLAN.rentLamports).toBe(transaction.rentLamports)
    expect(SAMPLE_PLAN.networkFeeLamports).toBe(transaction.networkFeeLamports)
  })

  it('has a name and a reason for every ghost left alone', () => {
    SAMPLE_PLAN.skipped.forEach((item) => {
      expect(SAMPLE_PLAN.tokens[item.mint]).toBeTruthy()
      expect(item.reason.length).toBeGreaterThan(10)
    })
  })
})

describe('feed samples', () => {
  it('show no warning for the plain feed and every warning for the other one', () => {
    expect(feedWarningsOf(SAMPLE_FEED_QUOTE)).toEqual([])
    expect(feedWarningsOf(SAMPLE_FEED_WARNING_QUOTE)).toHaveLength(4)
  })
})
