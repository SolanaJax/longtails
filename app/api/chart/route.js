import { CHART_RANGES, ENDPOINTS, loadPriceChart } from '@/app/lib/coingecko'
import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, jsonOk, plainMessageOf } from '@/app/lib/api/respond'
import { cleanAddress, cleanChoice } from '@/app/lib/api/validate'

const BAD_REQUEST = 'This chart needs a pool, a token and a range.'

const allow = createLimiter(LIMITS.chart)

const COIN_ID = /^[a-z0-9-]{1,80}$/

const cleanCoinId = (value) => (value && COIN_ID.test(value) ? value : null)

// GET /api/chart?pool=&token=&range=24h&coin=: closing prices in USD, oldest first. `failed` is
// true when Coingecko did not answer, so the page can say so instead of showing an empty chart.
// A young pool has little history, so the chart may come from another pool of the token or from
// the listed coin (`coin`, its Coingecko id): `from` says which, `days` how many days it holds,
// `scaled` whether the borrowed prices were moved to meet the pool's own. A range with too few
// points says so (`drawable` false, `line`). `drawableRanges` lists every range that draws, the
// one asked in when it draws: with none, `line` says no range can.
export const GET = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const query = new URL(request.url).searchParams
  const pool = cleanAddress(query.get('pool'))
  const token = cleanAddress(query.get('token'))
  const range = cleanChoice(query.get('range') ?? '24h', CHART_RANGES)
  if (!pool || !token || !range) return jsonError(BAD_REQUEST, 400)

  const coinId = cleanCoinId(query.get('coin'))

  try {
    const chart = await loadPriceChart(pool, range, { token, coinId, reach: true })

    return jsonOk({
      range,
      points: chart.points,
      failed: chart.failed,
      days: chart.days ?? null,
      from: chart.from ?? 'pool',
      scaled: chart.scaled ?? false,
      drawable: chart.drawable,
      line: chart.line,
      drawableRanges: chart.drawableRanges ?? null,
      source: { endpoint: chart.endpoint ?? ENDPOINTS.poolOhlcv, fetchedAt: Date.now() }
    })
  } catch (error) {
    return jsonError(plainMessageOf(error), 502)
  }
}
