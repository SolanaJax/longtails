import { DAY } from '@/app/lib/format'

const closesOf = (points) => {
  const days = new Map()

  for (const point of points ?? []) {
    if (!Number.isFinite(point?.t)) continue

    const day = Math.floor(point.t / DAY)
    const price = point.close
    const usable = !days.has(day) && Number.isFinite(price) && price > 0
    days.set(day, usable ? price : null)
  }

  return days
}

const moveOf = (closes, day) => {
  const before = closes.get(day - 1)
  const after = closes.get(day)

  return before && after ? Math.sign(after - before) : null
}

// A pool candle is dated by its opening day. Never pair it with an intraday quote or
// bridge a missing day. The last 30 complete UTC days need up to 31 closes.
export const togetherOf = (first, second, now) => {
  const today = Math.floor(now / DAY)
  const left = closesOf(first)
  const right = closesOf(second)
  const moves = []
  let matches = 0

  for (let day = today - 30; day < today; day += 1) {
    const a = moveOf(left, day)
    const b = moveOf(right, day)
    if (a === null || b === null) continue

    const together = a !== 0 && a === b
    if (together) matches += 1
    moves.push({ day: day * DAY, a, b, together })
  }

  return moves.length ? { moves, matches } : null
}
