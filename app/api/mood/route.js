import { ENDPOINTS } from '@/app/lib/coingecko'
import { orNull } from '@/app/lib/coingecko/client'
import {
  fetchCoinPriceChart,
  fetchFearGreedChart,
  fetchGlobal
} from '@/app/lib/coingecko/endpoints'
import { coinPricePointsOf } from '@/app/lib/coingecko/parse'
import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, jsonOk } from '@/app/lib/api/respond'
import { frogQuizOf, indexDaysOf, indexNowOf, stripOf } from '@/app/lib/mood/quiz'

const NO_MOOD = 'CoinGecko did not give the market mood right now.'

const allow = createLimiter(LIMITS.chart)

const COIN_ID = /^[a-z0-9-]{1,80}$/

const cleanCoinId = (value) => (value && COIN_ID.test(value) ? value : null)

const YEAR = 365

// The coin's year of daily closes, or [] when CoinGecko has none for it.
const yearOfPrices = async (coinId) => {
  if (!coinId) return []

  const answer = await orNull(fetchCoinPriceChart(coinId, { days: YEAR, interval: 'daily' }))

  return answer ? coinPricePointsOf(answer.body) : []
}

// GET /api/mood?coin=: CoinGecko's Fear and Greed index now ({ value }), its last 30 days
// (`days`, [{ t, value }], empty when the plan cannot ask for past days) and, with `coin` (a
// CoinGecko coin id), the frog's question for that coin over the last year (`quiz`, see
// frogQuizOf, null without 60 days of both). 502 when the value now cannot be had: then the
// page shows no mood at all. No value is ever made up.
export const GET = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const coinId = cleanCoinId(new URL(request.url).searchParams.get('coin'))

  const [global, chart, prices] = await Promise.all([
    orNull(fetchGlobal()),
    orNull(fetchFearGreedChart(YEAR)),
    yearOfPrices(coinId)
  ])

  const now = indexNowOf(global?.body)
  if (!now) return jsonError(NO_MOOD, 502)

  const index = indexDaysOf(chart?.body?.fear_and_greed)
  const quiz = coinId ? frogQuizOf({ index, prices }) : null
  const endpoints = [ENDPOINTS.global, ...(chart ? [ENDPOINTS.fearGreedChart] : [])]

  return jsonOk({
    value: now.value,
    days: stripOf(index),
    quiz: quiz && { coinId, ...quiz },
    source: {
      endpoints: quiz ? [...endpoints, ENDPOINTS.coinChart] : endpoints,
      fetchedAt: global.fetchedAt
    }
  })
}
