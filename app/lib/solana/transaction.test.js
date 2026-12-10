import { describe, expect, it } from 'vitest'
import {
  getBase64Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder
} from '@solana/kit'
import { getCloseAccountInstruction } from '@solana-program/token'
import { FEE_LIMITS } from '@/app/lib/solana/constants'
import { fakeAddress } from '@/app/lib/solana/testAddresses'
import {
  buildMessage,
  computeUnitLimitFor,
  computeUnitPriceFor,
  fitsInOneTransaction,
  hasTokenAmount,
  networkFeeLamports,
  toBase64,
  tokenAmountIn,
  unitsConsumedOf
} from '@/app/lib/solana/transaction'

const OWNER = fakeAddress(1)
const BLOCKHASH = { blockhash: fakeAddress(200), lastValidBlockHeight: 99n }

describe('buildMessage and toBase64', () => {
  it('makes an unsigned v0 transaction the owner pays for', () => {
    const close = getCloseAccountInstruction({
      account: fakeAddress(2),
      destination: OWNER,
      owner: OWNER
    })

    const message = buildMessage({
      feePayer: OWNER,
      instructions: [close],
      blockhash: BLOCKHASH,
      computeUnitLimit: 30_000,
      computeUnitPrice: 50_000n
    })

    const bytes = getBase64Encoder().encode(toBase64(message))
    const transaction = getTransactionDecoder().decode(bytes)
    const compiled = getCompiledTransactionMessageDecoder().decode(transaction.messageBytes)

    expect(compiled.version).toBe(0)
    expect(compiled.staticAccounts[0]).toBe(OWNER)
    expect(compiled.header.numSignerAccounts).toBe(1)
    expect(compiled.lifetimeToken).toBe(BLOCKHASH.blockhash)
    expect(Object.keys(transaction.signatures)).toEqual([OWNER])
    expect(transaction.signatures[OWNER]).toBe(null)
    expect(compiled.instructions).toHaveLength(3)
    expect(fitsInOneTransaction(message)).toBe(true)
  })
})

describe('computeUnitLimitFor', () => {
  it('adds a 20% margin within the allowed range', () => {
    expect(computeUnitLimitFor(100_000)).toBe(120_000)
    expect(computeUnitLimitFor(1000)).toBe(FEE_LIMITS.minComputeUnitLimit)
    expect(computeUnitLimitFor(1_300_000)).toBe(FEE_LIMITS.maxComputeUnitLimit)
  })

  it('keeps the highest limit when the test run did not say how much it used', () => {
    expect(computeUnitLimitFor(null)).toBe(FEE_LIMITS.maxComputeUnitLimit)
    expect(computeUnitLimitFor(undefined)).toBe(FEE_LIMITS.maxComputeUnitLimit)
  })
})

describe('unitsConsumedOf', () => {
  it('reads what the test run used, and null when it did not say', () => {
    expect(unitsConsumedOf({ unitsConsumed: 41_000n })).toBe(41_000)
    expect(unitsConsumedOf({ unitsConsumed: 41_000 })).toBe(41_000)

    const unknown = [{}, { unitsConsumed: null }, { unitsConsumed: 0n }, { unitsConsumed: 'x' }]
    unknown.forEach((value) => expect(unitsConsumedOf(value)).toBeNull())
  })
})

describe('tokenAmountIn and hasTokenAmount', () => {
  const accountWith = (amount) => ({ data: { parsed: { info: { tokenAmount: { amount } } } } })

  it('reads a token balance, and tells a missing account apart from an empty one', () => {
    expect(tokenAmountIn(accountWith('250'))).toBe(250n)
    expect(hasTokenAmount(accountWith('0'))).toBe(true)
    expect(hasTokenAmount(null)).toBe(false)
    expect(hasTokenAmount({ data: ['', 'base64'] })).toBe(false)
    expect(tokenAmountIn(null)).toBe(0n)
  })
})

describe('computeUnitPriceFor', () => {
  it('uses the suggestion but never less than the floor', () => {
    expect(computeUnitPriceFor(0n, 200_000)).toBe(FEE_LIMITS.minComputeUnitPrice)
    expect(computeUnitPriceFor(25_000n, 200_000)).toBe(25_000n)
  })

  it('caps the priority fee at 0.001 SOL', () => {
    const limit = 200_000
    const price = computeUnitPriceFor(10_000_000_000n, limit)
    const priorityLamports = price * BigInt(limit) / 1_000_000n

    expect(priorityLamports).toBe(FEE_LIMITS.maxPriorityFeeLamports)
  })
})

describe('networkFeeLamports', () => {
  it('adds the base fee and the rounded-up priority fee', () => {
    expect(networkFeeLamports({ computeUnitLimit: 20_000, computeUnitPrice: 50_000n })).toBe(6000n)
    expect(networkFeeLamports({ computeUnitLimit: 1, computeUnitPrice: 1n })).toBe(5001n)
    expect(networkFeeLamports({ computeUnitLimit: 1, computeUnitPrice: 0n })).toBe(5000n)
  })
})
