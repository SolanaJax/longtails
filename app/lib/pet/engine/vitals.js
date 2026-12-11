import {
  UNKNOWN,
  formatChange,
  formatCount,
  formatPercent,
  formatPrice,
  formatUsd,
  plural
} from '@/app/lib/format'
import { ENDPOINTS } from '@/app/lib/coingecko/config'
import { MINT_ACCOUNT_SOURCE } from '@/app/lib/holdings/mint'
import { BACKING } from '@/app/lib/pet/engine/backing'
import {
  dumpShareOf,
  isBigSelling,
  isNervous,
  isPacking,
  isPriceFalling,
  isSellHeavy,
  isTooShortWindow,
  isUnusualForIt
} from '@/app/lib/pet/engine/conditions'
import { fewTrades, isAsleep, lowVolume } from '@/app/lib/pet/engine/energy'
import { judgementOf } from '@/app/lib/pet/engine/health'
import {
  liquidityMovesDisplayOf,
  liquidityMovesOf,
  liquidityMovesVerdictOf,
  liquidityMovesWordsOf
} from '@/app/lib/pet/engine/liquidityEvents'
import { moodForChange, pegOffPercent } from '@/app/lib/pet/engine/mood'
import { MOOD, VERDICT } from '@/app/lib/pet/engine/names'
import { sizeOf } from '@/app/lib/pet/engine/size'
import {
  CONDITION_LIMITS,
  HEALTH_LIMITS,
  HOLDERS_SHRINK_WATCH,
  NEW_TOKEN,
  STABLECOIN_LIMITS
} from '@/app/lib/pet/engine/thresholds'
import {
  andWords,
  bagShareWords,
  coveredWords,
  moveWords,
  percentWords,
  sinceLaunchWords,
  sinceWords,
  soldShareWords,
  timesWords,
  windowWords
} from '@/app/lib/pet/engine/words'

// One small builder per vital. Each returns a Vital, or null when it does not apply.

const LIQUIDITY_MEANS = 'Liquidity is the money in its pools on Solana to trade against'
const GT_SCORE_MEANS = 'GT Score is a safety rating from GeckoTerminal'
const STABLECOIN_MEANS = 'A stablecoin is meant to stay at $1'

// Where a market number comes from, for its sentence: Coingecko's coin numbers cover every
// market the coin trades on, the onchain ones only its pools on Solana.
const placeOf = (source) => {
  if (!source) return ''

  return source.endpoint === ENDPOINTS.coinMarkets
    ? ' across all markets'
    : ' on Solana'
}

// A wrapped token shows the coin it stands for.
const priceSubjectOf = (snapshot) => {
  const asset = snapshot?.asset?.symbol

  return asset
    ? `The price of ${ asset }, which it tracks,`
    : 'The price'
}

// Sources are keyed by field name. A nested field falls back to its parent's source.
const sourceOf = (snapshot, ...keys) => {
  const sources = snapshot?.sources ?? {}
  const key = keys.find((name) => sources[name])

  return key ? sources[key] : null
}

// A vital with no value never shows a source: a source found for a parent field, or another
// field, would claim a fetch that did not give this value.
const unknownVital = ({ key, label, explanation }) => ({
  key,
  label,
  value: null,
  display: UNKNOWN,
  verdict: VERDICT.UNKNOWN,
  explanation,
  source: null
})

const sizeNote = (signals) => {
  return signals.factor < 1
    ? ', a big move for a coin this large'
    : ''
}

const dayChangeVital = ({ snapshot, signals }) => {
  const key = 'change24h'
  const label = 'Price, last 24 hours'
  const source = sourceOf(snapshot, 'change.h24', 'change', 'priceUsd')
  const change = signals.change24

  if (change === null) {
    const explanation = 'Couldn\'t get the 24 hour price change.'

    return unknownVital({ key, label, explanation, source })
  }

  const baseMood = moodForChange(signals.scaled24)
  const move = moveWords(change)
  const note = baseMood === MOOD.CALM ? '' : sizeNote(signals)
  const isNew = signals.launchedMsAgo !== null
  const subject = priceSubjectOf(snapshot)
  const place = placeOf(source)

  const dayWords = move
    ? `${ subject } is ${ move } over the last 24 hours${ place }${ note }.`
    : `${ subject } has barely moved in the last 24 hours${ place }.`

  const explanation = isNew
    ? sinceLaunchWords(signals.launchedMsAgo, change)
    : dayWords

  return {
    key,
    label: isNew ? 'Price since launch' : label,
    value: change,
    display: formatChange(change),

    // A price move is not good or bad for the coin's health: the row shows the number only.
    verdict: VERDICT.INFO,
    explanation,
    source
  }
}

const PEG_VERDICTS = {
  [MOOD.CALM]: VERDICT.GOOD,
  [MOOD.WORRIED]: VERDICT.WATCH,
  [MOOD.DEVASTATED]: VERDICT.BAD
}

