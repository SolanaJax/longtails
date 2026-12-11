import { backingOf } from '@/app/lib/pet/engine/backing'
import {
  AUTHORITY_SKIP_MARKET_CAP,
  CONDITION_LIMITS,
  DEFAULT_SCALE,
  HISTORY,
  NEW_TOKEN
} from '@/app/lib/pet/engine/thresholds'
import { sizeOf } from '@/app/lib/pet/engine/size'

// Reads a TokenSnapshot into plain numbers. Anything missing or broken becomes null, so the
// rules downstream only ever see a real number or null.

export const numberOrNull = (value) => (Number.isFinite(value) ? value : null)

// Division leaves float noise (1.01 - 1 is 0.0100000000000009), which would flip boundaries.
export const clean = (value) => {
  if (value === null) return null

  return Math.round(value * 1e6) / 1e6
}

// Big coins move less, so their changes are divided by their size band's moveFactor (size.js).
export const scaleFactorOf = (marketCap) => sizeOf(marketCap)?.moveFactor ?? DEFAULT_SCALE

const scaledBy = (change, factor) => {
  if (change === null) return null

  return clean(change / factor)
}

export const liquidityOf = (snapshot) => numberOrNull(snapshot?.liquidityUsd)

// Liquidity from the pools that look real and the token-level total are far apart for a coin
// with fake pools, so a saved reading says which one it holds, and only like ones are compared.
// Readings saved before they said so hold the total.
export const liquidityFromOf = (snapshot) => (snapshot?.liquidityPools ? 'pools' : 'token')

const readingFromOf = (point) => point?.liquidityFrom ?? 'token'

export const volume24Of = (snapshot) => numberOrNull(snapshot?.volumeUsd?.h24)

export const trades24Of = (snapshot) => {
  const txns = snapshot?.txns?.h24
  const buys = numberOrNull(txns?.buys)
  const sells = numberOrNull(txns?.sells)

  if (buys === null || sells === null) return null

  return buys + sells
}

const isUsableReading = (now, from) => (point) => {
  const liquidity = numberOrNull(point?.liquidityUsd)
  const time = numberOrNull(point?.t)

  if (liquidity === null || time === null) return false
  if (readingFromOf(point) !== from) return false

  const oldEnough = now - time >= HISTORY.minAgeMs

  return liquidity > 0 && oldEnough
}

const closestTo = (target) => (best, point) => {
  const closer = Math.abs(point.t - target) < Math.abs(best.t - target)

  return closer ? point : best
}

// Compares liquidity now with our own reading closest to 24h ago. Needs a reading 1h old or more,
// of the same kind (`from`, see liquidityFromOf).
export const liquidityTrendOf = ({ history, liquidity, now, from = 'token' }) => {
  if (liquidity === null) return null

  const points = Array.isArray(history) ? history : []
  const readings = points.filter(isUsableReading(now, from))

  if (readings.length === 0) return null

  const reference = readings.reduce(closestTo(now - HISTORY.targetAgeMs))
  const changePercent = clean((liquidity - reference.liquidityUsd) / reference.liquidityUsd * 100)

  return {
    changePercent,
    dropPercent: -changePercent,
    sinceMs: now - reference.t
  }
}

const bagValueOf = (holding, priceUsd) => {
  if (!holding) return null

  const value = numberOrNull(holding.valueUsd)

  if (value !== null) return value

  const amount = numberOrNull(holding.amount)

  if (amount === null || priceUsd === null) return null

  return amount * priceUsd
}

// Amount times the listed price, before any cap at the money in the pools. A holding built
// before this field existed falls back to its value.
const listedValueOf = (holding, priceUsd) => {
  if (!holding) return null

  return numberOrNull(holding.listedValueUsd) ?? bagValueOf(holding, priceUsd)
}

const shareOfPool = (bagValue, liquidity) => {
  const canCompare = bagValue !== null && liquidity !== null && liquidity > 0

  if (!canCompare) return null

  return clean(bagValue / liquidity * 100)
}

const turnoverOf = (volume24, liquidity) => {
  const canCompare = volume24 !== null && liquidity !== null && liquidity > 0

  if (!canCompare) return null

  return volume24 / liquidity
}

const sellPressureOf = (pressure) => {
  if (!pressure) return null

  const read = {
    windowMinutes: numberOrNull(pressure.windowMinutes),
    sellCount: numberOrNull(pressure.sellCount),
    buyVolumeUsd: numberOrNull(pressure.buyVolumeUsd),
    sellVolumeUsd: numberOrNull(pressure.sellVolumeUsd),
    topSellersCount: numberOrNull(pressure.topSellersCount),
    topSellersVolumeUsd: numberOrNull(pressure.topSellersVolumeUsd),
    topSellersShare: numberOrNull(pressure.topSellersShare)
  }

  const complete = read.buyVolumeUsd !== null
    && read.sellVolumeUsd !== null
    && read.topSellersShare !== null

  return complete ? read : null
}

