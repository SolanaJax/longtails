import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { failureResponse, jsonError, jsonOk, readJsonBody } from '@/app/lib/api/respond'
import { cleanAddress, cleanMintList } from '@/app/lib/api/validate'
import { deadHoldingsOf } from '@/app/lib/habitat'
import {
  buildLayToRestTransaction,
  burnProofProblemOf,
  checkedValueOf,
  emptyPlanOf
} from '@/app/lib/solana'
import { LAY_TO_REST_LIMITS } from '@/app/lib/solana/constants'

const BAD_OWNER = 'Laying ghosts to rest needs your wallet address.'
const BAD_MINTS = 'That list of tokens does not look right. Close this and try again.'
const NO_GHOSTS = 'We found no ghosts in this wallet to lay to rest.'
const TOO_SLOW = 'We could not check this wallet in time. Try again in a minute.'

// Each build reads the whole wallet, asks Coingecko and Jupiter, and runs several test runs.
const allow = createLimiter(LIMITS.layToRest)

const tokenOf = ({ holding, snapshot }) => [holding.address, {
  name: snapshot?.name ?? null,
  symbol: snapshot?.symbol ?? null
}]

const isWanted = (wanted) => (ghost) => {
  return wanted.all || wanted.mints.includes(ghost.holding.address)
}

const unprovenOf = (ghost) => ({
  mint: ghost.holding.address,
  tokenAccount: ghost.holding.tokenAccount ?? null,
  reason: burnProofProblemOf(ghost)
})

const isProven = (ghost) => burnProofProblemOf(ghost) === null

const isUnproven = (ghost) => !isProven(ghost)

// Ghosts that fail the proof fail it every run. Put first, they would take the same slots each
// time and the rest of a spam-heavy wallet would never be offered. They still show under "Left
// alone" as far as there is room.
const provenFirst = (ghosts) => [...ghosts.filter(isProven), ...ghosts.filter(isUnproven)]

const provenCount = (ghosts) => ghosts.filter(isProven).length

// The value the burn rule checked travels with the holding, so the builder applies it again.
const checkedHoldingOf = (ghost) => ({ ...ghost.holding, valueUsd: checkedValueOf(ghost) })

const planFor = async (owner, ghosts) => {
  const proven = ghosts.filter(isProven)
  const skipped = ghosts.filter(isUnproven).map(unprovenOf)
  if (proven.length === 0) return emptyPlanOf(skipped)

  const plan = await buildLayToRestTransaction({ owner, holdings: proven.map(checkedHoldingOf) })

  return { ...plan, skipped: [...skipped, ...plan.skipped] }
}

// POST /api/lay-to-rest { owner, mints? }: unsigned burn and close transactions. The server
// reads the wallet itself and only burns tokens with positive proof of death (see
// burnProofProblemOf). `mints` can narrow the list down, never add to it.
export const POST = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const body = await readJsonBody(request)
  const { owner: rawOwner, mints: rawMints } = body ?? {}
  const owner = cleanAddress(rawOwner)
  const wanted = cleanMintList(rawMints)
  if (!owner) return jsonError(BAD_OWNER, 400)
  if (!wanted) return jsonError(BAD_MINTS, 400)

  // The check only looks at a limited number of tokens, so the wanted ones are named to it. The
  // list is still filtered here: `mints` can narrow the list down, never add to it.
  const mints = wanted.all ? null : wanted.mints

  try {
    const startedAt = Date.now()
    const timeoutMs = LAY_TO_REST_LIMITS.deadCheckMs
    const proven = await deadHoldingsOf(owner, { mints, timeoutMs })
    const ranOutOfTime = Date.now() - startedAt >= timeoutMs

    const found = proven.filter(isWanted(wanted))
    const ghosts = provenFirst(found).slice(0, LAY_TO_REST_LIMITS.maxHoldings)

    // The check only returns what it proved in time, so an empty list after the time limit
    // means "we do not know", not "there are none".
    if (ghosts.length === 0 && ranOutOfTime) return jsonError(TOO_SLOW, 503)
    if (ghosts.length === 0) return jsonError(NO_GHOSTS, 404)

    const plan = await planFor(owner, ghosts)

    // `more` says this run left out ghosts that could be burned, so the page can offer another
    // run for them. Ones left out that fail the proof would only be left alone again.
    return jsonOk({
      ...plan,
      tokens: Object.fromEntries(ghosts.map(tokenOf)),
      perRun: LAY_TO_REST_LIMITS.maxHoldings,
      more: provenCount(found) > provenCount(ghosts)
    })
  } catch (error) {
    return failureResponse(error)
  }
}