const pegVital = ({ snapshot, signals, mood }) => {
  const key = 'peg'
  const label = 'Price vs $1'
  const source = sourceOf(snapshot, 'priceUsd')
  const price = signals.priceUsd

  if (price === null) {
    const explanation = `${ STABLECOIN_MEANS }, and we could not get its price right now.`

    return unknownVital({ key, label, explanation, source })
  }

  const verdict = PEG_VERDICTS[mood.mood]
  const off = formatPercent(pegOffPercent(price))

  const explanation = verdict === VERDICT.GOOD
    ? `${ STABLECOIN_MEANS }, and this one is at ${ formatPrice(price) }.`
    : `${ STABLECOIN_MEANS }, but this one is at ${ formatPrice(price) }, ${ off } away.`

  return {
    key,
    label,
    value: price,
    display: formatPrice(price),
    verdict,
    explanation,
    source
  }
}

// A stablecoin should hardly move at all, so any hour move of it is measured against $1, not
// against how much coins usually swing.
const stableHourWords = ({ change, move, subject, place }) => {
  const moved = `${ subject } went ${ move } in the last hour${ place }`

  return Math.abs(change) >= STABLECOIN_LIMITS.worried
    ? `${ moved }, a big move for a stablecoin, which is meant to stay at $1.`
    : `${ moved }, a small move for a stablecoin.`
}

const hourWords = ({ change, nervous, stablecoin, subject, place }) => {
  const move = moveWords(change)

  if (!move) return `${ subject } has barely moved in the last hour${ place }.`
  if (stablecoin) return stableHourWords({ change, move, subject, place })
  if (nervous) return `${ subject } went ${ move } in the last hour${ place }, a big swing.`

  return `${ subject } went ${ move } in the last hour${ place }, nothing unusual.`
}

const hourChangeVital = ({ snapshot, signals }) => {
  const key = 'change1h'
  const label = 'Price, last hour'
  const source = sourceOf(snapshot, 'change.h1', 'change')
  const change = signals.change1

  if (change === null) {
    const explanation = 'Couldn\'t get the price change for the last hour.'

    return unknownVital({ key, label, explanation, source })
  }

  const nervous = isNervous(signals)
  const launched = signals.launchedMsAgo
  const underAnHour = launched !== null && launched < NEW_TOKEN.hourMs

  const subject = priceSubjectOf(snapshot)
  const place = placeOf(source)

  const explanation = underAnHour
    ? sinceLaunchWords(launched, change)
    : hourWords({ change, nervous, stablecoin: signals.isStablecoin, subject, place })

  return {
    key,
    label,
    value: change,
    display: formatChange(change),
    verdict: VERDICT.INFO,
    explanation,
    source
  }
}

// Builds a vital from a health judgement, with one sentence per verdict.
const judgedVital = ({ judgement, key, label, display, words, source }) => {
  if (judgement.verdict === VERDICT.UNKNOWN) {
    return unknownVital({ key, label, explanation: words.unknown, source })
  }

  return {
    key,
    label,
    value: judgement.value,
    display,
    verdict: judgement.verdict,
    explanation: words[judgement.verdict],
    source
  }
}

// How many pools 'Show the data' names, of the ones added up and the ones left out.
const COUNTED_POOLS_SHOWN = 3
const LEFT_OUT_POOLS_SHOWN = 2

const poolWords = ({ name, reserveUsd }) => `${ name ?? 'a pool' } (${ formatUsd(reserveUsd) })`

const someOfWords = (pools, shown) => {
  const named = pools.slice(0, shown).map(poolWords)
  const more = pools.length - named.length

  return more > 0
    ? `${ named.join(', ') } and ${ plural(more, 'more', 'more') }`
    : andWords(named)
}

const countedWords = (counted, listed) => {
  if (counted.length === 0) {
    return `None of the ${ plural(listed, 'pool') } this call lists looks real, so none ` +
      'was counted.'
  }

  const pools = plural(counted.length, 'pool')
  const look = counted.length === 1 ? 'looks' : 'look'

  return `Added up by Longtails from the ${ pools } this call lists that ${ look } real: ` +
    `${ someOfWords(counted, COUNTED_POOLS_SHOWN) }.`
}

const leftOutWords = (leftOut) => {
  if (leftOut.length === 0) return ''

  const pools = plural(leftOut.length, 'odd pool')

  return ` Left out ${ pools }, too big for how little they trade or paired with a coin ` +
    `CoinGecko does not list: ${ someOfWords(leftOut, LEFT_OUT_POOLS_SHOWN) }.`
}

const BOTH_SIDES_WORKED_OUT = 'Worked out by Longtails: this call counts only the coin\'s own ' +
  'side of its pools, so it is doubled to count both sides, the way a pool\'s money is counted.'

// Which pools the liquidity added up, and which odd ones it left out. Before the pool list has
// answered, the liquidity is the token-level total, doubled (`bothSides` on its source).
const liquidityWorkedOutOf = (liquidityPools, source) => {
  if (!liquidityPools) {
    return source?.bothSides
      ? BOTH_SIDES_WORKED_OUT
      : null
  }

  const { counted, leftOut } = liquidityPools
  const listed = counted.length + leftOut.length

  return `${ countedWords(counted, listed) }${ leftOutWords(leftOut) }`
}

