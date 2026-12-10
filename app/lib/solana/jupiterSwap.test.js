import { describe, expect, it } from 'vitest'
import { getBase64Encoder } from '@solana/kit'
import { MINTS, PROGRAMS } from '@/app/lib/solana/constants'
import { baseUnitsOf, decodeJupiterSwap, swapProblemsOf } from '@/app/lib/solana/jupiterSwap'
import { fakeAddress } from '@/app/lib/solana/testAddresses'
import { swapBytesOf } from '@/app/lib/solana/testSwaps'

const OWNER = fakeAddress(1)
const SOURCE = fakeAddress(2)
const TARGET = fakeAddress(3)
const MINT = fakeAddress(4)
const STRANGER = fakeAddress(7)

// Swap data from two live /swap/v2/build answers (December 2026): BONK through
// shared_accounts_route_v2, and PYUSD (Token-2022) through route_v2
const LIVE_SHARED = '0ZhTk3z+2OkAGvHAQgoJAADj2DQKAAAAAGQAAAAAAAQAAAARAKYNAAHVARAnAQTPkPXZdooRVWNIP84' +
  'ADAAFAFsUAAQXAQ8FAAQ='

const LIVE_ROUTE = 'u2T6zDHErxSA8PoCAAAAAKYU+wIAAAAAZAAAAAAABAAAAChFBQABLwAAECcBAjAQJwIEdAHLIQAE'

const bytes = (base64) => getBase64Encoder().encode(base64)

// route_v2 accounts: owner, source, target, both mints, both token programs, other destination
const routeAccounts = (otherDestination = PROGRAMS.jupiter) => [
  OWNER,
  SOURCE,
  TARGET,
  MINT,
  MINTS.usdc,
  PROGRAMS.token2022,
  PROGRAMS.token,
  otherDestination,
  fakeAddress(9),
  PROGRAMS.jupiter
]

const EXPECTED = {
  owner: OWNER,
  sources: [SOURCE],
  target: TARGET,
  amount: 50000000n,
  slippageBps: 100,
  outAmount: 50009254n,
  minimumOut: 49509162n,
  inputMint: MINT,
  outputMint: MINTS.usdc
}

describe('decodeJupiterSwap', () => {
  it('reads the live shared accounts route the way the IDL lays it out', () => {
    const accounts = Array.from({ length: 12 }, (_, index) => fakeAddress(index + 20))

    expect(decodeJupiterSwap(bytes(LIVE_SHARED), accounts)).toEqual({
      kind: 'shared_accounts_route_v2',
      inAmount: 9939674263834n,
      quotedOutAmount: 171235555n,
      slippageBps: 100,
      platformFeeBps: 0,
      positiveSlippageBps: 0,
      authority: accounts[1],
      source: accounts[2],
      destination: accounts[5],
      sourceMint: accounts[6],
      destinationMint: accounts[7]
    })
  })

  it('reads the live plain route, with its optional destination', () => {
    expect(decodeJupiterSwap(bytes(LIVE_ROUTE), routeAccounts())).toMatchObject({
      kind: 'route_v2',
      inAmount: 50000000n,
      quotedOutAmount: 50009254n,
      slippageBps: 100,
      authority: OWNER,
      source: SOURCE,
      destination: TARGET,
      otherDestination: PROGRAMS.jupiter
    })
  })

  it('reads each argument from its own place, for both kinds', () => {
    const args = {
      inAmount: 11n,
      quotedOutAmount: 22n,
      slippageBps: 33,
      platformFeeBps: 44,
      positiveSlippageBps: 55
    }

    const accounts = Array.from({ length: 12 }, (_, index) => fakeAddress(index + 20))
    const kinds = ['shared', 'route']

    kinds.forEach((kind) => {
      expect(decodeJupiterSwap(swapBytesOf({ kind, ...args }), accounts)).toMatchObject(args)
    })
  })

  it('reads nothing it does not know, or that is cut short', () => {
    const live = bytes(LIVE_ROUTE)

    expect(decodeJupiterSwap(live.subarray(0, 20), routeAccounts())).toBe(null)
    expect(decodeJupiterSwap(live, routeAccounts().slice(0, 5))).toBe(null)
    expect(decodeJupiterSwap(new Uint8Array(40), routeAccounts())).toBe(null)
    expect(decodeJupiterSwap(null, routeAccounts())).toBe(null)
  })
})

