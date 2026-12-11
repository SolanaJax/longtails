import { afterEach, describe, expect, it, vi } from 'vitest'
import { rpcUrl } from '@/app/lib/solana/endpoint'

describe('rpcUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('is the public RPC with no key', () => {
    vi.stubEnv('HELIUS_RPC_KEY', '')

    expect(rpcUrl()).toBe('https://api.mainnet-beta.solana.com')
  })

  it('is Helius with the key, without spaces or a line break around it', () => {
    vi.stubEnv('HELIUS_RPC_KEY', ' abc-123\n')

    expect(rpcUrl()).toBe('https://mainnet.helius-rpc.com/?api-key=abc-123')
  })

  it('treats a key of only spaces as no key', () => {
    vi.stubEnv('HELIUS_RPC_KEY', '  ')

    expect(rpcUrl()).toBe('https://api.mainnet-beta.solana.com')
  })
})
