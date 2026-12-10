// One row per outcome the flows report. Confirmed is the only success, unknown means the network
// has not answered yet, failed means nothing changed, expired means it most likely did not.
const NOTE_ROWS = [
  { outcome: 'confirmed', noteFor: (kind) => ({ kind }) },
  { outcome: 'unknown', noteFor: (kind, signature) => ({ kind: 'waiting', signature }) },
  { outcome: 'failed', noteFor: (kind, signature) => ({ kind: `${ kind }Failed`, signature }) },
  { outcome: 'expired', noteFor: (kind, signature) => ({ kind: 'expired', signature }) }
]

// The note stays on the habitat even when the sheet was closed before the flow finished.
export const noteOf = (kind, result) => {
  const { outcome, signature = null } = result ?? {}
  const row = NOTE_ROWS.find((candidate) => candidate.outcome === outcome)

  return row ? row.noteFor(kind, signature) : null
}

export const isConfirmed = (result) => result?.outcome === 'confirmed'

// When nothing went through, the outcome that could still matter most is said first.
const NOTHING_BURNED_ORDER = ['unknown', 'expired', 'failed']

const hasNote = (result) => noteOf('rested', result) !== null

/**
 * One note for a whole lay to rest run, which can send several transactions. It stays true for
 * all of them: when any went through, it never says nothing was burned.
 * @param {{ outcome: string, signature?: string|null }[]} results every final outcome so far
 */
export const runNoteOf = (results) => {
  const final = results.filter(hasNote)
  if (final.length === 0) return null
  if (final.every(isConfirmed)) return { kind: 'rested' }
  if (final.some(isConfirmed)) return { kind: 'restedSome' }

  const outcome = NOTHING_BURNED_ORDER.find((item) => final.some((result) => {
    return result.outcome === item
  }))

  const latest = final.findLast((result) => result.outcome === outcome)

  return noteOf('rested', latest)
}