const hasNoRealPool = (liquidityPools) => Boolean(liquidityPools) &&
  liquidityPools.counted.length === 0

const liquidityVital = ({ snapshot, judgements }) => {
  const judgement = judgementOf(judgements, 'liquidity')
  const display = formatUsd(judgement.value)
  const liquidityPools = snapshot?.liquidityPools ?? null

  const and = `${ LIQUIDITY_MEANS }, and`
  const unknown = hasNoRealPool(liquidityPools)
    ? `${ and } none of its pools looks real, so we do not count any.`
    : `${ and } we could not get it right now.`

  const words = {
    [VERDICT.GOOD]: `${ and } ${ display } is a healthy amount.`,
    [VERDICT.WATCH]: `${ and } ${ display } is on the low side.`,
    [VERDICT.BAD]: `${ and } only ${ display } means small sales move the price a lot.`,
    [VERDICT.UNKNOWN]: unknown
  }

  const vital = judgedVital({
    judgement,
    key: 'liquidity',
    label: 'Liquidity',
    display,
    words,
    source: sourceOf(snapshot, 'liquidityUsd')
  })

  const workedOut = liquidityWorkedOutOf(liquidityPools, sourceOf(snapshot, 'liquidityUsd'))

  return workedOut
    ? { ...vital, workedOut }
    : vital
}

const steadyLiquidityWords = (change, since) => {
  const move = moveWords(change)

  if (!move) return `Liquidity has not changed much ${ since }.`
  if (change > 0) return `Liquidity is ${ move } ${ since }.`

  return `Liquidity is ${ move } ${ since }, which is normal.`
}

const liquidityChangeVital = ({ snapshot, signals, judgements }) => {
  const judgement = judgementOf(judgements, 'liquidityChange')
  const trend = signals.liquidityTrend
  const change = trend ? trend.changePercent : null
  const since = trend ? sinceWords(trend.sinceMs) : ''
  const drop = trend ? formatPercent(trend.dropPercent) : ''

  const words = {
    [VERDICT.GOOD]: trend && steadyLiquidityWords(change, since),
    [VERDICT.WATCH]: `Liquidity is down ${ drop } ${ since }, so there is less money to sell into.`,
    [VERDICT.BAD]: `Liquidity is down ${ drop } ${ since }, so it is getting much harder to sell.`,
    [VERDICT.UNKNOWN]: 'Needs at least an hour of our own readings first.'
  }

  const vital = judgedVital({
    judgement,
    key: 'liquidityChange',
    label: 'Liquidity change',
    display: formatChange(change),
    words,
    source: sourceOf(snapshot, 'liquidityUsd')
  })

  return { ...vital, value: change }
}

// Money put into and taken out of the main pool in the 24 hours before the call answered. Left
// out when the call was not made (not a PumpSwap or Meteora DAMM v2 pool) or did not answer.
const liquidityEventsVital = ({ snapshot }) => {
  const source = sourceOf(snapshot, 'liquidityEvents')
  const moves = liquidityMovesOf(snapshot?.liquidityEvents ?? null, source?.fetchedAt)
  if (!moves) return null

  const verdict = liquidityMovesVerdictOf(moves)

  return {
    key: 'liquidityEvents',
    label: 'Liquidity in and out',
    value: moves.takenUsd,
    display: liquidityMovesDisplayOf(moves),
    verdict,
    explanation: liquidityMovesWordsOf(moves, verdict),
    source
  }
}

const sellerWords = (pressure, verdict, liquidity) => {
  const window = windowWords(pressure.windowMinutes)
  const times = timesWords(pressure.sellVolumeUsd, pressure.buyVolumeUsd)
  const sellers = plural(pressure.topSellersCount ?? 0, 'wallet')
  const ratioWords = times ? `selling is ${ times } buying` : 'almost nobody is buying'
  const nobodyTraded = pressure.sellVolumeUsd === 0 && pressure.buyVolumeUsd === 0

  if (verdict === VERDICT.BAD) {
    const sold = formatUsd(pressure.topSellersVolumeUsd)
    const share = dumpShareOf(pressure, liquidity)

    return `In ${ window }, ${ sellers } sold ${ sold }, ${ soldShareWords(share, liquidity) }, ` +
      `and ${ ratioWords }.`
  }

  if (verdict === VERDICT.WATCH) return `In ${ window }, ${ ratioWords }.`
  if (nobodyTraded) return `In ${ window }, nobody traded it.`
  if (pressure.sellVolumeUsd > pressure.buyVolumeUsd) {
    return `In ${ window }, there was a bit more selling than buying, nothing unusual.`
  }

  return `In ${ window }, there was more buying than selling.`
}

const dumpDisplay = (pressure) => {
  const share = formatPercent(pressure.topSellersShare * 100)

  if (pressure.topSellersCount === null) return `${ share } of sales by the top sellers`

  return `${ share } of sales by ${ plural(pressure.topSellersCount, 'wallet') }`
}

