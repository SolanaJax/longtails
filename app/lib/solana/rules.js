// Small helpers for the check tables used across the money code. Each row is
// `{ problem, fails(...args) }`: `problem` is the words, `fails` says whether it applies.

// The first row that fails, or null when every row passes.
export const firstProblem = (rows, ...args) => {
  const row = rows.find((item) => item.fails(...args))

  return row ? row.problem : null
}

// Every row that fails, in table order.
export const allProblems = (rows, ...args) => rows
  .filter((row) => row.fails(...args))
  .map((row) => row.problem)

/**
 * Splits items in order: those `reasonOf` has nothing against, and the rest as
 * `skippedOf(item, reason)`.
 */
export const splitBy = (items, reasonOf, skippedOf) => {
  const ready = []
  const skipped = []

  items.forEach((item) => {
    const reason = reasonOf(item)

    if (reason) skipped.push(skippedOf(item, reason))
    else ready.push(item)
  })

  return { ready, skipped }
}

export const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
