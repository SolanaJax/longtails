import { describe, expect, it, vi } from 'vitest'
import { getRpc } from '@/app/lib/solana/rpc'
import { checkSignatures, outcomeOf } from '@/app/lib/solana/status'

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

vi.mock('@/app/lib/solana/rpc', () => ({ getRpc: vi.fn() }))

it('only reads height for a missing signature with a known expiry', async () => {
  const confirmed = { confirmationStatus: 'confirmed', err: null }
  const signatures = ['1'.repeat(64)]
  const getBlockHeight = vi.fn(() => ({ send: async () => 2000n }))
  const check = async (status, lastValidBlockHeight) => {
    const getSignatureStatuses = () => ({ send: async () => ({ value: [status] }) })
    getRpc.mockReturnValue({ getBlockHeight, getSignatureStatuses })
    const [result] = await checkSignatures({ signatures, lastValidBlockHeight })

    return result.outcome
  }

  expect(await check(confirmed, 1000n)).toBe('confirmed')
  expect(await check(null, null)).toBe('pending')
  expect(getBlockHeight).not.toHaveBeenCalled()
  expect(await check(null, 1000n)).toBe('expired')
  expect(getBlockHeight).toHaveBeenCalledTimes(1)
})