// A story from the last 24 hours: what the headline counts and the sheet's News row lists.
export const isFreshNews = (now) => (item) => {
  const publishedAt = numberOrNull(item?.publishedAt)

  if (publishedAt === null) return false

  return now - publishedAt <= CONDITION_LIMITS.newsWithinMs
}

const booleanOrNull = (value) => (typeof value === 'boolean' ? value : null)

// How long ago the token launched, when that was under a day ago. Null otherwise. The data
// layer only sets launchedAt when its oldest pool and its coin data agree. A coin with no coin
// data has only its pool dates, and CoinGecko sometimes re-dates old pools (on 2026-12-09 the
// old pools of BONK, PENGU, RAY, JTO and PUMP all said 2026-05-01). So a coin the wallet got
// before that date is never called new: it was around before it.
const launchedMsAgoOf = (snapshot, holding, now) => {
  const launchedAt = numberOrNull(snapshot?.launchedAt)
  if (launchedAt === null) return null

  const acquiredAt = numberOrNull(holding?.acquiredAt)
  if (acquiredAt !== null && acquiredAt < launchedAt) return null

  const age = now - launchedAt

  return age >= 0 && age < NEW_TOKEN.dayMs
    ? age
    : null
}

const positiveOrNull = (value) => {
  const number = numberOrNull(value)

  return number !== null && number > 0
    ? number
    : null
}

// The last 24 hours of trading against the token's usual day.
const usualDayOf = (usualVolume) => {
  const usualUsd = positiveOrNull(usualVolume?.usualUsd)
  const todayUsd = numberOrNull(usualVolume?.todayUsd)
  if (usualUsd === null || todayUsd === null) return null

  return {
    ratio: todayUsd / usualUsd,
    todayUsd,
    usualUsd,
    basis: usualVolume.basis === 'pool' ? 'pool' : 'coin'
  }
}

const savedPriceOf = (point) => ({
  t: numberOrNull(point?.t),
  priceUsd: numberOrNull(point?.priceUsd)
})

const isSavedBefore = (now) => (point) => {
  return point.t !== null && point.priceUsd !== null && point.t < now
}

// Our own earlier price readings, newest first.
const savedPricesOf = (history, now) => {
  const points = Array.isArray(history) ? history : []

  return points
    .map(savedPriceOf)
    .filter(isSavedBefore(now))
    .sort((a, b) => b.t - a.t)
}

export const readSignals = ({ snapshot, holding, history, now }) => {
  const { change, holders } = snapshot ?? {}
  const isStablecoin = snapshot?.isStablecoin === true
  const priceUsd = numberOrNull(snapshot?.priceUsd)
  const marketCap = numberOrNull(snapshot?.marketCapUsd)
  const factor = scaleFactorOf(marketCap)

  const change24 = numberOrNull(change?.h24)
  const change1 = numberOrNull(change?.h1)

  const liquidity = liquidityOf(snapshot)
  const liquidityFrom = liquidityFromOf(snapshot)
  const volume24 = volume24Of(snapshot)
  const bagValue = bagValueOf(holding, priceUsd)
  const listedValue = listedValueOf(holding, priceUsd)
  const bigCoin = marketCap !== null && marketCap > AUTHORITY_SKIP_MARKET_CAP
  const backing = backingOf(snapshot)
  const news = Array.isArray(snapshot?.news) ? snapshot.news : []

  return {
    isStablecoin,
    priceUsd,
    savedPrices: savedPricesOf(history, now),
    now,
    launchedMsAgo: launchedMsAgoOf(snapshot, holding, now),
    marketCap,
    factor,
    change24,
    change1,
    scaled24: scaledBy(change24, factor),
    scaled1: scaledBy(change1, factor),
    sizeUsd: positiveOrNull(marketCap) ?? positiveOrNull(snapshot?.fdvUsd),
    bigCoin,
    backing,
    rwa: snapshot?.rwa ?? null,
    liquidity,
    volume24,
    trades24: trades24Of(snapshot),
    turnover: turnoverOf(volume24, liquidity),
    usualDay: usualDayOf(snapshot?.usualVolume),
    liquidityTrend: liquidityTrendOf({ history, liquidity, now, from: liquidityFrom }),
    gtScore: numberOrNull(snapshot?.gtScore),
    top10Percent: numberOrNull(holders?.top10Percent),
    holdersCount: numberOrNull(holders?.count),
    holdersChange7d: numberOrNull(snapshot?.holdersChange7d),
    hasMint: booleanOrNull(snapshot?.hasMintAuthority),
    hasFreeze: booleanOrNull(snapshot?.hasFreezeAuthority),
    authoritySkipped: isStablecoin || bigCoin || backing !== null,
    sellPressure: sellPressureOf(snapshot?.sellPressure),
    freshNews: news.filter(isFreshNews(now)),
    bagValue,
    listedValue,
    bagShare: shareOfPool(listedValue, liquidity)
  }
}
