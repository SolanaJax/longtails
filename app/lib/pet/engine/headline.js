import {
  formatDuration,
  formatPercent,
  formatPrice,
  formatUsd,
  plural
} from '@/app/lib/format'
import { isHealthKnown } from '@/app/lib/pet/engine/health'
import { HEALTH_FACTS } from '@/app/lib/pet/engine/parts'
import { pegOffPercent } from '@/app/lib/pet/engine/mood'
import { CONDITION, MOOD, STAGE } from '@/app/lib/pet/engine/names'
import { HEADLINE_POOR_HEALTH_BELOW } from '@/app/lib/pet/engine/thresholds'
import {
  bagShareWords,
  moveWords,
  percentWords,
  sinceWords,
  windowWords
} from '@/app/lib/pet/engine/words'

// The headline is the single most important fact about the pet, in one or two short sentences
// with a real number. The rows below are in priority order and the first match wins.

const capitalized = (text) => `${ text[0].toUpperCase() }${ text.slice(1) }`

const ghostHeadline = ({ signals, death }) => {
  const noLiquidity = death === 'noPool' || !(signals.liquidity > 0)

  if (noLiquidity) return 'This one is gone. No liquidity left.'

  const left = formatUsd(signals.liquidity)

  return `This one is gone. Only ${ left } left in its pool and nobody traded today.`
}

// The check that cost the most points. On a tie the earlier check in the health table wins.
const worstJudgement = (judgements) => {
  return judgements.reduce((worst, judgement) => {
    return judgement.penalty > worst.penalty ? judgement : worst
  })
}

const poorHealthHeadline = ({ pet, signals, judgements }) => {
  const worst = worstJudgement(judgements)
  const fact = HEALTH_FACTS[worst.key](worst, signals)

  return `${ pet.symbol } looks unwell. Health ${ pet.health } out of 100. ${ fact }`
}

const packingHeadline = ({ pet, signals }) => {
  const pressure = signals.sellPressure
  const window = windowWords(pressure.windowMinutes)
  const sold = formatUsd(pressure.topSellersVolumeUsd)

  const sellers = pressure.topSellersCount === null
    ? 'A few wallets'
    : plural(pressure.topSellersCount, 'wallet')

  return `Big sellers on ${ pet.symbol }. ${ sellers } sold ${ sold } in ${ window }.`
}

const thinHeadline = ({ pet, signals }) => {
  const trend = signals.liquidityTrend
  const drop = formatPercent(trend.dropPercent)
  const since = sinceWords(trend.sinceMs)

  return `${ pet.symbol }'s pools are draining. Liquidity is down ${ drop } ${ since }.`
}

const stuckHeadline = ({ pet, signals }) => {
  const share = signals.bagShare > 100
    ? bagShareWords(signals.bagShare)
    : `worth ${ formatPercent(signals.bagShare) } of all the money in its pools`

  return `Your ${ pet.symbol } bag is ${ share }. Hard to sell without moving the price.`
}

const MOOD_PHRASES = {
  [MOOD.ECSTATIC]: 'is pumping',
  [MOOD.HAPPY]: 'is having a good day',
  [MOOD.CALM]: 'is calm today',
  [MOOD.WORRIED]: 'is slipping',
  [MOOD.SAD]: 'is having a rough day',
  [MOOD.DEVASTATED]: 'is crashing'
}

const changeWords = ({ signals }) => moveWords(signals.change24) ?? 'the price is flat'

const stablecoinHeadline = ({ pet, signals, mood }) => {
  const price = signals.priceUsd

  if (price === null) return `There is no price for ${ pet.symbol } right now.`

  const shown = formatPrice(price)
  const off = formatPercent(pegOffPercent(price))

  if (mood.mood === MOOD.CALM) return `${ pet.symbol } is holding steady at ${ shown }.`
  if (mood.mood === MOOD.WORRIED) return `${ pet.symbol } is a little off $1, at ${ shown }.`

  return `${ pet.symbol } should be worth $1 but is at ${ shown }, ${ off } away.`
}

