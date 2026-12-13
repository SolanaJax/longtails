import lids from '@/app/components/pet/sprite/lids.json'

const ACTS = {
  dog: ['wag', 'sniff', 'listen'],
  cat: ['swish', 'listen', 'sniff'],
  bunny: ['listen', 'hop', 'sniff'],
  frog: ['dip', 'hop', 'peek'],
  penguin: ['rock', 'preen', 'hop'],
  robot: ['scan', 'spring', 'rock'],
  plain: ['wag', 'peek', 'hop'],
  bear: ['sniff', 'dip', 'peek'],
  panda: ['dip', 'rock', 'sniff'],
  monkey: ['swish', 'hop', 'peek'],
  bird: ['preen', 'hop', 'listen'],
  fish: ['swish', 'dip', 'peek'],
  pig: ['sniff', 'listen', 'wag'],
  fox: ['swish', 'listen', 'peek'],
  dragon: ['wag', 'dip', 'listen'],
  bull: ['dip', 'sniff', 'listen'],
  alien: ['scan', 'rock', 'spring']
}

const NOD = [0, -1, -2, -3, -3, -2, -1, 0]
const PEEK = [0, 1, 2, 2, 2, 1, 0, 0, -1, -2, -2, -1]
const HOP = [-2, -2, 1, 3, 5, 4, 2, 0, -2, -1, 0]
const WAG = [0, 2, 4, 2, 0, -2, -3, -2]
const BREATH = [0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0]
const FLUTTER = [0, 1, 2, 3, 1, 0, -1, 0]
const TILT = [0, -1, -2, -2, -1, 0, 1, 2, 2, 1]
const HAPPY = [0, 1, 2, 2, 3, 0]
const at = (cycle, i) => cycle[i % cycle.length]

// Source drawing, head lean, inhale, tail sweep, lift and ear flick, in whole cells.
const actOf = (act, i) => {
  switch (act) {
    case 'listen': return [0, 0, 1, 0, 0, at(FLUTTER, i)]
    case 'wag': return [0, 0, 1, at(WAG, i * 2)]
    case 'swish': return [0, 0, 0, at(WAG, i)]
    case 'sniff': return [0, 1, at(NOD, i * 2), 1]
    case 'preen': return [0, -2, at(NOD, i), -1]
    case 'dip': return [0, 0, at(NOD, i)]
    case 'rock': return [0, at(TILT, i), 1]
    case 'scan': return [0, at(PEEK, i), 1, 0, 0, at(FLUTTER, i)]
    case 'peek': return [0, at(PEEK, i), 2]
    case 'spring':
    case 'hop': return [0, 0, Math.min(0, HOP[i] ?? 0), 0, Math.max(0, HOP[i] ?? 0)]
    default: return [0]
  }
}

const quiet = (actor, t) => {
  const { action, kind, pose } = actor
  const beat = t % 100
  const blink = beat === 21 || beat === 76
  const breath = at(BREATH, Math.floor(t / 2))
  const acts = ACTS[kind]
  if (kind === 'ghost') return [Math.floor(t / 3) % 4, at(TILT, Math.floor(t / 3))]
  if (kind === 'egg') return [beat % 31 < 6 ? at([1, 2, 1, 3, 2, 0], beat % 31) : 0, 0, breath]
  if (action === 'sleep') return [Math.floor(t / 16) % 2, 0, at(BREATH, Math.floor(t / 4))]
  if (action === 'sick' || action === 'unwell') {
    return [0, beat % 26 < 6 ? (t % 2 ? -1 : 1) : 0, breath]
  }

  if (['sulk', 'sad', 'devastated', 'worried'].includes(action)) {
    const sigh = beat % 42
    const down = sigh < 10 ? -Math.floor(sigh / 3) : sigh < 18 ? -2 : 0

    return [0, sigh < 16 ? -1 : 0, breath + down]
  }

  const joy = pose.mood === 'happy' || pose.mood === 'ecstatic'
  if (joy && beat % 24 < 6) {
    if (action === 'happy') return [HAPPY[beat % 24], 0, 0, at(WAG, t)]

    return [0, 0, 0, at(WAG, t), at([0, 2, 4, 4, 2, 0], beat % 24)]
  }

  if (action === 'rest' && blink) return [2]
  if (blink && (action === 'kid' || action === 'baby')) return [-1]

  for (const [index, start] of [5, 36, 68].entries()) {
    if (beat >= start && beat < start + 12) return actOf(acts[index], beat - start)
  }

  return [0, 0, breath]
}

