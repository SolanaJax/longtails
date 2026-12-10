import { CONDITIONS } from '@/app/lib/pet/contract'
import { appetiteOf, floorOf, mealOf } from '@/app/components/pet/lib/appetite'
import { ARM_POSES, MOOD_LOOKS, healthLook, moodOf, stageOf } from '@/app/components/pet/lib/looks'

// Turns a PetState (plus sulking, the petting reaction, a meal and a gift) into what to draw.

const KNOWN_CONDITIONS = Object.keys(CONDITIONS)

const isKnown = (condition) => KNOWN_CONDITIONS.includes(condition)

const POSITIVE_MOODS = ['ecstatic', 'happy', 'calm']

const GHOST_LOOK = {
  eyes: 'closed',
  brows: null,
  mouth: 'soft',
  arms: 'ghost',
  ears: 12,
  squash: 1,
  tears: null,
  effect: null,
  blush: true
}

const GHOST_ARMS = { left: 52, right: 52 }

const OPEN_EYES = ['open', 'small', 'droopy', 'calm']

// Sad eyes always get a drooping lid. Poor health adds a tired lid to any open eye. Calm eyes
// are a little relaxed.
const lidOf = (eyes, unwell) => {
  if (eyes === 'droopy') return unwell ? 'heavy' : 'droopy'
  if (unwell && OPEN_EYES.includes(eyes)) return 'tired'
  if (eyes === 'calm') return 'relaxed'

  return null
}

const sleepMouthOf = (mood) => (POSITIVE_MOODS.includes(mood) ? 'oh' : 'frown')

// Hungry is good news here (a healthy dip), so it takes over the face: bright eyes on the bowl,
// a licked lip and a little drool, never worried brows or tears. Asleep, it dreams of food.
const hungryFace = (face, { asleep, bowlSide }) => ({
  ...face,
  eyes: asleep ? 'closed' : 'open',
  gaze: asleep ? null : { x: bowlSide === 'left' ? -0.22 : 0.22, y: 0.12 },
  sparkle: !asleep,
  brows: null,
  mouth: 'lick',
  side: bowlSide,
  tears: null,
  drool: true,
  blush: true
})

// Off its food: the mood's eyes and brows stay, a thermometer takes the mouth, an ice pack
// takes the plaster's place and the cheeks go green.
const sickFace = (face, { bowlSide }) => ({
  ...face,
  mouth: 'thermometer',
  side: bowlSide,
  tears: null,
  icePack: true,
  green: true,
  blush: false
})

const fullFace = (face) => ({ ...face, blush: true })

// Just ate: blissful eyes and a lick of the lips, whatever the market is doing.
const eatingFace = (face) => ({
  ...face,
  eyes: 'joy',
  gaze: null,
  brows: null,
  mouth: 'yum',
  tears: null,
  blush: true
})

const APPETITE_FACES = {
  hungry: hungryFace,
  sick: sickFace,
  full: fullFace
}

const appetiteFace = (face, { appetite, eating, asleep, bowlSide }) => {
  if (eating) return eatingFace(face)

  const change = APPETITE_FACES[appetite]

  return change
    ? change(face, { asleep, bowlSide })
    : face
}

const faceOf = ({ moodLook, mood, asleep, reacting, health, stage, feeding }) => {
  const base = {
    eyes: moodLook.eyes,
    brows: moodLook.brows,
    mouth: moodLook.mouth,
    tears: moodLook.tears,
    blush: moodLook.blush
  }

  const petted = reacting
    ? { ...base, eyes: 'joy', mouth: 'smile', brows: null, tears: null, blush: true }
    : base

  const sleepy = asleep && !reacting && !feeding.eating
    ? { ...petted, eyes: 'closed', mouth: sleepMouthOf(mood), tears: null }
    : petted

  // Being petted wins over hunger and a full belly; a meal wins over everything.
  const fed = reacting && !feeding.eating
    ? sleepy
    : appetiteFace(sleepy, { ...feeding, asleep: asleep && !feeding.eating })

  const unwell = health.name === 'unwell'

  return {
    ...fed,
    lid: lidOf(fed.eyes, unwell),
    watery: fed.eyes === 'droopy',
    bags: health.name !== 'well' && stage !== 'ghost',
    sick: unwell || Boolean(fed.green),
    blush: fed.blush && !unwell,
    plaster: unwell && !fed.icePack,
    elder: stage === 'elder'
  }
}