const quietDisplay = (pressure) => {
  const nobodyTraded = pressure.sellVolumeUsd === 0 && pressure.buyVolumeUsd === 0

  return nobodyTraded ? 'No trades' : 'Nothing unusual'
}

// A few wallets make most of the sales in ordinary trading too, so their share is only the
// thing to show when it is a real dump.
const SELLERS_DISPLAY = {
  [VERDICT.BAD]: dumpDisplay,
  [VERDICT.WATCH]: () => 'More selling than buying',
  [VERDICT.GOOD]: quietDisplay
}

const sellersVerdict = (signals) => {
  if (isPacking(signals)) return VERDICT.BAD
  if (isSellHeavy(signals.sellPressure)) return VERDICT.WATCH

  return VERDICT.GOOD
}

// A few wallets sold a real share of its pools, but it was an ordinary hour for the token or
// the price did not fall: often the bots that keep a small pool in line with a price set
// elsewhere. Watch, not bad: it is still more selling than buying, and nobody is leaving.
const isBigButNormal = (signals) => isBigSelling(signals) && !isPacking(signals)

const normalHourWords = (signals, name) => {
  const normalHour = !isUnusualForIt(signals)
  const priceHeld = !isPriceFalling(signals)

  if (normalHour && priceHeld) return `That's a normal hour for ${ name } and the price held.`
  if (normalHour) return `That's a normal hour for ${ name }.`

  return 'The price held, so its pools took it.'
}

const bigButNormalWords = (signals, name) => {
  const pressure = signals.sellPressure
  const sellers = plural(pressure.topSellersCount ?? 0, 'wallet')
  const share = formatPercent(pressure.topSellersShare * 100)
  const window = windowWords(pressure.windowMinutes)
  const sold = formatUsd(pressure.topSellersVolumeUsd)

  return `${ sellers } made ${ share } of the sales in ${ window }, ${ sold }. ` +
    normalHourWords(signals, name)
}

const sellersVital = ({ snapshot, signals }) => {
  const key = 'sellers'
  const label = 'Who is selling'
  const source = sourceOf(snapshot, 'sellPressure')
  const pressure = signals.sellPressure

  if (!pressure) {
    const explanation = 'Couldn\'t see recent trades, so can\'t tell who is selling.'

    return unknownVital({ key, label, explanation, source })
  }

  if (isTooShortWindow(pressure)) {
    const covered = coveredWords(pressure.windowMinutes)
    const explanation = `It trades so fast that the newest trades we can get cover only ` +
      `${ covered }, too short to tell who is selling.`

    return { ...unknownVital({ key, label, explanation }), source }
  }

  if (isBigButNormal(signals)) {
    return {
      key,
      label,
      value: pressure.topSellersShare,
      display: dumpDisplay(pressure),
      verdict: VERDICT.WATCH,
      explanation: bigButNormalWords(signals, snapshot?.symbol || 'it'),
      source
    }
  }

  const verdict = sellersVerdict(signals)

  return {
    key,
    label,
    value: pressure.topSellersShare,
    display: SELLERS_DISPLAY[verdict](pressure),
    verdict,
    explanation: sellerWords(pressure, verdict, signals.liquidity),
    source
  }
}

const tradesWords = (trades) => {
  const where = 'in its main pool in the last 24 hours'

  if (trades === 0) return `No trades ${ where }, so nobody is trading it.`

  return `Only ${ plural(trades, 'trade') } ${ where }, so hardly anyone is trading it.`
}

const tradesVital = ({ snapshot, signals }) => {
  const key = 'trades'
  const label = 'Trades, last 24 hours'
  const source = sourceOf(snapshot, 'txns.h24', 'txns')
  const trades = signals.trades24

  if (trades === null) {
    const explanation = 'Couldn\'t get the number of trades in the last 24 hours.'

    return unknownVital({ key, label, explanation, source })
  }

  const quiet = fewTrades(signals) && isAsleep(signals)

  const explanation = quiet
    ? tradesWords(trades)
    : `${ formatCount(trades) } buys and sells in its main pool in the last 24 hours.`

  return {
    key,
    label,
    value: trades,
    display: formatCount(trades),
    verdict: quiet ? VERDICT.WATCH : VERDICT.GOOD,
    explanation,
    source
  }
}

const quietVolumeWords = (volume) => {
  if (volume === 0) return 'Nothing traded in the last 24 hours, so it is dead quiet.'

  return `Only ${ formatUsd(volume) } traded in the last 24 hours, so it is very quiet.`
}

const volumeVital = ({ snapshot, signals }) => {
  const key = 'volume'
  const label = 'Trading, last 24 hours'
  const source = sourceOf(snapshot, 'volumeUsd.h24', 'volumeUsd')
  const volume = signals.volume24

  if (volume === null) {
    const explanation = 'Couldn\'t get how much traded in the last 24 hours.'

    return unknownVital({ key, label, explanation, source })
  }

  const quiet = lowVolume(signals)
  const display = formatUsd(volume)
  const asset = snapshot?.asset?.symbol
  const ofAsset = asset ? ` of ${ asset }` : ''

  const explanation = quiet
    ? quietVolumeWords(volume)
    : `Buys and sells${ ofAsset } added up to ${ display } in the last 24 hours${ placeOf(source) }.`

  return {
    key,
    label,
    value: volume,
    display,
    verdict: quiet ? VERDICT.WATCH : VERDICT.GOOD,
    explanation,
    source
  }
}

