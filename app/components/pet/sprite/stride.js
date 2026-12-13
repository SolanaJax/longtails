import { STRIDES } from '@/app/components/pet/sprite/steps'

const GALLOP = [0, 4, 8, 12, 16, 20, 24, 28, 32]
const BOUND = [0, 0, 2, 8, 16, 25, 30, 32, 32]
const HOPPERS = new Set(['bird', 'bunny', 'plain', 'frog'])
const PACE = {
  penguin: 117, bull: 117, bear: 114, panda: 114, robot: 112, frog: 115,
  cat: 107, dog: 105, fox: 103, bird: 106, monkey: 106, alien: 114, fish: 114
}

export const gaitOf = (kind, stage, speed = 20, fast = false) => {
  const young = stage === 'baby' || stage === 'kid'
  const bound = HOPPERS.has(kind)
  const run = fast && !young
  const tempo = (PACE[kind] ?? 110) - Math.round((speed - 20) / 2)
  const interval = fast ? 100 : Math.min(118, Math.max(102, tempo + (young ? -4 : 0)))
  const walk = young && !bound ? STRIDES.dog : STRIDES[kind]
  const stops = run ? (bound ? BOUND : GALLOP) : walk

  return { interval, stops, bound, action: run ? 'run' : 'walk' }
}

// Keep the planted pauses. Only shorten the last bound when the landing is near.
export const groundAt = ({ stops, bound }, frame, length = Infinity) => {
  const stride = stops[8]
  const start = Math.floor(frame / 8) * stride
  const advance = stops[frame % 8]
  const room = length - start
  if (room <= 0) return length
  if (bound && room < stride) return start + Math.round(advance * room / stride)

  return Math.min(length, start + advance)
}

export const crossing = (gait, length) => {
  if (!gait.stops?.[8]) return { ...gait, length: 0, duration: 0 }

  let frames = 0
  while (groundAt(gait, frames, length) < length) frames += 1
  if (gait.bound) frames = Math.ceil(frames / 8) * 8

  return { ...gait, length, duration: frames * gait.interval }
}

export const poseAt = (trip, elapsed) => {
  const frame = Math.floor(elapsed / trip.interval)

  return { frame: frame % 8, cells: groundAt(trip, frame, trip.length) }
}
