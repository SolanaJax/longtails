import { describe, expect, it } from 'vitest'
import {
  burnResultOf,
  feedResultOf,
  holdsSheet,
  isFinalOutcome,
  isTickedFor,
  saleResultOf
} from '@/app/components/flows/results'

const HOLDINGS = [
  { mint: 'mintA', tokenAccount: 'accountA' },
  { mint: 'mintB', tokenAccount: 'accountB' }
]

describe('holdsSheet', () => {
  it('holds the sheet only while the wallet or the network is working', () => {
    expect(holdsSheet('signing')).toBe(true)
    expect(holdsSheet('confirming')).toBe(true)

    const free = ['pick', 'quoting', 'quoted', 'finished', 'failed', 'unsure', 'preparing',
      'ready', 'stopped', undefined]

    free.forEach((step) => expect(holdsSheet(step)).toBe(false))
  })
})

describe('isTickedFor', () => {
  it('keeps the tick for the plan it was given for, through every step of it', () => {
    const plan = { transactions: [{}, {}] }
    const ready = { phase: 'ready', plan }
    const signing = { ...ready, phase: 'signing' }

    expect(isTickedFor(plan, plan)).toBe(true)
    expect(isTickedFor(plan, signing.plan)).toBe(true)
  })

  it('clears the tick for any new plan, even one with the same contents', () => {
    const plan = { transactions: [{}] }
    const checkedAgain = { transactions: [{}] }

    expect(isTickedFor(plan, checkedAgain)).toBe(false)
    expect(isTickedFor(null, plan)).toBe(false)
    expect(isTickedFor(null, null)).toBe(false)
    expect(isTickedFor(undefined, undefined)).toBe(false)
  })
})

describe('isFinalOutcome', () => {
  it('reports every outcome where a transaction went out, or may have', () => {
    const final = ['confirmed', 'failed', 'expired', 'unknown']

    final.forEach((outcome) => expect(isFinalOutcome(outcome)).toBe(true))
    expect(isFinalOutcome('notSent')).toBe(false)
    expect(isFinalOutcome('pending')).toBe(false)
  })
})

describe('saleResultOf', () => {
  it('passes the outcome and signature on', () => {
    expect(saleResultOf({ outcome: 'failed', signature: 'sig', mint: 'mintA' })).toEqual({
      outcome: 'failed',
      signature: 'sig',
      mint: 'mintA'
    })
  })

  it('has no signature when the wallet stopped before saying', () => {
    expect(saleResultOf({ outcome: 'unknown', mint: 'mintA' }).signature).toBe(null)
  })
})

describe('burnResultOf', () => {
  it('lists every ghost as closed when the burn is confirmed', () => {
    expect(burnResultOf({ outcome: 'confirmed', signature: 'sig', holdings: HOLDINGS })).toEqual({
      outcome: 'confirmed',
      signature: 'sig',
      mints: ['mintA', 'mintB'],
      closed: ['mintA', 'mintB']
    })
  })

  it('never claims a ghost was closed for any other outcome', () => {
    const others = ['failed', 'expired', 'unknown']

    others.forEach((outcome) => {
      const result = burnResultOf({ outcome, signature: 'sig', holdings: HOLDINGS })

      expect(result.closed).toEqual([])
      expect(result.mints).toEqual(['mintA', 'mintB'])
    })

    expect(burnResultOf({ outcome: 'unknown', holdings: HOLDINGS }).signature).toBe(null)
  })
})

describe('feedResultOf', () => {
  const quote = { usd: '5.00', outUiAmount: '2867415.0405', pricePerTokenUsd: 0.0000017437 }

  it('passes on the quoted fill with the outcome', () => {
    expect(feedResultOf({ outcome: 'confirmed', signature: 'sig', mint: 'mintA', quote })).toEqual({
      outcome: 'confirmed',
      signature: 'sig',
      mint: 'mintA',
      usd: '5.00',
      tokens: '2867415.0405',
      priceUsd: 0.0000017437
    })
  })

  it('has no signature when the wallet never said', () => {
    expect(feedResultOf({ outcome: 'unknown', mint: 'mintA', quote }).signature).toBe(null)
  })
})
