import { rememberIn } from '@/app/lib/coingecko/cache'
import { fetchWalletTransfers } from '@/app/lib/coingecko/endpoints'
import { isPlanError } from '@/app/lib/coingecko/client'
import { msOf } from '@/app/lib/coingecko/parse'
import { PRIORITY } from '@/app/lib/coingecko/queue'
import { cacheFile, readJson, writeJson } from '@/app/lib/history/store'
import { rpcCall } from '@/app/lib/holdings/rpc'
import { WSOL } from '@/app/lib/holdings/parse'

const DAY_MS = 24 * 3_600_000

// The transfers endpoint takes windows of at most 30 days. Seven windows of 29 days reach
// back about 200 days, past the 180 days where a pet becomes an elder.
const WINDOW_MS = 29 * DAY_MS
const WINDOW_COUNT = 7
const TRANSFER_PAGES = 3

// Each signatures page holds 1000. A busy account may have more than we walk, and then
// the answer is the oldest one we saw: the wallet has held it at least that long.
const SIGNATURE_PAGES = 5
const SIGNATURES_PER_PAGE = 1000

const UNKNOWN_TTL_MS = 3_600_000
const FILE_NAME = 'acquired.json'

// Caps for a server that runs for days. The dates kept longest without use go first.
const MAX_KNOWN = 20_000
const MAX_UNKNOWN = 5_000

const state = {
  known: null,
  loaded: null,
  unknownUntil: new Map(),
  pending: new Map()
}

const readKnownFile = async () => {
  const saved = await readJson(cacheFile(FILE_NAME), {})
  state.loaded = new Map(Object.entries(saved ?? {}))

  return state.loaded
}

const loadKnown = async () => {
  state.known ??= readKnownFile()

  return state.known
}

const isoMinute = (ms) => new Date(ms).toISOString().slice(0, 16)

const isIncoming = (attributes) => attributes?.direction === 'in'

const isTime = (time) => time !== null

const earliestIn = (transfers) => {
  const times = transfers
    .map((transfer) => transfer?.attributes)
    .filter(isIncoming)
    .map((attributes) => msOf(attributes.block_timestamp))
    .filter(isTime)

  return times.length > 0
    ? Math.min(...times)
    : null
}

// The earliest incoming transfer in one window. The API lists newest first, so pages past
// TRANSFER_PAGES could hold an older one.
const earliestInWindow = async (wallet, mint, from, to) => {
  let cursor
  let earliest = null

  for (let page = 0; page < TRANSFER_PAGES; page += 1) {
    const response = await fetchWalletTransfers(wallet, {
      token: mint,
      from: isoMinute(from),
      to: isoMinute(to),
      direction: 'in',
      cursor
    })

    const found = earliestIn(response.body?.data ?? [])
    if (found !== null) earliest = Math.min(earliest ?? found, found)

    cursor = response.body?.meta?.next_cursor
    if (!cursor) break
  }

  return earliest
}

// Analyst only. Walks windows from the oldest to the newest and stops at the first one
// with an incoming transfer. That is never proof of the first purchase: the live API showed
// a wallet that had held USDC since 2022 with no incoming USDC in the 200 days walked. So
// this only stands in when the RPC cannot say when the token account was opened.
const fromTransfers = async (wallet, mint, now) => {
  for (let index = WINDOW_COUNT - 1; index >= 0; index -= 1) {
    const to = now - index * WINDOW_MS
    const earliest = await earliestInWindow(wallet, mint, to - WINDOW_MS, to)

    if (earliest !== null) return earliest
  }

  return null
}

const oldestBlockTime = (signatures) => {
  const times = signatures
    .map((signature) => signature.blockTime)
    .filter(Number.isFinite)

  return times.length > 0
    ? Math.min(...times) * 1000
    : null
}

