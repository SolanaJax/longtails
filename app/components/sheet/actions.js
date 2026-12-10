import { appetiteLevelOf, isGhost } from '@/app/lib/attention'
import { MIN_BOWL_USD } from '@/app/lib/care/book'
import { formatCents, formatUsd } from '@/app/lib/format'

// What each button in the sheet's action dock does right now. Pure, so every case is tested.
// An action that makes no sense now is not greyed out: tapping it says why in one line.

// Needs a "gm" answers. The rest each have their own button.
export const TOUCH_NEEDS = ['greet', 'comfort', 'celebrate', 'rest']

const NEED_ACTION = {
  greet: 'gm',
  comfort: 'gm',
  celebrate: 'gm',
  rest: 'gm',
  meal: 'feed',
  skip: 'feed',
  checkup: 'checkup',
  read: 'checkup',
  farewell: 'more'
}

// A pet that can eat: not a ghost, not an egg, not a coin never bought here (SOL, a
// stablecoin, a coin with no price). Only these get meals, a meal plan or the ask for one.
export const eatsOf = (state) => !isGhost(state) && appetiteLevelOf(state) !== 'none'

// The dock button the pet's current need points at, or null.
export const wantedActionOf = (need) => (need ? NEED_ACTION[need.kind] ?? null : null)

const OPEN = { available: true, why: null, anyway: false }

const closed = (why, anyway = false) => ({ available: false, why, anyway })

const reasonOf = (state) => state.appetite?.reason ?? ''


const canSpend = ({ trade, demo }) => demo || trade?.isOwner === true

const bowlWhy = (bowlUsd) => {
  if (bowlUsd <= 0) return 'The bowl is empty. Trim a pet that is up, or add USDC.'

  return `Only ${ formatUsd(bowlUsd) } in the bowl. Feeds start at $${ MIN_BOWL_USD }.`
}

const isBowlShort = (bowlUsd) => Number.isFinite(bowlUsd) && bowlUsd < MIN_BOWL_USD

// The popular coins' bags are pretend (trade.pretend): no wallet to connect, nothing real to
// spend or sell.
export const PRETEND_FEED = 'The bags are pretend, so real meals are off.'

const PRETEND_TRIM = 'The bags are pretend, so there is nothing to sell.'

const connectWhy = ({ trade }) => {
  if (trade?.pretend) return PRETEND_FEED

  return trade?.isOwner === false
    ? 'Connect this wallet to feed it.'
    : 'Connect a wallet to feed it.'
}

// First match wins. A price move never closes Feed: a sick or jumpy coin gets its caution in
// the feed panel (feedCautionOf), and the choice stays the player's.
const FEED_ROWS = [
  { isMatch: ({ state }) => isGhost(state), look: () => closed('Ghosts don\'t eat.') },
  {
    isMatch: ({ state }) => appetiteLevelOf(state) === 'none',
    look: ({ state }) => closed(reasonOf(state) || 'It isn\'t eating.')
  },
  { isMatch: (facts) => !canSpend(facts), look: (facts) => closed(connectWhy(facts)) },
  {
    isMatch: ({ bowlUsd }) => isBowlShort(bowlUsd),
    look: ({ bowlUsd }) => closed(bowlWhy(bowlUsd))
  },
  { isMatch: () => true, look: () => OPEN }
]

const SAMPLE_TRIM = 'You can\'t sell sample pets. With your own wallet you can sell a part here.'

const TRIM_ROWS = [
  {
    isMatch: ({ state }) => isGhost(state),
    look: () => closed('Ghosts can\'t be sold. Lay it to rest instead.')
  },
  { isMatch: ({ demo }) => demo, look: () => closed(SAMPLE_TRIM) },
  { isMatch: ({ state }) => !state.holding, look: () => closed('You don\'t hold this one.') },
  { isMatch: ({ trade }) => trade?.pretend === true, look: () => closed(PRETEND_TRIM) },
  {
    isMatch: ({ trade }) => !trade?.isOwner,
    look: () => closed('Connect this wallet to trim it.')
  },
  {
    isMatch: ({ card }) => Boolean(card.notSoldReason),
    look: ({ card }) => closed(card.notSoldReason)
  },
  { isMatch: () => true, look: () => OPEN }
]

const GM_ROWS = [
  { isMatch: ({ state }) => isGhost(state), look: () => closed('Ghosts don\'t say gm back.') },
  { isMatch: () => true, look: () => OPEN }
]

const ALWAYS = [{ isMatch: () => true, look: () => OPEN }]

const firstLook = (rows, facts) => rows.find((row) => row.isMatch(facts)).look(facts)

const DOCK = [
  { key: 'gm', label: 'gm', rows: GM_ROWS },
  { key: 'feed', label: 'Feed', rows: FEED_ROWS },
  { key: 'trim', label: 'Trim', rows: TRIM_ROWS },
  { key: 'checkup', label: 'Check-up', rows: ALWAYS },
  { key: 'more', label: 'More', rows: ALWAYS }
]

// What the main button under the pet's ask does, by need. Touch needs are just answered.
const ASK_ACTS = {
  checkup: 'checkup',
  read: 'read',
  farewell: 'farewell',
  meal: 'feed',
  skip: 'skip'
}

// "$5", or "$3.20" with cents.
export const usdText = (usd) => (Number.isInteger(usd) ? `$${ usd }` : formatCents(usd))

// A pretend plan's meal says so, so it never reads like the real money Feed key.
const mealLabelOf = ({ planUsd, pretendPlan = false }) => {
  if (!planUsd) return 'Feed'

  return pretendPlan ? `Pretend to feed ${ usdText(planUsd) }` : `Feed ${ usdText(planUsd) }`
}

const ASK_LABELS = {
  meal: mealLabelOf,
  farewell: ({ canLayToRest }) => (canLayToRest ? 'Lay to rest' : 'Say goodbye')
}

/**
 * The main button for the pet's current need: its label and what it does.
 * @param {{ kind: string }} need
 * @param {{ foodName: string, planUsd: number|null, pretendPlan?: boolean,
 *   canLayToRest: boolean, actions: Object }} facts actions is NEED_ACTIONS from lib/words
 * @returns {{ act: string, label: string }}
 */
export const askOf = (need, facts) => {
  const label = ASK_LABELS[need.kind]?.(facts) ?? facts.actions[need.kind]

  return { act: ASK_ACTS[need.kind] ?? 'answer', label }
}

/**
 * The dock's buttons in order, each with whether it works now, why not, and whether the pet
 * wants it.
 * @param {{ state: Object, card: Object, need: Object|null, trade: Object|null,
 *   bowlUsd: number|null, demo: boolean }} facts
 */
export const dockOf = (facts) => {
  const wanted = wantedActionOf(facts.need)

  return DOCK.map(({ key, label, rows }) => ({
    key,
    label,
    wanted: key === wanted,
    ...firstLook(rows, facts)
  }))
}
