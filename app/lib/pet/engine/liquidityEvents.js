import { DAY, formatPercent, formatUsd, plural } from '@/app/lib/format'
import { VERDICT } from '@/app/lib/pet/engine/names'
import { HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'

// Money put into and taken out of a pet's main pool in the last 24 hours, from the liquidity
// events call (PumpSwap and Meteora DAMM v2 pools only). A row only: it costs no health, so the
// health rules stay as they are. Pure.

// The same lines as the Liquidity change row: a tenth of the pool gone in a day is one to
// watch, half of it is bad, when more went out than came in.
const { watchFrom, badFrom } = HEALTH_LIMITS.liquidityDrop

const KINDS = ['add', 'remove']

const isUsable = (event) => {
  return KINDS.includes(event?.kind) &&
    Number.isFinite(event.usd) &&
    event.usd >= 0 &&
    Number.isFinite(event.at)
}

const sumOf = (events) => events.reduce((total, event) => total + event.usd, 0)

const isTake = (event) => event.kind === 'remove'

const isPut = (event) => event.kind === 'add'

// The share of the pool that left: what was taken out next to the pool before it left, the
// main pool's money now plus what went. Null when the pool's money is not known.
const takenShareOf = (takenUsd, poolUsd) => {
  if (takenUsd === 0) return 0
  if (!Number.isFinite(poolUsd) || poolUsd < 0) return null

  return takenUsd / (poolUsd + takenUsd) * 100
}

/**
 * The last 24 hours before `now` of a snapshot's `liquidityEvents` ({ pool, poolUsd, events }):
 * { takenUsd, takes, putUsd, puts, takenShare }, `takenShare` in percent of the pool, null when
 * the pool's money is not known. Null without events data. An event with a kind, value or time
 * that does not read is left out, and so is one in the future.
 * @param {{ poolUsd: number|null, events: { kind: string, usd: number, at: number }[] }|null} data
 * @param {number} now Unix ms, the time the call answered
 */
export const liquidityMovesOf = (data, now) => {
  if (!data || !Array.isArray(data.events) || !Number.isFinite(now)) return null

  const isLastDay = (event) => event.at <= now && now - event.at <= DAY
  const recent = data.events.filter(isUsable).filter(isLastDay)
  const taken = recent.filter(isTake)
  const put = recent.filter(isPut)
  const takenUsd = sumOf(taken)

  return {
    takenUsd,
    takes: taken.length,
    putUsd: sumOf(put),
    puts: put.length,
    takenShare: takenShareOf(takenUsd, data.poolUsd)
  }
}

const isNetOut = (moves) => moves.takenUsd > moves.putUsd

// First match wins; no match is good.
const VERDICT_ROWS = [
  {
    verdict: VERDICT.BAD,
    isMatch: (moves) => isNetOut(moves) && moves.takenShare >= badFrom
  },
  {
    verdict: VERDICT.WATCH,
    isMatch: (moves) => moves.takenShare >= watchFrom
  },
  {
    verdict: VERDICT.WATCH,
    isMatch: (moves) => moves.takenShare === null && isNetOut(moves)
  }
]

export const liquidityMovesVerdictOf = (moves) => {
  return VERDICT_ROWS.find((row) => row.isMatch(moves))?.verdict ?? VERDICT.GOOD
}

const goesOf = (count) => plural(count, 'go', 'goes')

const shareWordsOf = (share) => {
  return share === null
    ? ''
    : `, about ${ formatPercent(share) } of the pool`
}

const putWordsOf = (putUsd) => {
  return putUsd > 0
    ? `${ formatUsd(putUsd) } was put in.`
    : 'Nothing was put in.'
}

const WHY_BAD = ' Money leaving that fast makes it much harder to sell.'

// One plain sentence for the row, from the sums and the verdict.
export const liquidityMovesWordsOf = (moves, verdict) => {
  const { takenUsd, takes, putUsd, puts, takenShare } = moves
  const day = 'in the last 24 hours'

  if (takes === 0 && puts === 0) {
    return `Nobody put money into or took money out of its main pool ${ day }.`
  }

  if (takes === 0) {
    return `${ formatUsd(putUsd) } was put into its main pool ${ day }, and nothing was taken out.`
  }

  const taken = `${ formatUsd(takenUsd) } was taken out of its main pool ${ day } in ` +
    `${ goesOf(takes) }${ shareWordsOf(takenShare) }.`

  const why = verdict === VERDICT.BAD ? WHY_BAD : ''

  return `${ taken } ${ putWordsOf(putUsd) }${ why }`
}

// "$51K out, $188K in", or only the side that moved.
export const liquidityMovesDisplayOf = ({ takenUsd, takes, putUsd, puts }) => {
  const out = takes > 0 && `${ formatUsd(takenUsd) } out`
  const into = puts > 0 && `${ formatUsd(putUsd) } in`
  const parts = [out, into].filter(Boolean)

  return parts.length > 0 ? parts.join(', ') : 'Nothing moved'
}
