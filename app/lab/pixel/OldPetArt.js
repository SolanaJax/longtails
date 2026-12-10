import { anatomyOf, VIEW } from '@/app/components/pet/lib/anatomy'
import { mixHex } from '@/app/components/pet/lib/colour'
import { genomeOf, paletteFor } from '@/app/components/pet/lib/genome'
import { ghostPath, grow } from '@/app/components/pet/lib/geometry'
import { STAGE_LOOKS, tempoOf } from '@/app/components/pet/lib/looks'
import { poseOf } from '@/app/components/pet/lib/pose'
import { hashString } from '@/app/components/pet/lib/random'
import { QueasyFade } from '@/app/components/pet/parts/Appetite'
import { BodyClip } from '@/app/components/pet/parts/Body'
import { TagClip } from '@/app/components/pet/parts/Collar'
import { EyeClip } from '@/app/components/pet/parts/Eyes'
import { headItemRoom } from '@/app/components/pet/parts/Items'
import { Pivot } from '@/app/components/pet/parts/Pivot'
import { snoutOf, THIRD_EYE } from '@/app/components/pet/parts/Snout'
import { Eating, FloorBowl, FloorGift } from '@/app/components/pet/props/Feeding'
import { Friends } from '@/app/components/pet/props/Friends'
import { Suitcase, Weight } from '@/app/components/pet/props/Things'
import {
  Halo,
  Hearts,
  Hmph,
  Party,
  Shadow,
  Scribble,
  Storm,
  Zzz
} from '@/app/components/pet/props/Weather'
import { Back } from '@/app/components/pet/views/Back'
import { EGG_EYE_R, Egg } from '@/app/components/pet/views/Egg'
import { Front } from '@/app/components/pet/views/Front'

const EGG_SHAPE = { rx: 45, ry: 58, top: 0.42, bottom: 0.68, sideY: 14 }
const SICK_TINT = '#a3ad8c'
const PALE = '#f3eee6'
const GHOST_HOVER = 8

// Small pets are framed a little tighter, so a list row shows more pet and less air.
const FULL_FRAME = `0 0 ${ VIEW } ${ VIEW }`
const TIGHT_FRAME = '10 14 182 182'
const EGG_CAP_ROOM = 24

const EFFECTS = {
  party: Party,
  storm: Storm,
  scribble: Scribble
}

// Poor health greys the body towards a sickly green. A thin pet is paler. A pet too sick to eat
// is always at least a little green.
const QUEASY_TINT = 0.3

const tintColours = (colours, { sickness, thin }) => {
  const tint = (hex) => mixHex(mixHex(hex, SICK_TINT, sickness), PALE, thin ? 0.35 : 0)

  return {
    ...colours,
    body: tint(colours.body),
    shade: tint(colours.shade),
    belly: tint(colours.belly)
  }
}

const ghostColours = (colours) => ({
  ...colours,
  body: '#eef2ff',
  shade: '#d7def4',
  belly: '#f8faff',
  outline: '#8a97c0',
  accent: mixHex(colours.accent, '#ffffff', 0.55),
  accentDark: mixHex(colours.accentDark, '#ffffff', 0.35),
  collar: '#c2cae2',
  iris: '#5b6690'
})

const coloursFor = (genome, pose) => {
  if (pose.ghost) return ghostColours(genome.colours)

  return tintColours(genome.colours, {
    sickness: pose.face.green ? Math.max(pose.health.sickness, QUEASY_TINT) : pose.health.sickness,
    thin: pose.has('thin')
  })
}

