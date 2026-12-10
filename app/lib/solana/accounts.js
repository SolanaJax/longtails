import { address } from '@solana/kit'
import { findAssociatedTokenPda } from '@solana-program/token'
import { PROGRAMS } from '@/app/lib/solana/constants'

const TOKEN_PROGRAMS = [PROGRAMS.token, PROGRAMS.token2022]

export const isTokenProgram = (program) => TOKEN_PROGRAMS.includes(program)

const extensionsOf = (info) => info.extensions || []

const extensionOf = (info, name) => extensionsOf(info).find((item) => item.extension === name)

const extensionState = (info, name) => extensionOf(info, name)?.state

// The parsed part of a jsonParsed RPC answer, when it is a `type` owned by a token program.
const parsedOf = (value, type) => {
  const parsed = value?.data?.parsed
  const isWanted = parsed?.type === type && isTokenProgram(value.owner)

  return isWanted
    ? parsed
    : null
}

const isGiven = (value) => value !== undefined && value !== null && value !== ''

// No fee extension means no fees held. An extension without a readable amount is null, never 0.
const withheldFeesOf = (info) => {
  const extension = extensionOf(info, 'transferFeeAmount')
  if (!extension) return 0n

  const raw = extension.state?.withheldAmount

  return isGiven(raw)
    ? BigInt(raw)
    : null
}

// The RPC sends null when nobody can mint more. A missing field is undefined: not known, so it
// never passes for "nobody".
const mintAuthorityOf = (info) => {
  if (!('mintAuthority' in info)) return undefined

  return info.mintAuthority || null
}

/**
 * Plain view of a token account from a jsonParsed RPC answer, or null when it is not one.
 * Every account is untrusted data, so each field is read and converted on its own.
 */
export const tokenAccountOf = (accountAddress, value) => {
  const parsed = parsedOf(value, 'account')
  if (!parsed) return null

  const { info } = parsed

  return {
    address: accountAddress,
    program: value.owner,
    lamports: BigInt(value.lamports),
    owner: info.owner,
    mint: info.mint,
    state: info.state,
    isNative: Boolean(info.isNative),
    amount: BigInt(info.tokenAmount.amount),
    decimals: Number(info.tokenAmount.decimals),
    uiAmountString: info.tokenAmount.uiAmountString ?? null,
    closeAuthority: info.closeAuthority || null,
    withheldFees: withheldFeesOf(info),
    hasConfidentialTransfers: Boolean(extensionOf(info, 'confidentialTransferAccount'))
  }
}

// The highest of the two transfer fees a Token-2022 mint lists. One is for older epochs, one for
// newer, and the switch can come any time, so the higher one is the one to plan for.
const transferFeeBpsOf = (info) => {
  const state = extensionState(info, 'transferFeeConfig')
  if (!state) return 0

  const rates = [state.olderTransferFee, state.newerTransferFee]
    .map((fee) => Number(fee?.transferFeeBasisPoints ?? 0))

  return Math.max(...rates)
}

export const mintOf = (mintAddress, value) => {
  const parsed = parsedOf(value, 'mint')
  if (!parsed) return null

  const { info } = parsed

  return {
    address: mintAddress,
    program: value.owner,
    decimals: Number(info.decimals),
    paused: Boolean(extensionState(info, 'pausableConfig')?.paused),
    mintAuthority: mintAuthorityOf(info),
    supply: isGiven(info.supply) ? BigInt(info.supply) : null,
    transferFeeBps: transferFeeBpsOf(info),
    startsFrozen: extensionState(info, 'defaultAccountState')?.accountState === 'frozen',
    nonTransferable: Boolean(extensionOf(info, 'nonTransferable'))
  }
}

export const fetchParsedAccounts = async (rpc, addresses) => {
  const { value } = await rpc
    .getMultipleAccounts(addresses.map((item) => address(item)), { encoding: 'jsonParsed' })
    .send()

  return value
}

export const associatedTokenAddress = async ({ owner, mint, program }) => {
  const [ata] = await findAssociatedTokenPda({
    owner: address(owner),
    mint: address(mint),
    tokenProgram: address(program)
  })

  return ata
}
