import { describe, expect, it } from 'vitest'
import { PROGRAMS } from '@/app/lib/solana/constants'
import { associatedTokenAddress, mintOf, tokenAccountOf } from '@/app/lib/solana/accounts'

const WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'

// Shapes as Kit returns jsonParsed accounts: big numbers arrive as bigint
const token2022Account = {
  owner: PROGRAMS.token2022,
  lamports: 2157600n,
  data: {
    program: 'spl-token-2022',
    parsed: {
      type: 'account',
      info: {
        extensions: [
          { extension: 'immutableOwner' },
          { extension: 'transferFeeAmount', state: { withheldAmount: 33333300000n } }
        ],
        isNative: false,
        mint: '61gQKuiQZsKuD9ixZSvbGUCL4mtPyFXPmeRw9kqwhHTK',
        owner: WALLET,
        state: 'initialized',
        tokenAmount: { amount: '633332700000', decimals: 6n, uiAmountString: '633332.7' }
      }
    }
  }
}

const pausedMint = {
  owner: PROGRAMS.token2022,
  lamports: 1n,
  data: {
    parsed: {
      type: 'mint',
      info: {
        decimals: 8n,
        extensions: [{ extension: 'pausableConfig', state: { paused: true } }]
      }
    }
  }
}

describe('tokenAccountOf', () => {
  it('reads the fields the builders rely on', () => {
    expect(tokenAccountOf('Vo87', token2022Account)).toEqual({
      address: 'Vo87',
      program: PROGRAMS.token2022,
      lamports: 2157600n,
      owner: WALLET,
      mint: '61gQKuiQZsKuD9ixZSvbGUCL4mtPyFXPmeRw9kqwhHTK',
      state: 'initialized',
      isNative: false,
      amount: 633332700000n,
      decimals: 6,
      uiAmountString: '633332.7',
      closeAuthority: null,
      withheldFees: 33333300000n,
      hasConfidentialTransfers: false
    })
  })

  it('notices confidential transfer accounts', () => {
    const info = token2022Account.data.parsed.info
    const confidential = {
      ...token2022Account,
      data: {
        parsed: {
          type: 'account',
          info: { ...info, extensions: [{ extension: 'confidentialTransferAccount' }] }
        }
      }
    }

    expect(tokenAccountOf('x', confidential).hasConfidentialTransfers).toBe(true)
  })

  it('reads held fees as 0 only when there is no fee extension', () => {
    const info = token2022Account.data.parsed.info
    const withExtensions = (extensions) => ({
      ...token2022Account,
      data: { parsed: { type: 'account', info: { ...info, extensions } } }
    })

    const noFees = withExtensions([{ extension: 'immutableOwner' }])
    const unreadable = withExtensions([{ extension: 'transferFeeAmount', state: {} }])
    const noState = withExtensions([{ extension: 'transferFeeAmount' }])

    expect(tokenAccountOf('x', noFees).withheldFees).toBe(0n)
    expect(tokenAccountOf('x', unreadable).withheldFees).toBe(null)
    expect(tokenAccountOf('x', noState).withheldFees).toBe(null)
  })

  it('returns null for missing accounts, mints and other programs', () => {
    expect(tokenAccountOf('x', null)).toBe(null)
    expect(tokenAccountOf('x', pausedMint)).toBe(null)
    expect(tokenAccountOf('x', { ...token2022Account, owner: PROGRAMS.system })).toBe(null)
  })
})

describe('mintOf', () => {
  it('reads decimals and the paused flag', () => {
    expect(mintOf('m', pausedMint)).toEqual({
      address: 'm',
      program: PROGRAMS.token2022,
      decimals: 8,
      paused: true,
      mintAuthority: undefined,
      supply: null,
      transferFeeBps: 0,
      startsFrozen: false,
      nonTransferable: false
    })
  })

  it('reads the higher transfer fee, frozen new accounts and non-transferable tokens', () => {
    const withExtensions = (extensions) => {
      const info = { ...pausedMint.data.parsed.info, extensions }

      return mintOf('m', { ...pausedMint, data: { parsed: { type: 'mint', info } } })
    }

    const fee = (older, newer) => ({
      extension: 'transferFeeConfig',
      state: {
        olderTransferFee: { transferFeeBasisPoints: older },
        newerTransferFee: { transferFeeBasisPoints: newer }
      }
    })

    const frozen = { extension: 'defaultAccountState', state: { accountState: 'frozen' } }
    const open = { extension: 'defaultAccountState', state: { accountState: 'initialized' } }

    expect(withExtensions([fee(0, 269)]).transferFeeBps).toBe(269)
    expect(withExtensions([fee(500, 100)]).transferFeeBps).toBe(500)
    expect(withExtensions([frozen]).startsFrozen).toBe(true)
    expect(withExtensions([open]).startsFrozen).toBe(false)
    expect(withExtensions([{ extension: 'nonTransferable' }]).nonTransferable).toBe(true)
  })

  it('reads the mint authority and the supply', () => {
    const mintWith = (fields) => {
      const info = { ...pausedMint.data.parsed.info, ...fields }

      return mintOf('m', { ...pausedMint, data: { parsed: { type: 'mint', info } } })
    }

    expect(mintWith({ mintAuthority: 'authority', supply: '1000' }))
      .toMatchObject({ mintAuthority: 'authority', supply: 1000n })

    expect(mintWith({ mintAuthority: null, supply: '0' }))
      .toMatchObject({ mintAuthority: null, supply: 0n })
  })

  it('keeps a missing authority or supply unknown, never "nobody" or 0', () => {
    const mint = mintOf('m', pausedMint)

    expect(mint.mintAuthority).toBe(undefined)
    expect(mint.supply).toBe(null)
  })

  it('returns null for token accounts and unknown programs', () => {
    expect(mintOf('m', token2022Account)).toBe(null)
    expect(mintOf('m', { ...pausedMint, owner: PROGRAMS.system })).toBe(null)
  })
})

describe('associatedTokenAddress', () => {
  it('derives the real addresses for both token programs', async () => {
    const bonk = await associatedTokenAddress({
      owner: WALLET,
      mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      program: PROGRAMS.token
    })

    const extended = await associatedTokenAddress({
      owner: WALLET,
      mint: '7UkUZgAqTALsNDYot1iaqdaMKekFxLWPA2uf9hNKE2d3',
      program: PROGRAMS.token2022
    })

    expect(bonk).toBe('qCZEE1btHeVPFFa3kSWk8Gz9u6aTWSGwUwj4PhnEmuR')
    expect(extended).toBe('RaFySHQCas7oUYA2UyWwfHsKbYBUeD812V8faCoYp64')
  })
})