// A species can move the eyes (a frog's sit on top) and drop the mouth to make room for a
// muzzle or a snout.
const speciesAnatomy = (anatomy, genome) => {
  const eyes = genome.look?.eyes
  const drop = snoutOf(genome.species)?.drop ?? 0
  const mouthSize = grow(anatomy.scale, 0.6) * anatomy.face
  const eyeY = eyes
    ? anatomy.eyeY - eyes.lift * (anatomy.eyeY - anatomy.headTop)
    : anatomy.eyeY

  return {
    ...anatomy,
    eyeY,
    eyeGap: anatomy.eyeGap * (eyes?.gap ?? 1),
    eyeR: anatomy.eyeR * (eyes?.size ?? 1),
    mouthY: anatomy.mouthY + drop * mouthSize,
    headTop: anatomy.headTop - headItemRoom(genome) * anatomy.scale
  }
}

// A pet that is no animal in particular wears its logo big on its chest, over the collar, so
// the logo carries the look.
const BADGE = { size: 1.75, inner: 0.84, drop: 0.5 }

const withBadge = (anatomy, genome) => {
  if (genome.species) return anatomy

  const tagR = anatomy.tagR * BADGE.size

  return {
    ...anatomy,
    tagR,
    tagInner: BADGE.inner,
    tagY: anatomy.collarY + tagR * BADGE.drop
  }
}

const anatomyFor = ({ genome, pose, stageLook, size }) => {
  const egg = pose.stage === 'egg'

  const anatomy = anatomyOf({
    genome: egg ? { ...genome, shape: EGG_SHAPE } : genome,
    stageLook,
    moodLook: egg ? { ...pose.moodLook, squash: 1 } : pose.moodLook,
    conditions: pose.conditions,
    size,
    lift: pose.ghost ? GHOST_HOVER : 0
  })

  // The egg's lifted shell cap sits above the egg itself, so signs float a little higher.
  const shaped = egg
    ? { ...anatomy, headTop: anatomy.headTop - EGG_CAP_ROOM - headItemRoom(genome) }
    : speciesAnatomy(anatomy, genome)

  return withBadge(shaped, genome)
}

const idsFor = (anatomy, path) => {
  const key = (...parts) => hashString(parts.join('|')).toString(36)

  return {
    body: `lt-body-${ key(path) }`,
    tag: `lt-tag-${ key(anatomy.body.cx, anatomy.collarY, anatomy.tagR) }`,
    eye: `lt-eye-${ key(anatomy.eyeR) }`,
    thirdEye: `lt-eye-${ key(anatomy.eyeR * THIRD_EYE) }`,
    queasy: 'lt-queasy',
    eggEye: `lt-egg-eye-${ key(EGG_EYE_R) }`
  }
}

const classesFor = (pose, size) => [
  'lt-pet',
  `lt-${ pose.stage }`,
  `lt-mood-${ pose.mood }`,
  ...pose.conditions.map((condition) => `lt-is-${ condition }`),
  pose.sulking && 'lt-sulking',
  pose.reacting && 'lt-reacting',
  pose.appetite !== 'none' && `lt-appetite-${ pose.appetite }`,
  pose.eating && `lt-eating lt-meal-${ pose.eating.size }`,
  size < 100 && 'lt-small'
].filter(Boolean).join(' ')

const labelFor = (pet, pose) => {
  const name = pet.name || pet.symbol || 'This pet'

  if (pose.ghost) return `${ name } is a ghost`

  return `${ name } is ${ pose.mood }`
}

// While it eats, the whole pet chomps and then hops. The key restarts it on every feed.
const Munch = ({ art, pose, children }) => {
  if (!pose.eating) return children

  const { body, ground } = art.anatomy

  return (
    <Pivot key={pose.eating.key} x={body.cx} y={ground} className='lt-munch'>
      {children}
      <Eating art={art} meal={pose.eating} />
    </Pivot>
  )
}

const PetView = ({ art, pose, pet }) => {
  if (pose.stage === 'egg') return <Egg art={art} pose={pose} pet={pet} />
  if (pose.sulking) return <Back art={art} />

  return <Front art={art} pose={pose} pet={pet} />
}

