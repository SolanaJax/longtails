// Which check-up rows show before "All rows": the row the pet's question is about, then the
// worst of the rest. A wall of rows says nothing. Pure, so every case is tested.

export const FEW_ROWS = 3

const TONE_ORDER = ['bad', 'watch']

const toneRankOf = (tone) => {
  const rank = TONE_ORDER.indexOf(tone)

  return rank === -1 ? TONE_ORDER.length : rank
}

const isFlagged = (row) => TONE_ORDER.includes(row.tone)

/**
 * @param {{ tone: string }[]} rows in the engine's order
 * @returns {{ order: number[], flagged: number }} row indexes, bad then watch then the rest in
 *   their own order, and how many are flagged
 */
export const checkupOrderOf = (rows) => {
  const indexed = rows.map((row, index) => ({ index, rank: toneRankOf(row.tone) }))
  const byTone = (a, b) => a.rank - b.rank || a.index - b.index

  return {
    order: [...indexed].sort(byTone).map((item) => item.index),
    flagged: rows.filter(isFlagged).length
  }
}

/**
 * The rows that show, in order: the row the question is about first, then the rest worst first
 * (bad, then watch, then the engine's order). FEW_ROWS of them, or all when open. With no
 * question it is the FEW_ROWS worst.
 * @param {{ rows: { key: string, tone: string }[], focusKey?: string|null, open?: boolean }} ask
 * @returns {number[]} row indexes
 */
export const shownRowsOf = ({ rows, focusKey = null, open = false }) => {
  const { order } = checkupOrderOf(rows)
  const focus = rows.findIndex((row) => row.key === focusKey)
  const isNotFocus = (index) => index !== focus
  const all = focus === -1 ? order : [focus, ...order.filter(isNotFocus)]

  return open ? all : all.slice(0, FEW_ROWS)
}

// The school lesson that explains a check-up row, by vital key.
const VITAL_LESSONS = {
  change24h: 'mood',
  volume: 'energy',
  trades: 'energy',
  marketCap: 'size',
  liquidity: 'pools',
  liquidityEvents: 'pools',
  topHolders: 'holders',
  holders: 'holders',
  mintAuthority: 'keys',
  freezeAuthority: 'keys'
}

/**
 * The lesson for a row, when the player can open it: { key, title } or null.
 * @param {string} vitalKey
 * @param {{ lessons: { key: string, title: string, open: boolean }[] }[]} path game.school.path
 */
export const rowLessonOf = (vitalKey, path) => {
  const key = VITAL_LESSONS[vitalKey]
  if (!key || !path) return null

  const isTheLesson = (item) => item.key === key
  const lesson = path.flatMap((unit) => unit.lessons).find(isTheLesson)

  return lesson?.open ? { key, title: lesson.title } : null
}
