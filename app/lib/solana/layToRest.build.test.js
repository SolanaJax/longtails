import { describe, expect, it, vi } from 'vitest'
import { fakeAddress } from '@/app/lib/solana/testAddresses'

// The builder with a stand-in RPC that records what it is asked. No network.
const { rpc } = vi.hoisted(() => {
  const answer = (value) => ({ send: async () => ({ value }) })

  return {
    rpc: {
      getTokenAccountsByOwner: vi.fn(() => answer([])),
      getMultipleAccounts: vi.fn((addresses) => answer(addresses.map(() => null)))
    }
  }
})

vi.mock('@/app/lib/solana/rpc', async (importOriginal) => ({
  ...(await importOriginal()),
  getRpc: () => rpc
}))

const { buildLayToRestTransaction } = await import('@/app/lib/solana/layToRest')

const OWNER = fakeAddress(1)

describe('buildLayToRestTransaction', () => {
  it('leaves a holding with no token account alone, and never looks up its other accounts', () => {
    const holding = {
      address: fakeAddress(10),
      amount: 5,
      valueUsd: 0,
      tokenAccount: null,
      tokenProgram: null
    }

    return buildLayToRestTransaction({ owner: OWNER, holdings: [holding] }).then((plan) => {
      expect(plan.transactions).toEqual([])
      expect(plan.skipped).toEqual([
        {
          mint: holding.address,
          tokenAccount: null,
          reason: 'We could not read this wallet\'s token account for this token, so it is left ' +
            'alone.'
        }
      ])

      expect(rpc.getTokenAccountsByOwner).not.toHaveBeenCalled()
      expect(rpc.getMultipleAccounts).not.toHaveBeenCalled()
    })
  })
})
