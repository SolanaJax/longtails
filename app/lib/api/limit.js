// Abuse limits for the API routes. Each visitor gets a budget per route, and each route also has
// one budget for all visitors together, so made-up visitor addresses cannot get past it. Kept in
// memory, per server instance.
//
// What this does not stop:
// - Someone with many real IP addresses can use up a route's shared budget, which then slows
//   that route for everyone until the window passes. It protects Jupiter, Coingecko and the RPC,
//   not each visitor.
// - Without a host that sets x-vercel-forwarded-for or x-real-ip, the visitor comes from
//   x-forwarded-for, which a client can fake. Then only the shared budget holds.
// - People behind one shared address (an office, a phone network) share one visitor budget.
// - Each server instance counts on its own, so several instances allow that many times more.

export const TOO_FAST = 'You are going a bit fast. Wait a minute, then try again.'

// Past this many visitors the ones not seen for longest are dropped, so memory stays small.
// Only their own counts start over: the shared budget is kept.
const MAX_VISITORS = 10_000

const recentOf = (times, now, windowMs) => times.filter((time) => now - time < windowMs)

const dropOldest = (hits) => {
  while (hits.size > MAX_VISITORS) hits.delete(hits.keys().next().value)
}

/**
 * @param {{ max: number, maxTotal: number, windowMs: number }} options at most `max` calls per
 *   visitor and `maxTotal` calls from everyone together per `windowMs`
 * @returns {(key: string, now?: number) => boolean} true when the call may go ahead. A refused
 *   call is not counted.
 */
export const createLimiter = ({ max, maxTotal, windowMs }) => {
  const hits = new Map()
  let total = []

  return (key, now = Date.now()) => {
    const recent = recentOf(hits.get(key) || [], now, windowMs)
    total = recentOf(total, now, windowMs)

    const allowed = recent.length < max && total.length < maxTotal

    // Deleting first keeps the Map in order of last use, so the oldest come first.
    hits.delete(key)
    hits.set(key, allowed ? [...recent, now] : recent)
    if (allowed) total.push(now)

    dropOldest(hits)

    return allowed
  }
}

const firstOf = (list) => list?.split(',')[0]?.trim() || null

// Headers the host sets itself come first, since a client can send any x-forwarded-for.
const VISITOR_HEADERS = ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for']

export const visitorOf = (request) => {
  const found = VISITOR_HEADERS
    .map((name) => firstOf(request.headers.get(name)))
    .find(Boolean)

  return found || 'local'
}

// Each route's budget per visitor and for everyone together, per minute. The habitat page asks
// every 20 to 60 seconds per open tab, plus a fresh read after a sale, so a normal visitor with
// several tabs stays far below these.
export const LIMITS = {
  sell: { max: 8, maxTotal: 60, windowMs: 60_000 },
  feed: { max: 8, maxTotal: 60, windowMs: 60_000 },
  layToRest: { max: 6, maxTotal: 30, windowMs: 60_000 },
  status: { max: 90, maxTotal: 900, windowMs: 60_000 },
  habitat: { max: 30, maxTotal: 300, windowMs: 60_000 },
  token: { max: 40, maxTotal: 400, windowMs: 60_000 },
  chart: { max: 60, maxTotal: 600, windowMs: 60_000 },
  daily: { max: 30, maxTotal: 300, windowMs: 60_000 },
  stray: { max: 30, maxTotal: 300, windowMs: 60_000 },
  bought: { max: 20, maxTotal: 200, windowMs: 60_000 }
}
