import { LIMITS, TOO_FAST, createLimiter, visitorOf } from '@/app/lib/api/limit'
import { jsonError, jsonOk } from '@/app/lib/api/respond'
import { dailyMonthOf } from '@/app/lib/daily/live'
import { DAILY_FIRST_DAY, dailyNumberOf } from '@/app/lib/daily/pick'
import { utcDayOf } from '@/app/lib/pet/care'

const allow = createLimiter(LIMITS.daily)

const BAD_DAY = 'The daily month needs a day like 2026-12-09.'
const TOO_EARLY = `The daily month starts on ${ DAILY_FIRST_DAY }.`
const NOT_YET = 'That day\'s month is not out yet.'
const NOT_FOUND = 'That day\'s month could not be loaded. Please try again in a minute.'

// GET /api/daily?day=YYYY-MM-DD (today in UTC when left out): the daily month, the same real
// month for everyone that day. { number, day, prices: [30 USD prices], coin: { symbol, name,
// mint }, from, to, source: 'live'|'bundled' }. A day after today, or before day 1, is refused.
export const GET = async (request) => {
  if (!allow(visitorOf(request))) return jsonError(TOO_FAST, 429)

  const today = utcDayOf(Date.now())
  const day = new URL(request.url).searchParams.get('day') ?? today
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) {
    return jsonError(BAD_DAY, 400)
  }

  if (day > today) return jsonError(NOT_YET, 400)

  const number = dailyNumberOf(day)
  if (number === null) return jsonError(TOO_EARLY, 400)

  const month = await dailyMonthOf(number)

  return month ? jsonOk(month) : jsonError(NOT_FOUND, 502)
}
