import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LIMIT,
  SCALE,
  SOUND_KINDS,
  buzz,
  isMuted,
  noteOf,
  play,
  playedWithin,
  resetSound,
  setMuted,
  takeTurn
} from '@/app/lib/sound'

const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })

// Just enough of the Web Audio API to count the tones that start.
const fakeAudio = () => {
  const started = []

  class FakeContext {
    currentTime = 0
    state = 'running'
    destination = {}

    createOscillator() {
      return {
        frequency: param(),
        connect: vi.fn(),
        start: () => started.push(this),
        stop: vi.fn()
      }
    }

    createGain() {
      return { gain: param(), connect: vi.fn() }
    }
  }

  return { started, FakeContext }
}

const fakeStorage = () => {
  const items = new Map()

  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value))
  }
}

describe('noteOf', () => {
  it('goes one step up the five-note scale, up to the octave, then round again', () => {
    const notes = [0, 1, 2, 3, 4, 5, 6].map(noteOf)

    expect(SCALE).toHaveLength(6)
    expect(notes[5]).toBeCloseTo(notes[0] * 2)
    expect(notes[6]).toBe(notes[0])

    for (let step = 1; step < 6; step += 1) expect(notes[step]).toBeGreaterThan(notes[step - 1])
  })

  it('stays under 1.5 kHz', () => {
    expect(Math.max(...[0, 1, 2, 3, 4, 5].map(noteOf))).toBeLessThan(1500)
  })
})

describe('the limit per kind', () => {
  beforeEach(resetSound)

  it('lets 3 of one kind through in 0.4 s, then waits', () => {
    const turns = [0, 50, 100, 150].map((now) => takeTurn('pat', now))

    expect(LIMIT).toEqual({ count: 3, windowMs: 400 })
    expect(turns).toEqual([true, true, true, false])
    expect(takeTurn('pat', 401)).toBe(true)
  })

  it('counts each kind on its own', () => {
    [0, 10, 20].forEach((now) => takeTurn('pat', now))

    expect(takeTurn('jump', 30)).toBe(true)
  })
})

describe('play', () => {
  const { started, FakeContext } = fakeAudio()

  beforeEach(() => {
    resetSound()
    started.length = 0
    vi.stubGlobal('window', { AudioContext: FakeContext, localStorage: fakeStorage() })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('plays every kind', () => {
    const played = SOUND_KINDS.map((kind) => play(kind))

    expect(played.every(Boolean)).toBe(true)
    expect(started.length).toBeGreaterThanOrEqual(SOUND_KINDS.length)
  })

  it('keeps every school cue behind the mute key', () => {
    setMuted(true)
    const cues = ['right', 'wrong', 'streak', 'passed', 'perfect', 'rank', 'star', 'hat']

    for (const cue of cues) {
      expect(SOUND_KINDS).toContain(cue)
      expect(play(cue, 3)).toBe(false)
    }
    expect(started).toHaveLength(0)
  })

  it('plays nothing while muted, and remembers it', () => {
    setMuted(true)
    resetSound()

    expect(isMuted()).toBe(true)
    expect(play('pat')).toBe(false)
    expect(started).toHaveLength(0)
  })

  it('plays nothing for an unknown kind', () => {
    expect(play('bark')).toBe(false)
  })

  it('plays nothing before the first tap on the page, so no sound waits and plays late', () => {
    vi.stubGlobal('window', {
      AudioContext: FakeContext,
      localStorage: fakeStorage(),
      navigator: { userActivation: { hasBeenActive: false } }
    })

    expect(play('hello')).toBe(false)
    expect(started).toHaveLength(0)
  })

  it('knows when a sound just played, so a plain tap can stay out of its way', () => {
    expect(playedWithin(80)).toBe(false)

    play('right')

    expect(playedWithin(80)).toBe(true)
    expect(playedWithin(80, Date.now() + 200)).toBe(false)
  })

  it('counts nothing as played while muted', () => {
    setMuted(true)
    play('right')

    expect(playedWithin(80)).toBe(false)
  })
})

describe('on the server', () => {
  beforeEach(resetSound)

  it('plays nothing, buzzes nothing and is not muted', () => {
    expect(play('pat')).toBe(false)
    expect(buzz()).toBe(false)
    expect(isMuted()).toBe(false)
  })
})
