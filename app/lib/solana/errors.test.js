import { describe, expect, it } from 'vitest'
import { isPlainError, plainError, simulationMessageOf } from '@/app/lib/solana/errors'

describe('plainError', () => {
  it('marks errors that are safe to show', () => {
    expect(isPlainError(plainError('Nope'))).toBe(true)
    expect(isPlainError(new Error('raw'))).toBe(false)
    expect(isPlainError(null)).toBe(false)
  })
})

describe('simulationMessageOf', () => {
  it('turns common failures into plain words', () => {
    const cases = [
      [{ error: 'AccountNotFound' }, 'enough SOL'],
      [{ error: { InstructionError: [2, { Custom: 6001n }] } }, 'price moved'],
      [{ error: {}, logs: ['Program log: Error: Account is frozen'] }, 'frozen'],
      [{ error: {}, logs: ['Program log: Error: insufficient funds'] }, 'no longer holds'],
      [{ error: { InstructionError: [0, 'InvalidAccountData'] } }, 'test run']
    ]

    cases.forEach(([result, words]) => {
      expect(simulationMessageOf(result)).toContain(words)
    })
  })
})
