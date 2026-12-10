import { describe, expect, it } from 'vitest'
import { isConfirmed, noteOf, runNoteOf } from '@/app/components/habitat/noteOf'

describe('the note after a sale or a burn', () => {
  it('says it went through only when confirmed', () => {
    expect(noteOf('sold', { outcome: 'confirmed', signature: 'abc' })).toEqual({ kind: 'sold' })
    expect(noteOf('rested', { outcome: 'confirmed' })).toEqual({ kind: 'rested' })
  })

  it('says it is still waiting when the outcome is unknown', () => {
    const note = noteOf('sold', { outcome: 'unknown', signature: 'abc' })

    expect(note).toEqual({ kind: 'waiting', signature: 'abc' })
    expect(noteOf('rested', { outcome: 'unknown' })).toEqual({ kind: 'waiting', signature: null })
  })

  it('says a failed sale or burn changed nothing, with its signature', () => {
    const sold = noteOf('sold', { outcome: 'failed', signature: 'abc' })
    const rested = noteOf('rested', { outcome: 'failed' })

    expect(sold).toEqual({ kind: 'soldFailed', signature: 'abc' })
    expect(rested).toEqual({ kind: 'restedFailed', signature: null })
  })

  it('says an expired one ran out of time, for both kinds', () => {
    const sold = noteOf('sold', { outcome: 'expired', signature: 'abc' })
    const rested = noteOf('rested', { outcome: 'expired' })

    expect(sold).toEqual({ kind: 'expired', signature: 'abc' })
    expect(rested).toEqual({ kind: 'expired', signature: null })
  })

  it.each(['notSent', 'something else', undefined])('says nothing for %s', (outcome) => {
    expect(noteOf('sold', { outcome, signature: 'abc' })).toBe(null)
  })

  it('says nothing with no result at all', () => {
    expect(noteOf('sold')).toBe(null)
    expect(noteOf('sold', null)).toBe(null)
  })
})

describe('runNoteOf', () => {
  const result = (outcome, signature = null) => ({ outcome, signature })

  it('never says nothing was burned when part of the run went through', () => {
    const run = [result('confirmed', 'one'), result('failed', 'two')]

    expect(runNoteOf(run)).toEqual({ kind: 'restedSome' })
    expect(runNoteOf([result('confirmed'), result('unknown')])).toEqual({ kind: 'restedSome' })
    expect(runNoteOf([result('expired'), result('confirmed')])).toEqual({ kind: 'restedSome' })
  })

  it('says all burned only when every transaction was confirmed', () => {
    expect(runNoteOf([result('confirmed'), result('confirmed')])).toEqual({ kind: 'rested' })
  })

  it('with nothing burned, says first what could still have gone through', () => {
    const run = [result('failed', 'a'), result('expired', 'b'), result('unknown', 'c')]

    expect(runNoteOf(run)).toEqual({ kind: 'waiting', signature: 'c' })
    expect(runNoteOf([result('failed', 'a'), result('expired', 'b')]))
      .toEqual({ kind: 'expired', signature: 'b' })

    expect(runNoteOf([result('failed', 'a'), result('failed', 'b')]))
      .toEqual({ kind: 'restedFailed', signature: 'b' })
  })

  it('says nothing when no transaction went out', () => {
    expect(runNoteOf([])).toBe(null)
    expect(runNoteOf([result('notSent')])).toBe(null)
  })
})

describe('isConfirmed', () => {
  it('is true only for a confirmed outcome', () => {
    expect(isConfirmed({ outcome: 'confirmed' })).toBe(true)
    expect(isConfirmed({ outcome: 'unknown' })).toBe(false)
    expect(isConfirmed({ outcome: 'failed' })).toBe(false)
    expect(isConfirmed()).toBe(false)
  })
})