// Where the marks change, so 63 "Good" next to 58 "Watch" reads as a line, not a whim.
const GT_SCORE_LINES = `${ HEALTH_LIMITS.gtScore.watchBelow } and up is good, under ` +
  `${ HEALTH_LIMITS.gtScore.badBelow } is bad.`

const gtScoreVital = ({ snapshot, judgements }) => {
  const judgement = judgementOf(judgements, 'gtScore')

  // Rounded down, so 59.56 shows as 59 and matches the 'under 60' verdict.
  const shown = judgement.value === null ? null : Math.floor(judgement.value)
  const display = `${ formatCount(shown) } out of 100`

  const words = {
    [VERDICT.GOOD]: `${ GT_SCORE_MEANS }, and ${ display } is fine: ${ GT_SCORE_LINES }`,
    [VERDICT.WATCH]: `${ GT_SCORE_MEANS }, and ${ display } is below average: ${ GT_SCORE_LINES }`,
    [VERDICT.BAD]: `${ GT_SCORE_MEANS }, and ${ display } is low: ${ GT_SCORE_LINES }`,
    [VERDICT.UNKNOWN]: `${ GT_SCORE_MEANS }, and we could not get it right now.`
  }

  return judgedVital({
    judgement,
    key: 'gtScore',
    label: 'GT Score',
    display,
    words,
    source: sourceOf(snapshot, 'gtScore')
  })
}

// Who the big wallets of a token whose top holders are not judged usually are.
const heldByWords = (signals) => {
  if (signals.isStablecoin) return 'mostly exchanges and apps, as usual for a stablecoin'
  if (signals.backing) {
    return `mostly pools, apps and custodians, as usual for ${ normalForWords(signals) }`
  }

  return 'mostly exchanges and funds, as usual for a big coin'
}

const holdersWatchLine = formatPercent(HEALTH_LIMITS.top10Percent.watchAbove)

const topHoldersVital = ({ snapshot, signals, judgements }) => {
  const judgement = judgementOf(judgements, 'topHolders')
  const display = formatPercent(judgement.value)
  const owns = `The top 10 wallets hold ${ display } of it`

  const words = {
    [VERDICT.GOOD]: `${ owns }, under the ${ holdersWatchLine } line where a few wallets could move ` +
      'the price.',
    [VERDICT.WATCH]: `${ owns }, so a few wallets could move the price.`,
    [VERDICT.BAD]: `${ owns }, so a few wallets control most of it.`,
    [VERDICT.UNKNOWN]: 'Couldn\'t see how much the top wallets hold.'
  }

  const vital = judgedVital({
    judgement,
    key: 'topHolders',
    label: 'Top 10 wallets hold',
    display,
    words,
    source: sourceOf(snapshot, 'holders.top10Percent', 'holders')
  })

  return judgement.skipped
    ? { ...vital, explanation: `${ owns }, ${ heldByWords(signals) }.` }
    : vital
}

const NORMAL_FOR = {
  [BACKING.stablecoin]: 'a stablecoin',
  [BACKING.bridged]: 'a bridged token',
  [BACKING.wrapped]: 'a wrapped token',
  [BACKING.staking]: 'a staking token',
  [BACKING.tokenized]: 'a tokenized asset'
}

// What kind of real asset a tokenized token tracks (`rwa.type`). A token only the live issuer
// lists know has no type yet, and one read from its coin id has no `rwa` at all.
const TOKENIZED_KINDS = {
  stock: 'a tokenized stock',
  etf: 'a tokenized fund',
  commodity: 'a tokenized commodity'
}

const tokenizedKindOf = (rwa) => TOKENIZED_KINDS[rwa?.type] ?? NORMAL_FOR[BACKING.tokenized]

const normalForWords = (signals) => {
  if (signals.backing === BACKING.tokenized) return tokenizedKindOf(signals.rwa)
  if (signals.backing) return NORMAL_FOR[signals.backing]

  return signals.isStablecoin
    ? 'a stablecoin'
    : 'a big coin'
}

// Who holds the keys of a token whose authorities are not judged: the issuer by name when
// Coingecko's real world asset data gives one.
const whoRunsIt = (signals) => {
  if (signals.rwa?.issuer) return signals.rwa.issuer

  return signals.isStablecoin || signals.backing === BACKING.stablecoin
    ? 'the company behind it'
    : 'whoever runs it'
}

const capitalized = (text) => `${ text[0].toUpperCase() }${ text.slice(1) }`

// At the start of a sentence. An issuer's name keeps its own letters: 'xStocks'.
const whoRunsItFirst = (signals) => signals.rwa?.issuer ?? capitalized(whoRunsIt(signals))