const armNameOf = ({ moodLook, asleep, reacting }) => {
  if (reacting) return 'cheer'
  if (asleep) return 'sleep'

  return moodLook.arms
}

// Full: one paw pats the round belly. Sick: the paw nearest the bowl pushes it away.
const FEEDING_ARMS = {
  full: () => ({ right: -58 }),
  sick: (bowlSide) => (bowlSide === 'left' ? { left: 66 } : { right: 66 })
}

const armsOf = ({ moodLook, asleep, reacting, news, feeding }) => {
  const pose = ARM_POSES[armNameOf({ moodLook, asleep, reacting })] || ARM_POSES.rest
  const held = news ? { ...pose, left: ARM_POSES.hold.left } : pose
  const change = feeding.eating ? null : FEEDING_ARMS[feeding.appetite]

  return change
    ? { ...held, ...change(feeding.bowlSide) }
    : held
}

const droopOf = ({ moodLook, asleep, reacting }) => {
  if (reacting) return -8
  if (asleep) return 20

  return moodLook.ears
}

// A hungry pet is not worried about the market, it is thinking about food.
const effectOf = ({ moodLook, asleep, appetite }) => {
  if (asleep && moodLook.effect === 'party') return null
  if (appetite === 'hungry' && moodLook.effect === 'scribble') return null

  return moodLook.effect
}

// A round, full belly: a little wider and a little lower.
const FULL_SQUASH = 0.92

const squashOf = ({ moodLook, asleep, round }) => {
  const sleepy = asleep ? Math.min(moodLook.squash, 0.97) : moodLook.squash

  return round ? sleepy * FULL_SQUASH : sleepy
}

/**
 * @param {Object} options
 * @param {Object} options.state PetState
 * @param {boolean} [options.sulking]
 * @param {boolean} [options.reacting]
 * @param {{ size: string, key: number }|null} [options.meal]
 * @param {boolean} [options.gift]
 */
export const poseOf = ({ state, sulking = false, reacting = false, meal = null, gift = false }) => {
  const {
    stage: rawStage,
    mood: rawMood,
    conditions: rawConditions,
    health: rawHealth
  } = state ?? {}

  const stage = stageOf(rawStage)
  const ghost = stage === 'ghost'
  const mood = ghost ? 'calm' : moodOf(rawMood)
  const conditions = ghost ? [] : (rawConditions || []).filter(isKnown)
  const has = (condition) => conditions.includes(condition)
  const asleep = has('asleep')
  const moodLook = ghost ? GHOST_LOOK : MOOD_LOOKS[mood]
  const health = healthLook(ghost ? 100 : rawHealth)
  const eating = mealOf(meal, stage)
  const appetite = appetiteOf(state)
  const showsBowl = !eating && (appetite === 'hungry' || appetite === 'sick')

  const floor = floorOf({
    suitcase: has('packing'),
    bowl: showsBowl,
    gift: Boolean(gift) && !ghost
  })

  const feeding = { appetite, eating, bowlSide: floor.bowl?.side ?? 'right' }
  const fullBelly = !eating && appetite === 'full'
  const round = fullBelly || eating?.size === 'meal'

  return {
    stage,
    mood,
    ghost,
    conditions,
    has,
    asleep,
    health,
    sulking: Boolean(sulking) && !eating,
    reacting: Boolean(reacting),
    appetite,
    eating,
    floor,
    round,
    moodLook: { ...moodLook, squash: squashOf({ moodLook, asleep, round }) },
    face: faceOf({ moodLook, mood, asleep, reacting, health, stage, feeding }),
    arms: ghost ? GHOST_ARMS : armsOf({ moodLook, asleep, reacting, news: has('news'), feeding }),
    droop: droopOf({ moodLook, asleep, reacting }),
    effect: ghost ? null : effectOf({ moodLook, asleep, appetite: feeding.appetite })
  }
}
