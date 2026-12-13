const STEADY = [0, 2, 4, 6, 8, 10, 12, 14, 16]
const QUICK = [0, 3, 6, 9, 12, 15, 18, 21, 24]
const BOUND = [0, 0, 1, 5, 11, 17, 21, 23, 24]
const LEAP = [0, 0, 0, 3, 10, 19, 25, 28, 28]
const SPRING = [0, 1, 4, 8, 13, 17, 19, 21, 22]
const HOP = [0, 0, 2, 6, 11, 15, 18, 20, 22]
const STILL = [0, 0, 0, 0, 0, 0, 0, 0, 0]

export const STRIDES = {
  dog: STEADY,
  cat: STEADY,
  bunny: BOUND,
  frog: LEAP,
  penguin: STEADY,
  robot: QUICK,
  plain: SPRING,
  bear: STEADY,
  panda: STEADY,
  monkey: STEADY,
  bird: HOP,
  fish: STEADY,
  pig: STEADY,
  fox: STEADY,
  dragon: STEADY,
  bull: STEADY,
  alien: STEADY,
  egg: STILL,
  ghost: STILL
}

export const RUNNERS = Object.keys(STRIDES).filter((kind) => STRIDES[kind] !== STILL)

const IDLE = [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 0, 0, 3, 3, 0, 0, 1, 1, 1, 1, 0, 0, 0]
const HAPPY = [0, 0, 1, 2, 2, 3, 0, 0, 0, 0]

export const frameAt = (action, tick, offset) => {
  const local = tick + offset

  if (action === 'rest') return IDLE[local % IDLE.length]
  if (action === 'kid') return Math.floor(local / 4) % 2
  if (action === 'sleep') return Math.floor(local / 9) % 2
  if (action === 'happy') return HAPPY[local % HAPPY.length]
  if (action === 'pat') return Math.floor(tick / 2) % 2
  if (action === 'chew') return tick % 2

  return tick % 8
}

export const actionOf = (pose, { travel, action }) => {
  if (pose.ghost || pose.stage === 'egg') return 'rest'
  if (action === 'turn') return 'turn'
  if (travel || action === 'walk') {
    if (pose.stage === 'kid') return 'skip'

    return pose.stage === 'baby' ? 'toddle' : 'walk'
  }
  if (action) return action
  if (pose.eating) return 'chew'
  if (pose.reacting) return 'pat'
  if (pose.asleep) return 'sleep'
  if (pose.sulking) return 'sulk'
  if (pose.face.green) return 'sick'
  if (pose.health.name === 'unwell') return 'unwell'
  if (pose.stage === 'kid' || pose.stage === 'baby') return pose.stage

  return pose.mood === 'calm' ? 'rest' : pose.mood
}