// How new ones of a backed token come to be, so a mint authority makes sense.
const MINTED_WHEN = {
  [BACKING.stablecoin]: 'new ones are made when someone pays in dollars',
  [BACKING.bridged]: 'new ones are made when someone sends the real coin over from its own chain',
  [BACKING.wrapped]: 'new ones are made when someone locks up the real coin',
  [BACKING.staking]: 'new ones are made when people stake',
  [BACKING.tokenized]: 'new ones are made when someone buys the real asset through it'
}

const mintSkippedWords = (signals) => {
  const normalFor = normalForWords(signals)
  const how = MINTED_WHEN[signals.backing]

  return how
    ? `More can be made, as usual for ${ normalFor }: ${ how }, so you count on ` +
      `${ whoRunsIt(signals) } to back each one.`
    : `Someone can still mint more, which would make each one worth less, as usual for ` +
      `${ normalFor }, so it costs no health.`
}

const READ_FROM_SOLANA = 'CoinGecko did not know this one, so Longtails read it from the token ' +
  'on Solana.'

const authorityVital = ({ judgement, key, label, words, source }) => {
  const display = judgement.value ? 'Yes' : 'No'
  const vital = judgedVital({ judgement, key, label, display, words, source })
  const fromSolana = source?.endpoint === MINT_ACCOUNT_SOURCE
  const withSource = fromSolana ? { ...vital, workedOut: READ_FROM_SOLANA } : vital

  if (!judgement.skipped || !judgement.value) return withSource

  // Usual for this kind of token, so it costs no health, but it is still a risk: not 'good'.
  return { ...withSource, verdict: VERDICT.INFO, explanation: words.skipped }
}

const mintVital = ({ snapshot, signals, judgements }) => {
  const words = {
    [VERDICT.GOOD]: 'Nobody can mint more of it.',
    [VERDICT.WATCH]: 'Someone can still mint more, which would make each one worth less.',
    [VERDICT.UNKNOWN]: 'Couldn\'t check if more can be minted.',
    skipped: mintSkippedWords(signals)
  }

  return authorityVital({
    judgement: judgementOf(judgements, 'mintAuthority'),
    key: 'mintAuthority',
    label: 'Can more be minted?',
    words,
    source: sourceOf(snapshot, 'hasMintAuthority')
  })
}

const freezeVital = ({ snapshot, signals, judgements }) => {
  const normalFor = normalForWords(signals)

  const words = {
    [VERDICT.GOOD]: 'Nobody can freeze this token in any wallet.',
    [VERDICT.WATCH]: 'Someone can freeze it in any wallet, which would stop it being sold.',
    [VERDICT.UNKNOWN]: 'Couldn\'t check if it can be frozen.',
    skipped: `${ whoRunsItFirst(signals) } can freeze coins in any wallet and stop them ` +
      `being sold: usual for ${ normalFor }, so it costs no health.`
  }

  return authorityVital({
    judgement: judgementOf(judgements, 'freezeAuthority'),
    key: 'freezeAuthority',
    label: 'Can it be frozen?',
    words,
    source: sourceOf(snapshot, 'hasFreezeAuthority')
  })
}

// The real asset by name and ticker, 'Tesla (TSLA)', or null when it is not known.
const trackedOf = (rwa) => {
  if (!rwa?.name) return null

  return rwa.symbol
    ? `${ rwa.name } (${ rwa.symbol })`
    : rwa.name
}

const tokenizedWords = (rwa) => {
  const tracked = trackedOf(rwa) ?? 'a real-world asset'

  return `It is ${ tokenizedKindOf(rwa) }, meant to track the price of ${ tracked }`
}

const BACKED_BY = {
  [BACKING.stablecoin]: () => 'It is a stablecoin, meant to stay at $1',
  [BACKING.bridged]: (asset) => `It is a bridged copy of ${ asset ?? 'a coin from another chain' }`,
  [BACKING.wrapped]: (asset) => `It is a wrapped copy of ${ asset ?? 'another coin' }`,
  [BACKING.staking]: () => 'It is a staking token, meant to track the value of staked SOL',
  [BACKING.tokenized]: (asset, rwa) => tokenizedWords(rwa)
}

// What a tokenized stock, fund or commodity tracks and who issues it, from Coingecko's real
// world asset data. Only for a token that data knows. It says what the token aims for and who
// stands behind it, never that it is backed: we do not check that.
const tracksVital = ({ snapshot, signals }) => {
  const { rwa } = signals
  if (!rwa) return null

  const tracked = trackedOf(rwa)
  const from = rwa.issuer ? ` from ${ rwa.issuer }` : ''
  const issuer = rwa.issuer ?? 'its issuer'

  return {
    key: 'tracks',
    label: 'What it tracks',
    value: tracked,
    display: tracked ?? 'A real-world asset',
    verdict: VERDICT.INFO,
    explanation: `${ snapshot.symbol } is ${ tokenizedKindOf(rwa) }${ from }, meant to follow ` +
      `the price of ${ tracked ?? 'a real-world asset' }. Holding it is not holding the real ` +
      `asset: you count on ${ issuer } to back each one.`,
    source: sourceOf(snapshot, 'rwa')
  }
}

