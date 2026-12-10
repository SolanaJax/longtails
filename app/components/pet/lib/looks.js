import { clamp } from '@/app/components/pet/lib/colour'
import { MOODS, STAGES } from '@/app/lib/pet/contract'

// How each life stage is drawn. The tail gets longer at every stage.
export const STAGE_LOOKS = {
  egg: { scale: 0.92, tail: 30, tipTurn: 0, tip: 0.8, ears: 0, eyes: 1 },
  baby: { scale: 0.82, tail: 34, tipTurn: 0, tip: 0.8, ears: 0.72, eyes: 1.18 },
  kid: { scale: 0.98, tail: 66, tipTurn: 2.1, tip: 0.9, ears: 0.86, eyes: 1.08 },
  adult: { scale: 1.1, tail: 104, tipTurn: 2.8, tip: 1, ears: 1, eyes: 1 },
  elder: { scale: 1.1, tail: 158, tipTurn: 3.8, tip: 1.08, ears: 1, eyes: 0.96 },
  ghost: { scale: 1.02, tail: 96, tipTurn: 2.4, tip: 0.9, ears: 1, eyes: 1 }
}

// How each mood is drawn. Every row must be readable from across the room.
export const MOOD_LOOKS = {
  ecstatic: {
    eyes: 'joy',
    brows: null,
    mouth: 'grin',
    arms: 'cheer',
    ears: -10,
    squash: 1.05,
    tears: null,
    effect: 'party',
    blush: true
  },
  happy: {
    eyes: 'open',
    brows: null,
    mouth: 'smile',
    arms: 'wave',
    ears: -2,
    squash: 1.02,
    tears: null,
    effect: null,
    blush: true
  },
  calm: {
    eyes: 'calm',
    brows: null,
    mouth: 'soft',
    arms: 'rest',
    ears: 4,
    squash: 1,
    tears: null,
    effect: null,
    blush: true
  },
  worried: {
    eyes: 'small',
    brows: 'worried',
    mouth: 'wobble',
    arms: 'clasp',
    ears: 16,
    squash: 0.98,
    tears: null,
    effect: 'scribble',
    blush: false
  },
  sad: {
    eyes: 'droopy',
    brows: 'sad',
    mouth: 'frown',
    arms: 'hang',
    ears: 32,
    squash: 0.95,
    tears: 'drop',
    effect: null,
    blush: false
  },
  devastated: {
    eyes: 'squeeze',
    brows: 'sad',
    mouth: 'wail',
    arms: 'limp',
    ears: 44,
    squash: 0.91,
    tears: 'fountain',
    effect: 'storm',
    blush: false
  }
}

// Arm angles in degrees away from the body: 0 hangs straight down, 180 points straight up.
export const ARM_POSES = {
  rest: { left: 30, right: 30 },
  wave: { left: 30, right: 145 },
  cheer: { left: 148, right: 148 },
  clasp: { left: -38, right: -38 },
  hang: { left: 10, right: 10 },
  limp: { left: 4, right: 4 },
  hold: { left: 62, right: 30 },
  sleep: { left: 22, right: 22 }
}

const HEALTH_LEVELS = [
  { min: 70, name: 'well', sickness: 0 },
  { min: 40, name: 'meh', sickness: 0.28 },
  { min: 0, name: 'unwell', sickness: 0.55 }
]

export const healthLook = (health) => {
  const value = Number.isFinite(health) ? health : 100

  return HEALTH_LEVELS.find((level) => value >= level.min)
}

export const stageOf = (stage) => (STAGES.includes(stage) ? stage : 'adult')

export const moodOf = (mood) => (MOODS.includes(mood) ? mood : 'calm')

// Energy only changes the motion: how fast and how far the pet moves.
export const tempoOf = (energy) => {
  const value = Number.isFinite(energy) ? clamp(energy, 0, 100) : 50

  return {
    tempo: Math.round((3.2 - value * 0.023) * 100) / 100,
    amp: Math.round((0.45 + value * 0.0095) * 100) / 100
  }
}