/**
 * The vector pet as it was before the pixel look, kept in the lab for a side by side. A pure
 * function of its props: no state, no effects, no randomness beyond the seed, so it can be
 * rendered on the server or to a still image.
 * @param {Object} props
 * @param {import('@/app/lib/pet/contract').PetState} props.state
 * @param {number} [props.size] Pixels, 56 to 320
 * @param {boolean} [props.sulking]
 * @param {boolean} [props.reacting] Showing the happy reaction to being petted
 * @param {number} [props.reactionKey] Changes on every pat, to restart the hearts
 * @param {{ size: 'crumb'|'snack'|'meal', key: number|string }|null} [props.meal] Plays the
 *   eating animation once, bigger for a bigger meal (crumb $1, snack $5, meal $20). A new key
 *   plays it again. While set, the pet keeps the "just ate" face, which is also what a still
 *   image or reduced motion shows. Ghosts and eggs ignore it
 * @param {boolean} [props.gift] A wrapped present on the floor next to it (time to take some
 *   profit). Ghosts never have one
 */
export const OldPetArt = ({
  state,
  size = 160,
  sulking = false,
  reacting = false,
  reactionKey = 0,
  meal = null,
  gift = false
}) => {
  const pet = state || {}
  const pose = poseOf({ state: pet, sulking, reacting, meal, gift })
  const genome = genomeOf(pet.seed ?? pet.address ?? 0, paletteFor(pet), pet.kind)
  const stageLook = STAGE_LOOKS[pose.stage]
  const anatomy = anatomyFor({ genome, pose, stageLook, size })
  const path = pose.ghost ? ghostPath(anatomy.body) : anatomy.bodyPath
  const ids = idsFor(anatomy, path)
  const colours = coloursFor(genome, pose)
  const art = { anatomy, genome, colours, stageLook, stroke: anatomy.stroke, ids, path }
  const Effect = EFFECTS[pose.effect]
  const { tempo, amp } = tempoOf(pet.energy)

  const style = {
    '--lt-tempo': `${ tempo }s`,
    '--lt-amp': amp,
    '--lt-delay': `-${ genome.delay }s`
  }

  return (
    <svg
      viewBox={size < 100 ? TIGHT_FRAME : FULL_FRAME}
      width={size}
      height={size}
      className={classesFor(pose, size)}
      style={style}
      role='img'
      aria-label={labelFor(pet, pose)}
    >
      <defs>
        <BodyClip id={ids.body} path={path} />
        <TagClip id={ids.tag} anatomy={anatomy} />
        <EyeClip id={ids.eye} r={anatomy.eyeR} />
        <EyeClip id={ids.eggEye} r={EGG_EYE_R} />
        {genome.species === 'alien' && <EyeClip id={ids.thirdEye} r={anatomy.eyeR * THIRD_EYE} />}
        {pose.face.green && <QueasyFade id={ids.queasy} />}
      </defs>
      <Shadow art={art} faint={pose.ghost} />
      {pose.has('packing') && <Suitcase art={art} />}
      {pose.has('stuck') && <Weight art={art} />}
      <g className='lt-jitter'>
        <Pivot x={anatomy.body.cx} y={anatomy.ground} className='lt-root'>
          <Munch art={art} pose={pose}>
            <PetView art={art} pose={pose} pet={pet} />
          </Munch>
          {pose.ghost && <Halo art={art} />}
        </Pivot>
        {Effect && <Effect art={art} />}
        {pose.asleep && <Zzz art={art} />}
        {pose.sulking && <Hmph art={art} />}
      </g>
      <FloorBowl art={art} pose={pose} />
      <FloorGift art={art} pose={pose} />
      {pose.has('crowd') && (
        <Friends art={art} packing={pose.has('packing')} taken={pose.floor.taken} />
      )}
      {pose.reacting && <Hearts key={reactionKey} art={art} count={pose.sulking ? 1 : 3} />}
    </svg>
  )
}