const marketCapVital = ({ snapshot, signals, judgements }) => {
  const judgement = judgementOf(judgements, 'marketCap')
  const display = formatUsd(judgement.value)
  const backedBy = BACKED_BY[signals.backing]?.(snapshot?.asset?.symbol ?? null, signals.rwa)

  const band = sizeOf(judgement.value)
  const sized = band ? `It is worth ${ display } in all, ${ band.words }, ${ band.means }.` : null

  const words = {
    [VERDICT.GOOD]: sized,
    [VERDICT.WATCH]: sized,
    [VERDICT.BAD]: sized,
    [VERDICT.UNKNOWN]: 'Couldn\'t get its market cap.'
  }

  const vital = judgedVital({
    judgement,
    key: 'marketCap',
    label: 'Market cap',
    display,
    words,
    source: sourceOf(snapshot, 'marketCapUsd', 'fdvUsd')
  })

  if (!judgement.skipped) return vital

  // A row that "says little" has no good or bad mark (a tester: SUSD's said "Good").
  const known = vital.verdict !== VERDICT.UNKNOWN

  return {
    ...vital,
    verdict: known ? VERDICT.INFO : vital.verdict,
    explanation: `${ backedBy }, so its own market cap says little about its risk.`
  }
}

// A small drop is not good news, and not yet a warning either, so it gets no mark.
const isSmallDrop = (change) => {
  return change < 0 && change > HOLDERS_SHRINK_WATCH && moveWords(change) !== null
}

const holdersVerdict = (change) => {
  if (change === null) return VERDICT.GOOD
  if (change <= HOLDERS_SHRINK_WATCH) return VERDICT.WATCH

  return isSmallDrop(change) ? VERDICT.INFO : VERDICT.GOOD
}

const SHRINK_LINE = formatPercent(-HOLDERS_SHRINK_WATCH)

const holdersReason = (change) => {
  if (change === null) return ''
  if (change <= HOLDERS_SHRINK_WATCH) return ', so wallets are leaving'
  if (isSmallDrop(change)) return `, a small drop, under the ${ SHRINK_LINE } line we watch for`
  if (change >= CONDITION_LIMITS.crowdFrom) return ', so more wallets are joining'

  return ''
}

const holdersWords = (count, change) => {
  const move = change === null ? null : moveWords(change)

  if (count === null) return `The number of holders is ${ move ?? 'about the same' } this week.`
  if (!move) return `${ formatCount(count) } wallets hold it.`

  return `${ formatCount(count) } wallets hold it, ${ move } this week${ holdersReason(change) }.`
}

const holdersDisplay = (count, change) => {
  const week = change === null ? null : `${ formatChange(change) } this week`

  if (count === null) return week
  if (week === null) return formatCount(count)

  return `${ formatCount(count) } (${ week })`
}

const holdersVital = ({ snapshot, signals }) => {
  const key = 'holders'
  const label = 'Holders'
  const source = sourceOf(snapshot, 'holdersChange7d', 'holders.count', 'holders')
  const count = signals.holdersCount
  const change = signals.holdersChange7d

  if (count === null && change === null) {
    const explanation = 'Couldn\'t get the number of holders.'

    return unknownVital({ key, label, explanation, source })
  }

  return {
    key,
    label,
    value: count ?? change,
    display: holdersDisplay(count, change),
    verdict: holdersVerdict(change),
    explanation: holdersWords(count, change),
    source,
    ...(change === null ? {} : { workedOut: HOLDERS_WORKED_OUT })
  }
}

const bagVital = ({ snapshot, holding, judgements }) => {
  if (!holding) return null

  const judgement = judgementOf(judgements, 'bag')
  const display = formatPercent(judgement.value)
  const share = `Your bag is ${ bagShareWords(judgement.value) }`
  const biggerThanPools = judgement.value > 100

  const bad = biggerThanPools
    ? `${ share }, so it could not be sold for anything near the listed price.`
    : `${ share }, so selling it all at once would move the price a lot.`

  const words = {
    [VERDICT.GOOD]: `${ share }, small enough to sell without moving the price much.`,
    [VERDICT.WATCH]: `${ share }, so selling it all at once would move the price.`,
    [VERDICT.BAD]: bad,
    [VERDICT.UNKNOWN]: 'Couldn\'t compare your bag with its pools right now.'
  }

  const vital = judgedVital({
    judgement,
    key: 'bag',
    label: 'Your bag vs the pool',
    display,
    words,
    source: sourceOf(snapshot, 'liquidityUsd')
  })

  const pretend = holding.pretend === true && vital.verdict !== VERDICT.UNKNOWN

  return pretend
    ? { ...vital, workedOut: PRETEND_BAG_WORKED_OUT }
    : vital
}

const priceVital = (context) => {
  return context.signals.isStablecoin
    ? pegVital(context)
    : dayChangeVital(context)
}

