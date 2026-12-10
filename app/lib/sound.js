// Small sounds made with the Web Audio API, no sound files. Soft and low: repeating sounds stay
// under about 1.5 kHz with a short fade out, and the big moments (reveal, levelUp) are fuller,
// in 300 to 1200 Hz. Nothing plays on the server or while muted. Reduced motion still plays.

const MUTED_KEY = 'longtails:muted'

// A five-note scale (major pentatonic) and its octave, in semitones above the pat's first note.
export const SCALE = [0, 2, 4, 7, 9, 12]

const PAT_BASE_HZ = 392

// At most this many sounds of one kind in this many ms, so fast taps do not pile up.
export const LIMIT = { count: 3, windowMs: 400 }

// Each sound is varied this much in pitch, half up and half down, so repeats sound alive.
const PITCH_SPREAD = 0.04

const MASTER_GAIN = 0.5

const state = { context: null, muted: null, played: new Map() }

// The pat's note for a step of a combo: one scale step higher each time, up to the octave, then
// round again.
export const noteOf = (step) => {
  const index = ((Math.floor(step) % SCALE.length) + SCALE.length) % SCALE.length

  return PAT_BASE_HZ * 2 ** (SCALE[index] / 12)
}

// One tone: `hz` glides to `toHz`, starts `at` seconds in and fades out over `length` seconds.
const tone = (hz, length, fields = {}) => {
  return { hz, toHz: hz, at: 0, wave: 'sine', gain: 0.2, length, ...fields }
}

const chord = (notes, length, fields) => notes.map((hz) => tone(hz, length, fields))

const arpeggio = (notes, gap, length, fields) => {
  return notes.map((hz, index) => tone(hz, length, { at: index * gap, ...fields }))
}

const SOUNDS = {
  pat: (step) => [tone(noteOf(step), 0.14, { wave: 'triangle', gain: 0.18 })],
  lucky: (step) => chord([noteOf(step), noteOf(step) * 1.25, noteOf(step) * 1.5], 0.3, {
    wave: 'triangle',
    gain: 0.12
  }),
  pickup: (step) => [
    tone(noteOf(step) * 1.5, 0.1, { toHz: noteOf(step) * 2, wave: 'triangle', gain: 0.14 })
  ],
  jump: () => [tone(300, 0.14, { toHz: 560, gain: 0.16 })],
  land: () => [tone(170, 0.09, { toHz: 120, gain: 0.2 })],
  tick: () => [tone(660, 0.05, { wave: 'triangle', gain: 0.08 })],
  stumble: () => [tone(320, 0.22, { toHz: 150, wave: 'triangle', gain: 0.16 })],
  treat: () => arpeggio([587, 880], 0.07, 0.16, { wave: 'triangle', gain: 0.15 }),
  reveal: () => arpeggio([392, 494, 587, 784, 988], 0.09, 0.6, { wave: 'triangle', gain: 0.14 }),
  levelUp: () => [
    ...arpeggio([523, 659, 784, 1047], 0.1, 0.5, { wave: 'triangle', gain: 0.14 }),
    tone(392, 0.9, { at: 0.3, gain: 0.1 })
  ],
  right: () => arpeggio([659, 988], 0.09, 0.22, { wave: 'triangle', gain: 0.15 }),
  wrong: () => arpeggio([440, 330], 0.12, 0.24, { gain: 0.14 })
}

export const SOUND_KINDS = Object.keys(SOUNDS)

const windowOrNull = () => (typeof window === 'undefined' ? null : window)

const readMuted = () => {
  try {
    return windowOrNull()?.localStorage?.getItem(MUTED_KEY) === '1'
  } catch {
    return false
  }
}

export const isMuted = () => {
  state.muted ??= readMuted()

  return state.muted
}

export const setMuted = (muted) => {
  state.muted = Boolean(muted)

  try {
    windowOrNull()?.localStorage?.setItem(MUTED_KEY, state.muted ? '1' : '0')
  } catch {
    // Blocked storage: the choice still holds for this visit.
  }
}

// True when another sound of this kind fits in the limit, and then it is counted.
export const takeTurn = (kind, now) => {
  const recent = (state.played.get(kind) ?? []).filter((at) => now - at < LIMIT.windowMs)
  const fits = recent.length < LIMIT.count

  state.played.set(kind, fits ? [...recent, now] : recent)

  return fits
}

const contextOrNull = () => {
  if (state.context) return state.context

  const AudioContext = windowOrNull()?.AudioContext ?? windowOrNull()?.webkitAudioContext
  if (!AudioContext) return null

  try {
    state.context = new AudioContext()
  } catch {
    return null
  }

  return state.context
}

const playTone = (context, { hz, toHz, at, wave, gain, length }, pitch) => {
  const start = context.currentTime + at
  const end = start + length
  const oscillator = context.createOscillator()
  const envelope = context.createGain()

  oscillator.type = wave
  oscillator.frequency.setValueAtTime(hz * pitch, start)
  oscillator.frequency.exponentialRampToValueAtTime(toHz * pitch, end)

  // A short rise stops the click, the long fade keeps it soft.
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(gain * MASTER_GAIN, start + 0.01)
  envelope.gain.exponentialRampToValueAtTime(0.0001, end)

  oscillator.connect(envelope)
  envelope.connect(context.destination)
  oscillator.start(start)
  oscillator.stop(end + 0.02)
}

// Setting up audio takes the browser about 100 ms the first time. Call this from a tap before
// the sounds matter (the walk's Start button), so that pause is not felt in play.
export const warmUp = () => {
  if (isMuted()) return false

  const context = contextOrNull()
  if (!context) return false
  if (context.state === 'suspended') context.resume?.()

  return true
}

/**
 * Plays one sound. `step` is the place in a combo (pats, or treats picked up in a row), so each
 * one sounds a note higher.
 * Returns true when it played: false on the server, while muted, for an unknown kind, or when
 * this kind already played 3 times in the last 0.4 s.
 * @param {'pat'|'lucky'|'pickup'|'jump'|'land'|'tick'|'stumble'|'treat'|'reveal'|'levelUp'|
 *   'right'|'wrong'} kind
 * @param {number} [step]
 */
export const play = (kind, step = 0) => {
  const sound = SOUNDS[kind]
  if (!sound || isMuted()) return false
  if (!takeTurn(kind, Date.now())) return false

  const context = contextOrNull()
  if (!context) return false

  // Browsers start audio paused until the first tap, and play is always called from one.
  if (context.state === 'suspended') context.resume?.()

  const pitch = 1 + (Math.random() - 0.5) * PITCH_SPREAD

  try {
    sound(step).forEach((part) => playTone(context, part, pitch))
  } catch {
    return false
  }

  return true
}

// A short phone buzz, where the phone has one.
export const buzz = (ms = 14) => {
  const navigator = windowOrNull()?.navigator
  if (typeof navigator?.vibrate !== 'function') return false

  try {
    return navigator.vibrate(ms)
  } catch {
    return false
  }
}

// For tests.
export const resetSound = () => {
  state.context = null
  state.muted = null
  state.played = new Map()
}