describe('swapProblemsOf', () => {
  const swapWith = (accounts, data = {}) => decodeJupiterSwap(
    swapBytesOf({ kind: 'route', inAmount: 50000000n, quotedOutAmount: 50009254n, ...data }),
    accounts
  )

  it('accepts the live route when it matches what was asked and shown', () => {
    expect(swapProblemsOf(decodeJupiterSwap(bytes(LIVE_ROUTE), routeAccounts()), EXPECTED))
      .toEqual([])
  })

  it('accepts either rounding of the minimum, and nothing past it', () => {
    const swap = swapWith(routeAccounts())

    expect(swapProblemsOf(swap, { ...EXPECTED, minimumOut: 49509161n })).toEqual([])
    expect(swapProblemsOf(swap, { ...EXPECTED, minimumOut: 49509160n }))
      .toEqual(['swap minimum is not the minimum shown'])

    expect(swapProblemsOf(swap, { ...EXPECTED, minimumOut: 49509163n }))
      .toEqual(['swap minimum is not the minimum shown'])

    expect(swapProblemsOf(swap, { ...EXPECTED, minimumOut: null }))
      .toEqual(['swap minimum is not the minimum shown'])
  })

  it('refuses an output sent to another account through the optional destination', () => {
    const elsewhere = swapWith(routeAccounts(STRANGER))
    const unknown = swapWith(routeAccounts(null))

    expect(swapProblemsOf(elsewhere, EXPECTED)).toEqual(['swap sends the output somewhere else'])
    expect(swapProblemsOf(unknown, EXPECTED)).toEqual(['swap sends the output somewhere else'])
    expect(swapProblemsOf(swapWith(routeAccounts(TARGET)), EXPECTED)).toEqual([])
  })

  it('refuses another owner, other tokens and unknown accounts', () => {
    const accounts = routeAccounts()
    const otherOwner = swapWith([STRANGER, ...accounts.slice(1)])
    const otherMint = swapWith([...accounts.slice(0, 3), STRANGER, ...accounts.slice(4)])
    const hidden = swapWith([OWNER, null, ...accounts.slice(2)])

    expect(swapProblemsOf(otherOwner, EXPECTED)).toEqual(['swap is not signed by the owner'])
    expect(swapProblemsOf(otherMint, EXPECTED)).toEqual(['swap is for other tokens'])
    expect(swapProblemsOf(hidden, EXPECTED)).toEqual(['swap spends from another token account'])
  })

  it('skips the mint check when the mints are not known, as in the browser', () => {
    const otherMint = swapWith([...routeAccounts().slice(0, 3), null, ...routeAccounts().slice(4)])
    const browser = { ...EXPECTED, inputMint: undefined, outputMint: undefined }

    expect(swapProblemsOf(otherMint, browser)).toEqual([])
  })

  it('names a swap it could not read', () => {
    expect(swapProblemsOf(null, EXPECTED))
      .toEqual(['swap is a Jupiter instruction this app cannot read'])
  })
})

describe('baseUnitsOf', () => {
  it('reads whole numbers only', () => {
    expect(baseUnitsOf('123')).toBe(123n)
    expect(baseUnitsOf(5n)).toBe(5n)

    const broken = ['', '1.5', '-1', 'abc', null, undefined, 12]
    broken.forEach((value) => expect(baseUnitsOf(value)).toBe(null))
  })
})
