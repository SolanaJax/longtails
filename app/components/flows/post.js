import { WALLET_NOT_ASKED } from '@/app/lib/solana/constants'

const FAILED = 'Something went wrong. Please try again in a minute.'

const readJson = async (response) => {
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || FAILED)

  return data
}

const TOO_SLOW = 'This is taking too long, so we stopped waiting. Nothing was sent to your ' +
  'wallet. Please try again in a minute.'

const fetchWithin = async (path, init, timeoutMs) => {
  try {
    return await fetch(path, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  } catch {
    throw new Error(TOO_SLOW)
  }
}

/**
 * POSTs JSON to one of our API routes. Resolves to the body, or throws with its plain error.
 * Building only prepares a transaction, so giving up after `timeoutMs` is always safe.
 */
export const postJson = async (path, body, { timeoutMs = 90_000 } = {}) => {
  const init = {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }

  return readJson(await fetchWithin(path, init, timeoutMs))
}

export const getJson = async (path, { timeoutMs = 15_000 } = {}) => {
  return readJson(await fetchWithin(path, { cache: 'no-store' }, timeoutMs))
}

export const NOT_MATCHING = 'What came back from our server does not match what we would show ' +
  'you, so nothing was sent to your wallet. Please try again.'

// Wallet error codes. 4001 is the usual "the person said no". Mobile Wallet Adapter uses -3 for
// "not signed", -4 for "signed but not sent", and -1, -2 and -5 when it could not take the request.
const REJECTED_CODES = [4001, -3]
const NOT_SUBMITTED = -4
const NOT_TAKEN_CODES = [-1, -2, -5]
const WALLET_NOT_FOUND = 'ERROR_WALLET_NOT_FOUND'
const SESSION_CLOSED = 'ERROR_SESSION_CLOSED'

// Mobile Wallet Adapter could not reach a wallet at all, so no request went out.
const NEVER_CONNECTED_CODES = [
  'ERROR_SESSION_TIMEOUT',
  'ERROR_ASSOCIATION_CANCELLED',
  'ERROR_BROWSER_NOT_SUPPORTED',
  'ERROR_SECURE_CONTEXT_REQUIRED',
  'ERROR_LOOPBACK_ACCESS_BLOCKED'
]

// The only wallet errors where the transaction may have gone out: the session to a mobile
// wallet broke after the request reached it, before it answered.
const closedBeforeConnecting = ({ code, text }) => code === SESSION_CLOSED &&
  /before connection/i.test(text)

const mayHaveGoneOut = (facts) => facts.code === SESSION_CLOSED && !closedBeforeConnecting(facts)

const neverConnected = (facts) => NEVER_CONNECTED_CODES.includes(facts.code) ||
  closedBeforeConnecting(facts)

// What a wallet error means for the person when nothing went out, first match wins.
const NOT_SENT_ROWS = [
  {
    message: 'You closed your wallet or said no, so nothing was sent.',
    isMatch: ({ code, text }) => REJECTED_CODES.includes(code) ||
      /reject|denied|cancel|declin|(popup|window|plugin) (was )?closed|closed the (popup|window)/i
        .test(text)
  },
  {
    message: 'No wallet app answered on this phone. Open your wallet app once, then try again.',
    isMatch: ({ code }) => code === WALLET_NOT_FOUND
  },
  {
    message: 'Your wallet never connected, so nothing was sent. Open your wallet app and try ' +
      'again.',
    isMatch: neverConnected
  },
  {
    message: 'Your wallet signed but did not send it, so nothing happened. You can try again.',
    isMatch: ({ code }) => code === NOT_SUBMITTED
  },
  {
    message: 'Your wallet could not take this transaction, so nothing was sent. Try again.',
    isMatch: ({ code }) => NOT_TAKEN_CODES.includes(code)
  },
  {
    message: 'Your wallet is no longer connected, so nothing was sent. Connect it and try again.',
    isMatch: ({ text }) => /not connected|authori[sz]ation/i.test(text)
  },
  {
    message: 'That took too long, so it can no longer go through. Nothing changed. Start ' +
      'again to get a fresh one.',
    isMatch: ({ text }) => /blockhash|expired/i.test(text)
  },
  {
    message: 'Your wallet does not have enough SOL to pay the network fee, so nothing was sent.',
    isMatch: ({ text }) => /insufficient|not enough/i.test(text)
  },
  {
    message: 'Your wallet test-ran it first and the network said no, so nothing was sent. Start ' +
      'again to get a fresh one.',
    isMatch: ({ text }) => /simulation failed|preflight/i.test(text)
  }
]

const UNSURE = {
  sell: 'Your wallet stopped before it told us what happened. Wait one minute, then refresh ' +
    'this page. If your tokens are still there, nothing went through and you can try again.',
  burn: 'Your wallet stopped before it told us what happened. Wait one minute, then refresh ' +
    'this page. Ghosts that are still there were not burned.',
  feed: 'Your wallet stopped before it told us what happened. Wait one minute, then refresh ' +
    'this page. If your USDC is still there, nothing went through and you can try again.'
}

// The wallet's code and words, from the error or the error it wraps.
const factsOf = (error) => {
  const { code, message, cause } = error ?? {}
  const text = [message, cause?.message].filter(Boolean).join(' ')

  return { code: code ?? cause?.code ?? null, text }
}

/**
 * Wallets throw their own errors. This turns them into plain words and says whether anything
 * could have been sent. It only says "not sure" when the request may really have gone out, or
 * when the error is one we do not know.
 * @param {any} error
 * @param {'sell'|'burn'|'feed'} kind
 * @returns {{ sent: false|'unknown', message: string }}
 */
export const walletOutcomeOf = (error, kind) => {
  const facts = factsOf(error)
  const unsure = { sent: 'unknown', message: UNSURE[kind] }

  if (facts.code === WALLET_NOT_ASKED) return { sent: false, message: error.message }
  if (mayHaveGoneOut(facts)) return unsure

  const known = NOT_SENT_ROWS.find((row) => row.isMatch(facts))

  return known
    ? { sent: false, message: known.message }
    : unsure
}

const POLL_MS = 2_000

// Long enough for the expiry margin on the server (see status.js) to pass after the quote's own
// blockhash runs out.
const GIVE_UP_MS = 180_000
const FINAL_OUTCOMES = ['confirmed', 'failed', 'expired']

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const outcomeOnce = async (url) => {
  try {
    const { results } = await getJson(url)

    return results?.[0]?.outcome ?? 'pending'
  } catch {
    return 'pending'
  }
}

/**
 * Asks our server until the network has said yes or no, or it is too late to tell.
 * @param {{ path: string, signature: string, lastValidBlockHeight?: string|null }} input
 * @returns {Promise<'confirmed'|'failed'|'expired'|'unknown'>}
 */
export const waitForOutcome = async ({ path, signature, lastValidBlockHeight }) => {
  const query = new URLSearchParams({ signatures: signature, until: lastValidBlockHeight ?? '' })
  const url = `${ path }?${ query }`
  const giveUpAt = Date.now() + GIVE_UP_MS

  while (Date.now() < giveUpAt) {
    const outcome = await outcomeOnce(url)
    if (FINAL_OUTCOMES.includes(outcome)) return outcome

    await sleep(POLL_MS)
  }

  return 'unknown'
}

export const solscanTx = (signature) => `https://solscan.io/tx/${ signature }`
