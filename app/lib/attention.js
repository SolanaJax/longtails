import { needsCheckup } from '@/app/lib/pet/care'
import { isHealthKnown } from '@/app/lib/pet/engine/health'
import { APPETITE, CONDITION, MOOD, STAGE, VERDICT } from '@/app/lib/pet/engine/names'

// Which pets need a look, in what order, and how the wallet feels overall. Pure.

const isKnown = (vital) => vital.verdict !== VERDICT.UNKNOWN

const knownKeys = (state) => new Set((state.vitals ?? []).filter(isKnown).map((vital) => vital.key))

// The engine starts health at 100 and only takes points off for known problems, so the number
// means nothing before the token info is in. The engine owns that rule.
export { isHealthKnown }

// Energy is 24h volume divided by the money in the pool. With no pool money the engine cannot
// divide and falls back to a made-up middle value, so that counts as not known.
const ENERGY_KEYS = ['volume', 'liquidity']

const isLiquidityVital = (vital) => vital.key === 'liquidity'

const hasPoolMoney = (state) => {
  const liquidity = (state.vitals ?? []).find(isLiquidityVital)

  return Number.isFinite(liquidity?.value) && liquidity.value > 0
}

export const isEnergyKnown = (state) => {
  const known = knownKeys(state)

  return ENERGY_KEYS.every((key) => known.has(key)) && hasPoolMoney(state)
}

export const healthOf = (state) => (isHealthKnown(state) ? state.health : null)

const healthBelow = (limit) => (state) => {
  const health = healthOf(state)

  return health !== null && health < limit
}

const hasCondition = (condition) => (state) => state.conditions.includes(condition)

const hasMood = (mood) => (state) => state.mood === mood

// A pet state from before appetites existed has none.
export const appetiteLevelOf = (state) => state.appetite?.level ?? APPETITE.NONE

const hasAppetite = (level) => (state) => appetiteLevelOf(state) === level

/**
 * A plain caution for the feed panel, or null: a pet too sick to eat ("Too sick to eat. Down 14%
 * today, but its liquidity is down 30% since yesterday."), or a crash ("Careful: down 55% today.
 * Nobody knows where it lands."). It never says what to do.
 * @param {Object} state A PetState
 */
export const feedCautionOf = (state) => {
  const appetite = state.appetite
  if (!appetite?.caution) return null

  return appetite.level === APPETITE.SICK
    ? `Too sick to eat. ${ appetite.reason }`
    : `Careful: ${ appetite.reason[0].toLowerCase() }${ appetite.reason.slice(1) }`
}

// Most urgent first. `trouble` rows get a loud bubble. `checkup` rows are the reasons a pet asks
// for a check-up (needsCheckup in pet/care.js), each of which costs health. A bad price day is
// loud but no check-up: the face already shows it, and it costs no health.
export const ATTENTION_ROWS = [
  { reason: 'weak', trouble: true, checkup: true, isMatch: healthBelow(40) },
  { reason: 'packing', trouble: true, checkup: true, isMatch: hasCondition(CONDITION.PACKING) },
  { reason: 'thin', trouble: true, checkup: true, isMatch: hasCondition(CONDITION.THIN) },
  { reason: 'stuck', trouble: true, checkup: true, isMatch: hasCondition(CONDITION.STUCK) },
  { reason: 'hungry', trouble: false, checkup: false, isMatch: hasAppetite(APPETITE.HUNGRY) },
  { reason: 'devastated', trouble: true, checkup: false, isMatch: hasMood(MOOD.DEVASTATED) },
  { reason: 'sad', trouble: true, checkup: false, isMatch: hasMood(MOOD.SAD) },
  { reason: 'unwell', trouble: true, checkup: true, isMatch: healthBelow(60) },
  { reason: 'nervous', trouble: false, checkup: false, isMatch: hasCondition(CONDITION.NERVOUS) },
  { reason: 'worried', trouble: false, checkup: false, isMatch: hasMood(MOOD.WORRIED) },
  { reason: 'full', trouble: false, checkup: false, isMatch: hasAppetite(APPETITE.FULL) },
  { reason: 'ecstatic', trouble: false, checkup: false, isMatch: hasMood(MOOD.ECSTATIC) },
  { reason: 'news', trouble: false, checkup: false, isMatch: hasCondition(CONDITION.NEWS) }
]