export const gestureOf = (actor, tick, reaction) => {
  const { action, offset } = actor
  if (actor.icon && action === 'rest') {
    const beat = (tick + offset) % 42
    if (reaction === 'press') return [0, 0, -1]
    if (reaction === 'perk') return [0, 0, 1]

    return beat === 21 ? [2] : [0]
  }

  if (action === 'pat') return [Math.floor(tick / 2) % 2, at(TILT, tick * 2), 1, at(WAG, tick)]
  if (action === 'chew') return [tick % 2, 0, tick % 2 ? -2 : 0, at(WAG, tick)]
  if (reaction === 'press') return [0, 0, -3]
  if (reaction === 'perk') return [0, 1, 2, 1, 0, 2]
  if (reaction === 'greet') return actOf('hop', tick)
  if (reaction === 'watch') return [0, 1, 2, 0, 0, 1]

  return quiet(actor, tick + offset * 7)
}

const clamp = (n) => Math.min(1, Math.max(0, n))
const cache = new WeakMap()

const bend = (frame, [, lean = 0, breath = 0, tail = 0, hop = 0, flick = 0]) => {
  const { rows, x, y, hat, eye, neck } = frame
  const lift = Math.min(hop, y)
  const rise = Math.min(breath, y - lift)
  const width = Math.max(...rows.map((row) => row.length))
  const side = Math.max(-x, Math.min(44 - x - width, lean))
  const top = Math.max(0, y - lift - Math.max(0, rise) - Math.abs(tail) - Math.abs(flick))
  const bottom = Math.min(43, y + rows.length - 1 - lift + Math.max(0, -rise, -tail))
  const output = []

  for (let b = top; b <= bottom; b += 1) {
    const chest = clamp((38 - b - lift) / 10)
    const v = b + lift + Math.round(rise * chest)
    const dx = Math.round(side * chest)
    let line = ''
    for (let a = Math.min(x, x + side); a < x + width + Math.max(side, 0); a += 1) {
      const col = a - dx
      const sweep = clamp((hat[0] - col - 9) / 7) * clamp((37 - v) / 7)
      const ear = clamp((eye[1] - v - 4) / 6) * clamp((Math.abs(col - hat[0]) - 3) / 4)
      const row = v + Math.round(tail * sweep + flick * ear)

      line += rows[row - y]?.[col - x] ?? '.'
    }
    output.push(line)
  }

  return {
    ...frame, x: Math.min(x, x + side), y: top, rows: output,
    hat: [hat[0] + side, hat[1] - lift - rise],
    eye: [eye[0] + side, eye[1] - lift - rise, eye[2], eye[3]],
    neck: [neck[0] + side, neck[1] + side, neck[2] - lift - rise],
    shadow: Math.max(0, frame.shadow - lift)
  }
}

// The smaller faces have different eye lines. Stamp the lids before adding glasses.
const blinking = ({ kind, frames }) => {
  const frame = frames[0]
  const [dx, dy, mask] = lids[kind]
  const x = frame.eye[0] + dx - frame.x
  const y = frame.eye[1] + dy - frame.y
  const rows = [...frame.rows]
  mask.forEach((line, i) => {
    const row = [...rows[y + i]]
    for (const [j, ink] of [...line].entries()) {
      if (ink !== '.') row[x + j] = ink
    }
    rows[y + i] = row.join('')
  })

  return { ...frame, rows }
}

export const gesturing = (actor, cue) => {
  if (!cue) return actor
  if (!cache.has(actor)) cache.set(actor, new Map())

  const poses = cache.get(actor)
  const key = cue.join(',')
  if (!poses.has(key)) {
    const index = cue[0]
    const base = index < 0 ? blinking(actor) : actor.frames[index] ?? actor.frames[0]
    const frame = cue.length > 1 ? bend(base, cue) : base
    poses.set(key, { ...actor, phase: Math.max(0, index), frames: [frame] })
  }

  return poses.get(key)
}
