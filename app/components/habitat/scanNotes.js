import { formatUsd, plural } from '@/app/lib/format'
import { isSlowPlan } from '@/app/lib/words'

// What the habitat says about the tokens it does not show. Until the scan is done, nothing
// here may sound final: a token not checked yet can still turn into a pet.

const worthText = (valueUsd) => (valueUsd < 0.01 ? 'less than a cent' : formatUsd(valueUsd))

const listText = (items) => {
  const words = items.map((item) => item.toLowerCase())
  if (words.length < 2) return words.join('')

  return `${ words.slice(0, -1).join(', ') } and ${ words.at(-1) }`
}

export const isScanDone = (habitat) => habitat.phase === 'full'

// Tokens past the plan's limit are never checked. The rest of the unchecked ones get checked a
// few at a time on the next polls.
export const stillCheckingOf = ({ totals }) => {
  const unchecked = totals.unchecked ?? 0
  const neverChecked = totals.neverChecked ?? 0

  return Math.max(0, unchecked - neverChecked)
}

// The rules' own flag: the counts can still move while the build is not done or tokens within
// the plan's limit are still unchecked.
export const isStillChecking = (habitat) => Boolean(habitat.totals?.counting)

const checkingText = (habitat) => {
  const count = stillCheckingOf(habitat)

  return count > 0
    ? `Still checking ${ plural(count, 'token') }…`
    : 'Still checking the tokens here…'
}

const checkingNoteText = (habitat) => {
  if (!isScanDone(habitat)) return checkingText(habitat)

  return `${ plural(stillCheckingOf(habitat), 'token') } left to check. Keep this page open.`
}

const PLAN_REASONS = {
  public: 'This app runs on the free CoinGecko API with no key',
  demo: 'This app runs on a free CoinGecko Demo key'
}

const neverCheckedText = ({ plan, totals }) => {
  const reason = isSlowPlan(plan)
    ? 'to stay inside the free CoinGecko API\'s limits'
    : 'past the number this app checks per wallet'

  return `${ plural(totals.neverChecked, 'more token') } not checked, ${ reason }.`
}

const unavailableText = ({ plan, unavailable }) => {
  const reason = PLAN_REASONS[plan] ?? 'This app\'s CoinGecko plan has no access to them'

  return `${ reason }, so ${ listText(unavailable) } are left out. They need a paid plan ` +
    'like Analyst.'
}

// A load settles in seconds, so this says a short wait, not a number that will still move.
const COUNTING_LINE = 'Still counting the other tokens here, a few seconds more…'

const countingText = (habitat) => {
  return stillCheckingOf(habitat) > 0 ? checkingNoteText(habitat) : COUNTING_LINE
}

// The coins held back until nothing can still move them out (habitat.checking): no pet is drawn
// for them yet, so the worth line counts them apart. Null when there are none.
export const heldBackLineOf = ({ totals }) => {
  const count = totals?.checking ?? 0
  if (!(count > 0)) return null

  return `plus ${ count } still checking`
}

// The coins CoinGecko gave no answer for this load: they are left out of the worth.
export const noDataLineOf = ({ totals }) => {
  const count = totals?.noData ?? 0
  if (!(count > 0)) return null

  return `${ plural(count, 'coin') } had no data right now`
}

// The small tokens, unlisted and no-data counts can still move while `counting`, so then one
// counting line stands in for them. A made-up bag (the sample, the popular coins) has no other
// tokens to count, so it never says that line.
const NOTE_ROWS = [
  {
    isMatch: (habitat, counting, madeUp) => counting && !madeUp,
    text: countingText
  },
  {
    isMatch: ({ totals }, counting) => !counting && totals.smallTokens > 0,
    text: ({ totals }) => `Plus ${ plural(totals.smallTokens, 'small token') } worth ` +
      `${ worthText(totals.smallTokensValueUsd) } in total, not shown as pets.`
  },
  {
    isMatch: ({ totals }) => (totals.neverChecked ?? 0) > 0,
    text: neverCheckedText
  },
  {
    isMatch: ({ totals }, counting) => !counting && totals.unlisted > 0,
    text: ({ totals }) => `${ plural(totals.unlisted, 'token') } not on CoinGecko, left out.`
  },
  {
    isMatch: (habitat, counting) => !counting && Boolean(noDataLineOf(habitat)),
    text: (habitat) => `${ noDataLineOf(habitat) }, left out of the worth.`
  },
  {
    isMatch: ({ unavailable }) => (unavailable ?? []).length > 0,
    text: unavailableText
  }
]

/**
 * @param {Object} habitat
 * @param {boolean} [counting] the habitat's own counting flag, which stays off after the first
 *   finished count for a wallet so later refreshes don't blink
 * @param {boolean} [madeUp] The sample or the popular coins: a bag with no other tokens
 */
export const noteLinesOf = (habitat, counting = isStillChecking(habitat), madeUp = false) => {
  return NOTE_ROWS
    .filter((row) => row.isMatch(habitat, counting, madeUp))
    .map((row) => row.text(habitat))
}

// The empty field, first match wins. Only a finished scan may say the wallet has no pets.
const EMPTY_ROWS = [
  {
    kind: 'checking',
    isMatch: ({ habitat }) => isStillChecking(habitat) || Boolean(heldBackLineOf(habitat)),
    words: ({ habitat }) => ({
      title: 'Still looking for pets',
      text: `${ checkingText(habitat) } Each one with a market hatches into a pet.`
    })
  },
  {
    kind: 'noData',
    isMatch: ({ habitat, ghosts }) => ghosts === 0 && (habitat.totals?.noData ?? 0) > 0,
    words: ({ habitat }) => ({
      title: 'No data right now',
      text: `CoinGecko gave no answer for ${ plural(habitat.totals.noData, 'coin') } here just ` +
        'now. Try again in a minute.'
    })
  },
  {
    kind: 'ghosts',
    isMatch: ({ ghosts }) => ghosts > 0,
    words: () => ({
      title: 'Only ghosts live here now',
      text: 'All the tokens checked here have stopped trading. Their ghosts are in ' +
        'the graveyard below.'
    })
  },
  {
    kind: 'nobody',
    isMatch: () => true,
    words: () => ({
      title: 'Nobody lives here yet',
      text: 'None of the tokens checked here have a market yet. Each token bought here ' +
        'hatches into a pet.'
    })
  }
]

export const emptyWordsOf = ({ habitat, ghosts }) => {
  const row = EMPTY_ROWS.find((candidate) => candidate.isMatch({ habitat, ghosts }))

  return { kind: row.kind, ...row.words({ habitat, ghosts }) }
}