export const isGhost = (state) => state.stage === STAGE.GHOST

const isLiving = (state) => !isGhost(state)

export const attentionRowOf = (state) => {
  if (isGhost(state)) return null

  return ATTENTION_ROWS.find((row) => row.isMatch(state)) ?? null
}

// One rule for "needs a look" and "asks for a check-up": needsCheckup.
export const needsALook = (state) => !isGhost(state) && needsCheckup(state)

const countText = (count, one, many) => `${ count } ${ count === 1 ? one : many }`

// Short enough for one line at 390 wide: "4 check-ups, 1 unwell".
const lookTextOf = ({ waiting, rest }) => {
  const asking = waiting > 0 && countText(waiting, 'check-up', 'check-ups')
  const unwell = rest > 0 && `${ rest } ${ UNWELL_WORD }`
  const parts = [asking, unwell].filter(Boolean)

  return parts.length > 0 ? parts.join(', ') : null
}

/**
 * How many pets need a look (needsALook), every one of them, and how many of those still have
 * a check-up question waiting today: the pets that say "Check me?". The rest are in trouble too,
 * with no question today. A pet whose check-up was answered today is cared for: it counts in
 * neither, so answering one never turns "3 check-ups, 3 unwell" into "2 check-ups, 4 unwell"
 * (a tester). `text` names both, so every number on screen counts what the pets show:
 * "16 check-ups", "2 check-ups, 3 unwell", "1 unwell", or null when none does.
 * @param {Object[]} states PetStates of one wallet, ghosts included
 * @param {Set<string>} [open] The mints whose check-up waits (game.pets[mint].checkup.open)
 * @param {Set<string>} [answered] The mints whose check-up was answered today
 *   (game.pets[mint].checkup.answeredToday)
 * @returns {{ total: number, waiting: number, rest: number, text: string|null }}
 */
export const lookCountOf = (states, open = new Set(), answered = new Set()) => {
  const isAnswered = (state) => answered.has(state.address)
  const troubled = states.filter(needsALook).filter((state) => !isAnswered(state))
  const isWaiting = (state) => open.has(state.address)
  const waiting = troubled.filter(isWaiting).length
  const rest = troubled.length - waiting

  return { total: troubled.length, waiting, rest, text: lookTextOf({ waiting, rest }) }
}

const healthReason = (state) => `its health is ${ healthOf(state) } / 100`

// Why a pet comes where it does in popOrder, one short phrase per attention row.
const REASON_WORDS = {
  weak: healthReason,
  packing: () => 'a few wallets are selling a lot of it',
  thin: () => 'there is much less money in its pools',
  stuck: () => 'your bag is too big for its pools',
  hungry: () => 'it is down today',
  devastated: () => 'it is having a very bad day',
  sad: () => 'it is having a rough day',
  unwell: healthReason,
  nervous: () => 'its price is swinging hard',
  worried: () => 'it looks a bit worried',
  full: () => 'it is up a lot today',
  ecstatic: () => 'it is having a great day',
  news: () => 'it has fresh news'
}

const NO_REASON = 'nothing needs a look, so the biggest bag goes first'

export const firstReasonOf = (state) => {
  const row = attentionRowOf(state)
  const reason = row ? REASON_WORDS[row.reason](state) : NO_REASON

  return `First because ${ reason }.`
}

const rankOf = (state) => {
  const row = attentionRowOf(state)

  return row ? ATTENTION_ROWS.indexOf(row) : ATTENTION_ROWS.length
}

const valueOf = (state) => state.holding?.valueUsd ?? 0

const byAttention = (a, b) => rankOf(a) - rankOf(b) || valueOf(b) - valueOf(a)

// The order the pop-out window shows pets in: the one that most needs attention first.
export const popOrder = (states) => states.filter(isLiving).sort(byAttention)

const MOOD_SCORES = {
  [MOOD.ECSTATIC]: 2,
  [MOOD.HAPPY]: 1,
  [MOOD.CALM]: 0,
  [MOOD.WORRIED]: -1,
  [MOOD.SAD]: -2,
  [MOOD.DEVASTATED]: -3
}

// A pet that needs a look counts as sad at best, even when its price is fine.
const TROUBLE_SCORE = MOOD_SCORES[MOOD.SAD]