// A token under a day old has no 'today' to compare with: its change is since launch.
const newTokenHeadline = ({ pet, signals }) => {
  const ago = formatDuration(signals.launchedMsAgo)
  const move = moveWords(signals.change24)
  const since = move ? `is ${ move } since then` : 'has barely moved since then'

  return `${ pet.symbol } launched ${ ago } ago and ${ since }.`
}

const moodHeadline = (context) => {
  const { pet, signals } = context

  if (signals.isStablecoin) return stablecoinHeadline(context)
  if (signals.change24 === null) return `Not enough price data on ${ pet.symbol } yet.`
  if (signals.launchedMsAgo !== null) return newTokenHeadline(context)

  return `${ pet.symbol } ${ MOOD_PHRASES[pet.mood] }, ${ changeWords(context) }.`
}

const newsHeadline = ({ pet, signals }) => {
  const stories = plural(signals.freshNews.length, 'new story', 'new stories')

  return `${ pet.symbol } is in the news. ${ capitalized(stories) } in the last 24 hours.`
}

const nervousHeadline = ({ pet, signals }) => {
  const move = moveWords(signals.change1)

  return `${ pet.symbol } is swinging hard, ${ move } in the last hour.`
}

const asleepHeadline = ({ pet, signals }) => {
  const trades = signals.trades24
  const volume = signals.volume24

  if (volume === 0) return `${ pet.symbol } is asleep. Nothing traded in the last 24 hours.`
  if (volume !== null) {
    return `${ pet.symbol } is asleep. Only ${ formatUsd(volume) } traded in the last 24 hours.`
  }

  const inPool = 'in its main pool in the last 24 hours'

  if (trades === 0) return `${ pet.symbol } is asleep. No trades ${ inPool }.`

  return `${ pet.symbol } is asleep. Only ${ plural(trades, 'trade') } ${ inPool }.`
}

const isGhost = ({ pet }) => pet.stage === STAGE.GHOST
const isInPoorHealth = ({ pet }) => isHealthKnown(pet) && pet.health < HEADLINE_POOR_HEALTH_BELOW
const has = (condition) => ({ pet }) => pet.conditions.includes(condition)
const isDown = ({ pet }) => pet.mood === MOOD.SAD || pet.mood === MOOD.DEVASTATED
const isEcstatic = ({ pet }) => pet.mood === MOOD.ECSTATIC
const always = () => true

const HEADLINE_ROWS = [
  { kind: 'ghost', isMatch: isGhost, write: ghostHeadline },
  { kind: 'poorHealth', isMatch: isInPoorHealth, write: poorHealthHeadline },
  { kind: 'packing', isMatch: has(CONDITION.PACKING), write: packingHeadline },
  { kind: 'thin', isMatch: has(CONDITION.THIN), write: thinHeadline },
  { kind: 'stuck', isMatch: has(CONDITION.STUCK), write: stuckHeadline },
  { kind: 'down', isMatch: isDown, write: moodHeadline },
  { kind: 'ecstatic', isMatch: isEcstatic, write: moodHeadline },
  { kind: 'news', isMatch: has(CONDITION.NEWS), write: newsHeadline },
  { kind: 'nervous', isMatch: has(CONDITION.NERVOUS), write: nervousHeadline },
  { kind: 'asleep', isMatch: has(CONDITION.ASLEEP), write: asleepHeadline },
  { kind: 'calm', isMatch: always, write: moodHeadline }
]

// context: { pet, signals, mood, judgements, death }
export const headlineKindOf = (context) => {
  return HEADLINE_ROWS.find((row) => row.isMatch(context)).kind
}

export const headlineOf = (context) => {
  return HEADLINE_ROWS.find((row) => row.isMatch(context)).write(context)
}
