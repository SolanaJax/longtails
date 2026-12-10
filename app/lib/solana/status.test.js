import { describe, expect, it } from 'vitest'
import { outcomeOf } from '@/app/lib/solana/status'

describe('outcomeOf', () => {
  const base = { status: null, blockHeight: 1_000n, lastValidBlockHeight: 1_000n }

  it('reads the network status first', () => {
    const failure = { InstructionError: [2, { Custom: 1 }] }
    const cases = [
      [{ err: failure, confirmationStatus: 'confirmed' }, 'failed'],
      [{ err: null, confirmationStatus: 'confirmed' }, 'confirmed'],
      [{ err: null, confirmationStatus: 'finalized' }, 'confirmed'],
      [{ err: failure, confirmationStatus: 'finalized' }, 'failed'],
      [{ err: null, confirmationStatus: 'processed' }, 'pending'],
      [{ err: failure, confirmationStatus: 'processed' }, 'pending'],
      [{ err: failure, confirmationStatus: null }, 'pending']
    ]

    cases.forEach(([status, outcome]) => {
      expect(outcomeOf({ ...base, status, blockHeight: 5_000n })).toBe(outcome)
    })
  })

  it('only calls a missing transaction expired once a newer blockhash would have run out too', () => {
    expect(outcomeOf({ ...base, blockHeight: 1_011n })).toBe('pending')
    expect(outcomeOf({ ...base, blockHeight: 1_150n })).toBe('pending')
    expect(outcomeOf({ ...base, blockHeight: 1_160n })).toBe('pending')
    expect(outcomeOf({ ...base, blockHeight: 1_161n })).toBe('expired')
  })

  it('keeps waiting when the expiry is unknown', () => {
    expect(outcomeOf({ ...base, blockHeight: 9_999n, lastValidBlockHeight: null })).toBe('pending')
  })
})