const feelOf = (state) => {
  const score = MOOD_SCORES[state.mood] ?? 0

  return needsALook(state) ? Math.min(score, TROUBLE_SCORE) : score
}

// First row whose `from` the wallet's overall feel reaches.
export const SKY_ROWS = [
  { kind: 'sunny', from: 0.8 },
  { kind: 'clear', from: -0.4 },
  { kind: 'cloudy', from: -1.2 },
  { kind: 'rainy', from: -2.2 },
  { kind: 'stormy', from: -Infinity }
]

const averageOf = (states, weightOf) => {
  const totalWeight = states.reduce((sum, state) => sum + weightOf(state), 0)
  const totalScore = states.reduce((sum, state) => sum + feelOf(state) * weightOf(state), 0)

  return totalScore / totalWeight
}

const byCount = () => 1

const byValue = (state) => Math.max(1, valueOf(state))

// When half the pets or more need a look, the day is never better than cloudy.
const HALF_IN_TROUBLE_CAP = -0.5

// Half by money, half by head count: one big bag in trouble darkens the sky, and so do many
// small pets in trouble.
export const walletMoodOf = (states) => {
  const living = states.filter(isLiving)
  if (living.length === 0) return null

  const score = (averageOf(living, byValue) + averageOf(living, byCount)) / 2
  const halfInTrouble = living.filter(needsALook).length * 2 >= living.length

  return halfInTrouble ? Math.min(score, HALF_IN_TROUBLE_CAP) : score
}

export const skyOf = (states) => {
  const score = walletMoodOf(states)
  if (score === null) return 'clear'

  return SKY_ROWS.find((row) => score >= row.from).kind
}

const PLACES = {
  owner: 'your wallet',
  sample: 'the sample wallet',
  popular: 'the popular coins',
  other: 'this wallet'
}

const isCheerful = (state) => feelOf(state) > 0

// The line over the wallet title, first match wins. It names the mix when the sky alone
// would hide it, and only says "your" when the connected wallet is the one on screen.
const MOOD_LINE_ROWS = [
  { line: 'Still checking {place}', isMatch: ({ living, checking }) => !living && checking },
  { line: 'Only ghosts in {place}', isMatch: ({ living, ghosts }) => !living && ghosts > 0 },
  { line: 'Nobody lives in {place} yet', isMatch: ({ living }) => !living },
  {
    line: 'Mostly sunny in {place}, {troubled}',
    isMatch: ({ sky, troubled }) => sky === 'sunny' && troubled > 0
  },
  {
    line: 'Mostly calm in {place}, {troubled}',
    isMatch: ({ sky, troubled }) => sky === 'clear' && troubled > 0
  },
  {
    line: 'Mixed day in {place}',
    isMatch: ({ sky, cheerful }) => sky === 'cloudy' && cheerful > 0
  },
  { line: 'Sunny day in {place}', isMatch: ({ sky }) => sky === 'sunny' },
  { line: 'Calm day in {place}', isMatch: ({ sky }) => sky === 'clear' },
  { line: 'Cloudy day in {place}', isMatch: ({ sky }) => sky === 'cloudy' },
  { line: 'Rough day in {place}', isMatch: ({ sky }) => sky === 'rainy' },
  { line: 'Stormy day in {place}', isMatch: () => true }
]

// One word for a pet that needs a look, everywhere: "unwell", the same count as the header's
// (lookCountOf `total`).
export const UNWELL_WORD = 'unwell'

const needLookText = (count) => `${ count } ${ UNWELL_WORD }`

/**
 * @param {Object[]} states Living pets and ghosts of one wallet
 * @param {'owner'|'sample'|'popular'|'other'} whose Who is looking at the wallet ('popular': the
 *   popular coins, nobody's wallet)
 * @param {{ checking?: boolean }} [scan] `checking` while tokens may still hatch into pets
 */
export const moodLineOf = (states, whose, { checking = false } = {}) => {
  const living = states.filter(isLiving)
  const facts = {
    checking,
    sky: skyOf(living),
    living: living.length,
    ghosts: states.length - living.length,
    troubled: living.filter(needsALook).length,
    cheerful: living.filter(isCheerful).length
  }

  const { line } = MOOD_LINE_ROWS.find((row) => row.isMatch(facts))

  return line
    .replace('{place}', PLACES[whose] ?? PLACES.other)
    .replace('{troubled}', needLookText(facts.troubled))
}