// The first signature on a token account is when it was opened, which is when the
// wallet first received the token into it. When the walk stops before the first signature,
// the oldest one seen only says "held at least this long": `complete` is false.
const fromSignatures = async (account) => {
  let before
  let oldest = null
  let reachedStart = false

  for (let page = 0; page < SIGNATURE_PAGES; page += 1) {
    const signatures = await rpcCall('getSignaturesForAddress', [
      account,
      { limit: SIGNATURES_PER_PAGE, before }
    ], { priority: PRIORITY.background })

    const pageOldest = oldestBlockTime(signatures ?? [])
    if (pageOldest !== null) oldest = Math.min(oldest ?? pageOldest, pageOldest)

    reachedStart = (signatures?.length ?? 0) < SIGNATURES_PER_PAGE
    if (reachedStart) break

    before = signatures.at(-1).signature
  }

  return { at: oldest, complete: reachedStart }
}

const signaturesOrNull = async (account) => {
  if (!account) return null

  try {
    return await fromSignatures(account)
  } catch {
    return null
  }
}

const transfersOrNull = async (wallet, mint, now) => {
  try {
    return await fromTransfers(wallet, mint, now)
  } catch (error) {
    if (isPlanError(error)) return null

    throw error
  }
}

const isDate = (value) => value !== null && value !== undefined

// A date that only says "held at least since then" is no use when it is under a day old:
// it would make an egg of a pet that may be years old.
const olderTrustedOf = (dates, now) => {
  const known = dates.filter(isDate)
  if (known.length === 0) return null

  const oldest = Math.min(...known)

  return now - oldest < DAY_MS
    ? null
    : oldest
}

// The RPC goes first: a token account's first signature is the real answer, and it costs no
// Coingecko calls. Transfers only stand in when that walk could not reach the start.
// Coingecko does not list native SOL transfers, so SOL only ever asks the RPC.
const lookUp = async (wallet, holding) => {
  const isNativeSol = holding.address === WSOL && !holding.tokenAccount
  const now = Date.now()
  const account = holding.tokenAccount ?? (isNativeSol ? wallet : null)

  const signatures = await signaturesOrNull(account)
  const opened = signatures?.complete ? signatures.at : null
  if (opened !== null) return opened

  const transfers = isNativeSol
    ? null
    : await transfersOrNull(wallet, holding.address, now)

  return olderTrustedOf([transfers, signatures?.at], now)
}

const remember = async (key, value) => {
  if (value === null) {
    rememberIn(state.unknownUntil, key, Date.now() + UNKNOWN_TTL_MS, MAX_UNKNOWN)

    return
  }

  const known = await loadKnown()

  rememberIn(known, key, value, MAX_KNOWN)

  await writeJson(cacheFile(FILE_NAME), Object.fromEntries(known))
}

const unknownRecently = (key) => (state.unknownUntil.get(key) ?? 0) > Date.now()

/**
 * Unix ms of the first time the wallet received this token, or null when unknown.
 * Cached in memory and in acquired.json in the cache folder (see history/store.js).
 * @param {string} wallet
 * @param {import('@/app/lib/pet/contract').Holding} holding
 * @returns {Promise<number|null>}
 */
export const acquiredAtOf = async (wallet, holding) => {
  const key = keyOf(wallet, holding)
  const known = await loadKnown()
  if (known.has(key)) return known.get(key)
  if (unknownRecently(key)) return null
  if (state.pending.has(key)) return state.pending.get(key)

  const promise = lookUp(wallet, holding)
    .catch(() => null)
    .then(async (value) => {
      await remember(key, value)
      state.pending.delete(key)

      return value
    })

  state.pending.set(key, promise)

  return promise
}

const keyOf = (wallet, holding) => `${ wallet }:${ holding.address }`

/**
 * The answer acquiredAtOf would give right now without looking anything up: Unix ms, null
 * when the last lookup found nothing, or undefined when it has to look.
 */
export const acquiredAtIfKnown = (wallet, holding) => {
  const key = keyOf(wallet, holding)
  if (state.loaded?.has(key)) return state.loaded.get(key)
  if (unknownRecently(key)) return null

  return undefined
}

// For tests: forget everything in memory.
export const resetAcquired = () => {
  state.known = null
  state.loaded = null
  state.unknownUntil.clear()
  state.pending.clear()
}