// The order the check-up sheet lists them in.
const VITAL_BUILDERS = [
  tracksVital,
  priceVital,
  hourChangeVital,
  liquidityVital,
  liquidityChangeVital,
  liquidityEventsVital,
  sellersVital,
  tradesVital,
  volumeVital,
  marketCapVital,
  gtScoreVital,
  topHoldersVital,
  mintVital,
  freezeVital,
  holdersVital,
  bagVital
]

const NOTHING_LEFT = 'There is almost nothing left in its pools, so there is nobody to sell to.'
const NOBODY_TRADES = 'Nobody trades it any more, so this means little.'
const NOBODY_BUYS = 'Nobody is left to buy it, so its size on paper means little.'
const NOBODY_LEFT = 'Nobody trades it any more, so who holds it matters little.'
const EMPTY_POOLS = 'Its pools are almost empty, so this change means little.'
const STALE_SCORE = 'Nobody trades it any more, so this score means little.'
const NO_MORE_COINS = 'Nobody trades it any more, so new coins being made means little.'
const NO_FREEZE = 'Your bag can\'t be sold anyway, so a freeze key changes little.'
const HOLDERS_GONE = 'Nobody trades it any more, so holders coming or going means little.'

// A ghost's rows say only what still makes sense for a dead coin. The liquidity and bag rows
// are bad, and true: there is almost nothing left. Every other market row says it means little,
// and then it has no verdict either ('info'): "Top 10 hold 100%, Bad: ... matters little" read
// as two answers, and "-88%, getting much harder to sell" sat next to "Can't be sold". A row
// with no value stays 'unknown' and keeps its own words, unless it is one of the bad two.
// A ghost's bag shows no share of its pools ("602%"): it can't be sold.
const GHOST_BAG_DISPLAY = 'Can\'t be sold'

// Short, so it does not repeat the Liquidity row's words right above it.
const GHOST_BAG_WORDS = 'Your bag can\'t be sold: nobody is left to buy it.'

const GHOST_ROWS = new Map([
  ['liquidity', { words: NOTHING_LEFT, verdict: VERDICT.BAD }],
  ['bag', { words: GHOST_BAG_WORDS, verdict: VERDICT.BAD, display: GHOST_BAG_DISPLAY }],
  ['change24h', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['peg', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['change1h', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['liquidityChange', { words: EMPTY_POOLS, verdict: VERDICT.INFO }],
  ['sellers', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['trades', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['volume', { words: NOBODY_TRADES, verdict: VERDICT.INFO }],
  ['marketCap', { words: NOBODY_BUYS, verdict: VERDICT.INFO }],
  ['topHolders', { words: NOBODY_LEFT, verdict: VERDICT.INFO }],
  ['gtScore', { words: STALE_SCORE, verdict: VERDICT.INFO }],
  ['mintAuthority', { words: NO_MORE_COINS, verdict: VERDICT.INFO }],
  ['freezeAuthority', { words: NO_FREEZE, verdict: VERDICT.INFO }],
  ['holders', { words: HOLDERS_GONE, verdict: VERDICT.INFO }]
])

const isBadRow = (row) => row.verdict === VERDICT.BAD

const asGhostVital = (vital) => {
  const row = GHOST_ROWS.get(vital.key)
  if (!row) return vital

  const unknown = vital.verdict === VERDICT.UNKNOWN
  if (unknown && !isBadRow(row)) return vital

  const verdict = unknown ? VERDICT.UNKNOWN : row.verdict
  const display = row.display && !unknown ? row.display : vital.display

  return { ...vital, verdict, explanation: row.words, display }
}

// Values Longtails works out itself from more than one Coingecko field, and how.
const WORKED_OUT = new Map([
  ['liquidityChange', 'Worked out by Longtails from its own saved readings of this call.'],
  ['liquidityEvents', 'Worked out by Longtails by adding up the last 24 hours this call lists.'],
  ['bag', 'Worked out by Longtails from your wallet balance on Solana and this call.'],
  ['sellers', 'Worked out by Longtails from the trades this call lists.'],
  ['trades', 'Worked out by Longtails by adding up the buys and sells this call gives.']
])

// A pretend bag (the popular coins) is not in any wallet.
const PRETEND_BAG_WORKED_OUT = 'Worked out by Longtails from the pretend bag and this call.'

const HOLDERS_WORKED_OUT = 'Worked out by Longtails from the holder counts this call gives ' +
  'over the week.'

const withWorkedOut = (vital) => {
  const workedOut = vital.workedOut ?? WORKED_OUT.get(vital.key)
  const known = vital.verdict !== VERDICT.UNKNOWN

  return workedOut && known
    ? { ...vital, workedOut }
    : vital
}

// context: { snapshot, signals, judgements, holding, mood, isGhost }
export const vitalsOf = (context) => {
  const vitals = VITAL_BUILDERS
    .map((build) => build(context))
    .filter(Boolean)
    .map(withWorkedOut)

  return context.isGhost
    ? vitals.map(asGhostVital)
    : vitals
}
