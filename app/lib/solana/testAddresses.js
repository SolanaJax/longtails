import { getAddressDecoder } from '@solana/kit'

// Deterministic, valid addresses for tests. Not real accounts.
export const fakeAddress = (seed) => getAddressDecoder().decode(new Uint8Array(32).fill(seed))
