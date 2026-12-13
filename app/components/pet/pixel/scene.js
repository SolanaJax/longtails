import { bodyOf, bodySizeOf, feetOf, markingOf, shadingOf } from '@/app/components/pet/pixel/body'
import {
  bagsOf,
  blushOf,
  browsOf,
  droolOf,
  eyesOf,
  fountainOf,
  mouthFrameOf,
  mouthOf,
  sweatOf,
  tearOf,
  thermometerOf,
  wateryOf
} from '@/app/components/pet/pixel/face'
import {
  artOf,
  boundsOf,
  flatten,
  flipped,
  has as hasSpot,
  outlined,
  shifted,
  spotsOf,
  toned
} from '@/app/components/pet/pixel/grid'
import {
  ballOf,
  bowlOf,
  chinCrumbsOf,
  cloudOf,
  coinOf,
  confettiOf,
  crownOf,
  foodOf,
  friendOf,
  giftOf,
  giftTwinklesOf,
  glassesOf,
  haloOf,
  hatOf,
  heartOf,
  icePackOf,
  leashOf,
  onFloor,
  paperOf,
  plasterOf,
  puffOf,
  rainOf,
  scribbleOf,
  shadowOf,
  shiverOf,
  sparkleOf,
  suitcaseOf,
  thoughtOf,
  zOf,
  ZZZ
} from '@/app/components/pet/pixel/props'
import { faceKindOf } from '@/app/components/pet/pixel/features'
import { CLASSIC } from '@/app/components/pet/pixel/scale'
import { earsOf, tailOf } from '@/app/components/pet/pixel/species'
import { neckOf, wearOf } from '@/app/components/pet/pixel/wear'
import { HEAD_WEARS } from '@/app/components/pet/wear'

// Everything in one pet picture, as layers of grid cells. A layer that moves (a blink, a wag, a
// falling tear) is its own layer; everything that stands still is merged into as few layers as
// possible, so a pet costs a few dozen nodes however many pixels it has.
//
// The scene is SCENE by SCENE grid pixels. The pet stands on GROUND with its middle column on
// MIDDLE; the bowl and the gift stand on the floor either side of it. These pets are on the
// classic grid; the hand-drawn hero pets are in pet/hero.

export const { GROUND, MIDDLE, SCENE } = CLASSIC

// With something on the floor on one side only, the pet steps this far the other way.
const MAKE_ROOM = 1

// A thin pet is this much narrower.
const THIN = 2

// Packing, it steps its right foot out this far towards the edge.
const STEP = 1

const BOWL_BY_APPETITE = { hungry: 'empty', sick: 'full' }

// --- The face's anchors ---------------------------------------------------------------------

const eyeGapOf = (stage, look) => {
  if (stage === 'baby') return 2

  return look.wideEyes ? 4 : 3
}

const anchorsOf = ({ body, species, stage, look }) => {
  const rows = body.halves.length
  const gap = eyeGapOf(stage, look)
  const eyeX = body.middle - gap - 1

  const face = faceKindOf(species.face)

  const eyeY = face.eyesHigh
    ? body.top - 2
    : body.top + Math.round(rows * 0.4)

  return {
    middle: body.middle,
    eyeX,
    eyeY,
    noseY: face.nose(eyeY),
    mouthY: face.mouth(eyeY),
    armY: eyeY + 4
  }
}

// --- Paws -----------------------------------------------------------------------------------

const PAW = [[0, 0], [1, 0], [0, 1], [1, 1]]

const pawAt = (x, y, tone = 'body') => PAW.map(([dx, dy]) => [x + dx, y + dy, tone])

// Arm angles from the pose (0 hangs down, 180 points up, below 0 crosses in front) turned into
// where a little paw sits, drawn for the left side.
const leftPawOf = (angle, { body, anchors }) => {
  const { armY, middle } = anchors

  if (angle < -45) return pawAt(middle - 3, armY + 3)
  if (angle < 0) return pawAt(middle - 3, armY + 2)
  if (angle <= 40) return pawAt(body.leftAt(armY + 2) - 1, armY + 2)
  if (angle <= 110) return pawAt(body.leftAt(armY) - 2, armY)

  return pawAt(body.leftAt(armY - 4) - 2, armY - 5)
}

// Packing: the right paw reaches out to the suitcase's handle, with a short arm to it.
const handPawOf = ({ body, suitcase }) => {
  const { left, top } = boundsOf(suitcase)
  const x = left + 2
  const y = top - 2

  const arm = [y, y + 1].flatMap((row) => {
    const from = body.rightAt(row) + 1

    return Array.from({ length: Math.max(0, x - from) }, (_, index) => [from + index, row, 'body'])
  })

  return [...arm, ...pawAt(x, y)]
}

const pawsOf = (arms, context) => {
  const { middle } = context.anchors
  const tone = context.look.look.paws ?? 'body'
  const left = toned(leftPawOf(arms.left, context), tone)
  const reached = context.suitcase ? handPawOf(context) : null
  const right = toned(reached ?? flipped(leftPawOf(arms.right, context), middle), tone)

  return { left: outlined(left), right: outlined(right) }
}

// A waving paw moves out and back in two frames.
const wavedOf = (paw) => shifted(paw, 1, -1)

// --- Tones ----------------------------------------------------------------------------------

const accentTonesOf = (paletteOf, accent) => {
  const tones = paletteOf(accent)

  return {
    accentLight: tones.light,
    accent: tones.body,
    accentShade: tones.shade
  }
}

/**
 * Every tone name a layer may use, as hex.
 * @param {Object} options
 * @param {Object} options.bodyTones From tone.js
 * @param {Object} options.shared SHARED from tone.js
 * @param {Object} options.accentTones
 */
export const tonesOf = ({ bodyTones, shared, accentTones }) => ({
  ...shared,
  ...accentTones,
  ...bodyTones
})

export { accentTonesOf }

// --- Building the scene ---------------------------------------------------------------------

const sizeOf = ({ pose, look }) => {
  const stage = pose.ghost ? 'ghost' : pose.stage
  const size = bodySizeOf({ stage, shape: look.shape, full: pose.round, extra: look.look.extra })

  return pose.has('thin')
    ? { ...size, width: size.width - THIN }
    : size
}

// Which sides of the floor have something on them: the bowl, the gift, the suitcase, the ball
// and chain.
const floorSidesOf = (pose) => {
  const { bowl, gift } = pose.floor

  return [
    bowl?.side,
    gift?.side,
    pose.has('packing') && 'right',
    pose.has('stuck') && 'left'
  ].filter(Boolean)
}

const middleOf = (pose) => {
  const sides = new Set(floorSidesOf(pose))
  if (sides.size !== 1) return MIDDLE

  return sides.has('right')
    ? MIDDLE - MAKE_ROOM
    : MIDDLE + MAKE_ROOM
}

// A ghost has no feet: its hem waves in two frames.
const hemOf = (body, frame) => {
  const isHemGap = ([x, y]) => y === body.bottom && (x + frame) % 2 === 0
  const isKept = (cell) => !isHemGap(cell)

  return body.cells.filter(isKept)
}

const patchOf = (anchors) => {
  const { middle, eyeX, eyeY } = anchors
  const rightEye = 2 * middle - eyeX - 1
  const rows = [-1, 0, 1, 2]

  return rows.flatMap((dy) => {
    const inset = dy === -1 || dy === 2 ? 1 : 0

    return Array.from({ length: 4 - inset * 2 }, (_, index) => {
      return [rightEye - 1 + inset + index, eyeY + dy, 'deep']
    })
  })
}

// A pet with no animal flies its logo like a flag from the tip of its long tail, up by its
// head and clear of its face. Without a logo picture the coin shows the symbol's first letter.
const COIN = 11

const coinPlaceOf = ({ parts, look }) => {
  const { tipX, tipY } = parts.tail
  const size = look.logo?.size ?? COIN

  return { left: Math.max(1, tipX - 3), top: Math.max(1, tipY - size), size }
}

const mouthSetOf = (species) => faceKindOf(species.face).mouths

// On a dark face (a robot's screen) the eyes, brows and mouth glow instead of being ink.
const DARK_TONES = ['ink', 'line']

const glowing = (cells, look) => {
  const { glow } = faceKindOf(look.look.face)
  if (!glow || !cells) return cells

  return cells.map(([x, y, tone]) => [x, y, DARK_TONES.includes(tone) ? glow : tone])
}

const bodyPartsOf = ({ pose, look, body, anchors }) => {
  const species = look.look
  const stage = pose.ghost ? 'ghost' : pose.stage
  const ears = earsOf(look.ears, body, anchors)
  const feet = pose.ghost ? [] : feetOf(body, {
    width: species.feet?.width ?? 3,
    tone: look.marking === 'socks' ? 'light' : species.feet?.tone ?? 'shade'
  })

  const tail = tailOf({ kind: species.tail, stage, body, eyeY: anchors.eyeY })
  const isRightFoot = ([x]) => x > body.middle

  const stepping = pose.has('packing')
    ? feet.map((cell) => (isRightFoot(cell) ? shifted([cell], STEP, 0)[0] : cell))
    : feet

  return { ears, feet: stepping, tail }
}

// Off its food, it is green round the gills: a green wash on its cheeks, under each eye. The
// rest of it keeps its own colour, only duller (see tone.js).
const QUEASY = [
  'gggg',
  'gggg',
  '.GG.'
]

const queasyOf = ({ middle, eyeX, eyeY }) => {
  const cheek = artOf(QUEASY, { g: 'queasy', G: 'queasyDeep' }, eyeX - 1, eyeY + 2)

  return [...cheek, ...flipped(cheek, middle)]
}

const faceStillOf = ({ pose, look, body, anchors }) => {
  const species = look.look
  const { face } = pose

  return [
    ...(look.marking === 'patch' ? patchOf(anchors) : []),
    ...faceKindOf(species.face).paint(anchors, body),
    ...(face.blush ? blushOf(anchors) : []),
    ...(face.bags ? bagsOf(anchors) : []),
    ...(face.green ? queasyOf(anchors) : []),
    ...(face.watery ? wateryOf(anchors) : []),
    ...glowing(browsOf(face, anchors), look)
  ]
}

// The pet itself, minus the moving bits: body, ears, feet, markings and the still face.
const stillPetOf = (context) => {
  const { pose, look, body, parts, anchors } = context
  const bodyCells = pose.ghost ? hemOf(body, 0) : body.cells
  const shaded = { ...body, cells: bodyCells }

  return [
    ...outlined(parts.feet),
    ...outlined(bodyCells),
    ...shadingOf(shaded),
    ...markingOf(body, look.marking),
    ...faceStillOf({ pose, look, body, anchors }),
    ...(parts.ears.front ? outlined(parts.ears.front) : []),
    ...(parts.ears.bare ?? [])
  ]
}

// Eyes on top of the head (a frog's) stand up in front of what it wears on its head: a hat or
// a crown goes behind them, so it never covers them. The glasses and the shades go over them.
const OVER_EYES = ['shades']

const eyeBumpsOf = (still, body) => spotsOf(still.filter(([, y]) => y < body.top))

const behindEyes = (cells, eyes) => {
  if (!eyes) return cells

  const isClear = ([x, y]) => !hasSpot(eyes, x, y)

  return flatten(cells).filter(isClear)
}

// Hat or crown on top (a crown wins), glasses over the eyes. A look the pet wears (pixel/wear.js)
// replaces them.
const headItemsOf = ({ look, body, anchors, pose, headTop, still }) => {
  if (pose.ghost) return []

  const has = (item) => look.items.includes(item)
  const { eyesHigh = false } = faceKindOf(look.look.face)
  const top = eyesHigh ? anchors.eyeY - 1 : body.top
  const middle = body.middle
  const crown = has('crown')
  const eyes = eyesHigh ? eyeBumpsOf(still, body) : null

  if (look.wear) {
    const worn = wearOf(look.wear, { body, anchors, top, middle, headTop, eyesHigh })

    return OVER_EYES.includes(look.wear)
      ? worn
      : behindEyes(worn, eyes)
  }

  const frames = look.look.frames ?? 'ink'
  const hat = has('hat') && !crown ? hatOf({ middle, top: eyesHigh ? top - 1 : top }) : []

  return [
    ...(has('glasses') ? glassesOf(anchors, body, frames) : []),
    ...behindEyes(crown ? crownOf({ middle, top }) : [], eyes),
    ...behindEyes(hat, eyes)
  ]
}

// A look on the head takes the ice pack's place.
const healthBitsOf = ({ pose, look, body, anchors }) => {
  const { face } = pose
  const plasterX = body.middle + 3
  const icePack = face.icePack && !HEAD_WEARS.includes(look.wear)

  return [
    ...(icePack ? icePackOf({ middle: body.middle - 4, top: body.top + 1 }) : []),
    ...(face.plaster ? plasterOf({ x: plasterX, y: body.top + 1 }) : []),
    ...(face.mouth === 'thermometer' ? thermometerOf(anchors, face.side) : [])
  ]
}

const layer = (key, cells, options = {}) => ({ key, cells, ...options })

// The tears, drool and sweat that move on their own.
const wetLayersOf = ({ pose, anchors, body }) => {
  const { face } = pose
  const sweatX = body.rightAt(anchors.eyeY - 2) + 1

  const sweats = pose.mood === 'worried' && !pose.asleep

  return [
    face.tears === 'drop' && layer('tear', tearOf(anchors), { className: 'lt-tear' }),
    face.tears === 'fountain' && layer('fountain-a', fountainOf(anchors, 0), {
      className: 'lt-frame-a lt-fast'
    }),
    face.tears === 'fountain' && layer('fountain-b', fountainOf(anchors, 1), {
      className: 'lt-frame-b lt-fast',
      hidden: true
    }),
    face.drool && layer('drool', droolOf(anchors, face.side), { className: 'lt-drool' }),
    sweats && layer('sweat', sweatOf({ x: sweatX, y: anchors.eyeY - 2 }), {
      className: 'lt-sweat'
    })
  ].filter(Boolean)
}

const mouthLayersOf = ({ pose, look, anchors }) => {
  const { face } = pose
  const options = { set: mouthSetOf(look.look), side: face.side }
  const still = glowing(mouthOf(face.mouth, anchors, options), look)
  const second = pose.eating ? null : glowing(mouthFrameOf(face.mouth, anchors, options), look)
  const chomp = pose.eating ? glowing(mouthOf('oh', anchors, options), look) : null

  return [
    layer('mouth', still, { className: second || chomp ? 'lt-frame-a lt-mouth' : null }),
    second && layer('mouth-b', second, { className: 'lt-frame-b lt-mouth', hidden: true }),
    chomp && layer('chomp', chomp, { className: 'lt-chomp', hidden: true })
  ].filter(Boolean)
}

const eyeLayersOf = ({ pose, look, anchors }) => {
  const { eyes = 'normal' } = faceKindOf(look.look.face)
  const { open, shut } = eyesOf(pose.face, anchors, eyes)

  return [
    layer('eyes', glowing(open, look), { className: shut ? 'lt-blink-open lt-gaze' : null }),
    shut && layer('shut', glowing(shut, look), { className: 'lt-blink-shut', hidden: true })
  ].filter(Boolean)
}

const pawLayersOf = (context) => {
  const { pose } = context
  const paws = pawsOf(pose.arms, context)
  const waving = pose.mood === 'happy' && pose.arms.right > 110 && !pose.reacting

  return [
    layer('paw-left', paws.left),
    layer('paw-right', paws.right, { className: waving ? 'lt-frame-a lt-wave' : null }),
    waving && layer('paw-wave', wavedOf(paws.right), {
      className: 'lt-frame-b lt-wave',
      hidden: true
    })
  ].filter(Boolean)
}

const coinCellsOf = ({ look, coin }) => {
  if (!coin) return []

  return coinOf({
    logo: look.logo,
    size: coin.size,
    colours: look.letterColours,
    symbol: look.symbol,
    left: coin.left,
    top: coin.top
  })
}

// The tail, with the tip or the logo flag on it, wagging in two frames.
const tailLayersOf = (context) => {
  const { parts, pose } = context
  const [still, wag] = parts.tail.frames
  if (still.length === 0) return []

  const wags = !pose.ghost && !pose.asleep && Boolean(wag)
  const flag = coinCellsOf(context)
  const frameA = flatten([...outlined(still), ...flag])

  const frameB = wags
    ? flatten([...outlined(wag), ...shifted(flag, -1, 0)])
    : []


  return [
    layer('tail', frameA, { className: wags ? 'lt-frame-a lt-wag' : null }),
    wags && layer('tail-b', frameB, {
      className: 'lt-frame-b lt-wag',
      hidden: true
    })
  ].filter(Boolean)
}

// --- Signs round the head ---------------------------------------------------------------------

const headTopOf = (cells) => Math.min(...cells.map(([, y]) => y))

const effectLayersOf = ({ pose, body, headTop }) => {
  const overhead = Math.max(0, headTop - 5)
  const side = { x: body.middle + 8, y: Math.max(0, headTop - 1) }

  const effects = {
    party: () => [
      layer('confetti-a', confettiOf({ middle: body.middle, top: body.top + 4 }, 0), {
        className: 'lt-frame-a lt-confetti'
      }),
      layer('confetti-b', confettiOf({ middle: body.middle, top: body.top + 4 }, 1), {
        className: 'lt-frame-b lt-confetti',
        hidden: true
      }),
      layer('sparkles', [
        ...sparkleOf(body.middle - 9, Math.max(1, headTop)),
        ...sparkleOf(body.middle + 10, Math.max(1, headTop + 3))
      ], { className: 'lt-twinkle' })
    ],
    storm: () => [
      layer('cloud', cloudOf({ x: body.middle, y: overhead })),
      layer('rain-a', rainOf({ x: body.middle, y: overhead - 1 }, 0), {
        className: 'lt-frame-a lt-fast'
      }),
      layer('rain-b', rainOf({ x: body.middle, y: overhead - 1 }, 1), {
        className: 'lt-frame-b lt-fast',
        hidden: true
      })
    ],
    scribble: () => [layer('scribble', scribbleOf(side), { className: 'lt-shake' })]
  }

  return effects[pose.effect]?.() ?? []
}

const sleepLayersOf = ({ body, headTop }) => {
  const x = body.middle + 5
  const y = Math.max(7, headTop)

  return [
    layer('z', zOf(ZZZ.big, x, y), { className: 'lt-z' }),
    layer('z-small', zOf(ZZZ.small, x + 5, y - 5), { className: 'lt-z lt-z-late' })
  ]
}

const heartLayersOf = ({ body, headTop, count, reactionKey }) => {
  const spots = [[0, -2], [-8, 2], [8, 1]].slice(0, count)

  return spots.map(([dx, dy], index) => {
    const heart = heartOf(body.middle + dx, Math.max(0, headTop + dy))

    return layer(`heart-${ reactionKey }-${ index }`, heart, {
      className: `lt-heart lt-heart-${ index }`
    })
  })
}

// --- Things on the floor and the conditions ------------------------------------------------

const floorLayersOf = ({ pose, body, suitcase }) => {
  const { bowl, gift } = pose.floor
  const giftCells = gift ? onFloor(giftOf(), gift.side) : []
  const footX = body.middle - Math.max(2, body.halves.at(-1) - 2) - 1
  const level = BOWL_BY_APPETITE[pose.appetite] ?? 'some'

  return [
    bowl && layer('bowl', onFloor(bowlOf({ level }), bowl.side)),
    suitcase && layer('suitcase', suitcase),
    gift && layer('gift', giftCells),
    gift && layer('gift-twinkle', giftTwinklesOf(giftCells), { className: 'lt-twinkle' }),
    pose.has('stuck') && layer('ball', ballOf({ footX, footY: body.bottom + 1 })),
    ...friendLayersOf(pose, { behind: false })
  ].filter(Boolean)
}

// Friends in a crowd: in front on a free side of the floor, behind the pet on a taken one.
const FRIEND_SIDES = ['left', 'right']

const friendLayersOf = (pose, { behind }) => {
  if (!pose.has('crowd')) return []

  const taken = floorSidesOf(pose)
  const isWanted = (side) => taken.includes(side) === behind

  return FRIEND_SIDES.filter(isWanted).map((side) => {
    return layer(`friend-${ side }`, friendOf(side, { behind }), {
      className: side === 'left' ? 'lt-friend' : 'lt-friend lt-friend-late'
    })
  })
}

const backLayersOf = ({ pose }) => friendLayersOf(pose, { behind: true })

// Held or worn for a condition: today's paper, a collar and lead, nervous shivers.
const conditionLayersOf = ({ pose, body, anchors }) => {
  const paperAt = { x: body.leftAt(anchors.armY) - 5, y: anchors.armY - 3 }
  const shiverAt = { body, y: anchors.eyeY + 1 }
  const collarY = Math.min(anchors.mouthY + 3, body.bottom - 2)

  return [
    pose.has('news') && layer('paper', paperOf(paperAt)),
    pose.has('leash') && layer('leash', leashOf({ body, y: collarY })),
    pose.has('nervous') && layer('shiver-a', shiverOf(shiverAt, 0), {
      className: 'lt-frame-a lt-fast'
    }),
    pose.has('nervous') && layer('shiver-b', shiverOf(shiverAt, 1), {
      className: 'lt-frame-b lt-fast',
      hidden: true
    })
  ].filter(Boolean)
}

// --- Eating -----------------------------------------------------------------------------------

// Where each piece of food flies in from, relative to the mouth.
const BITES_FROM = [[10, -7], [-10, -6], [9, -11]]

const CRUMB_TONES = {
  bone: 'bone',
  fish: 'blueLight',
  fly: 'ink',
  honey: 'gold',
  cookie: 'goldDeep',
  bamboo: 'green',
  banana: 'goldLight',
  shrimp: 'orange',
  seeds: 'leatherDeep',
  worm: 'tongue',
  apple: 'cream',
  carrot: 'orange',
  grapes: 'purple',
  chili: 'red',
  hay: 'gold',
  battery: 'goldLight',
  donut: 'tongue',
  treat: 'goldDeep'
}

const flightOf = ([x, y]) => ({
  '--lt-from-x': `${ x }px`,
  '--lt-from-y': `${ y }px`,
  '--lt-mid-x': `${ Math.round(x * 0.6) }px`,
  '--lt-mid-y': `${ Math.round(y * 0.6) - 1 }px`,
  '--lt-near-x': `${ Math.round(x * 0.25) }px`,
  '--lt-near-y': `${ Math.round(y * 0.25) - 1 }px`
})

const eatingLayersOf = ({ pose, look, anchors, body }) => {
  const meal = pose.eating
  if (!meal) return []

  const mouth = { x: anchors.middle, y: anchors.mouthY }
  const food = meal.size === 'treat' ? 'treat' : look.food
  const crumbTone = CRUMB_TONES[food] ?? 'goldDeep'
  const crumbCount = meal.pieces === 1 ? 2 : 3
  const chinAt = { middle: anchors.middle, y: anchors.mouthY + 2 }
  const chin = chinCrumbsOf(chinAt, crumbTone, crumbCount)

  const bites = meal.timeline.bites.map((_, index) => {
    return layer(`bite-${ index }`, foodOf(food, mouth), {
      className: `lt-bite lt-bite-${ index }`,
      hidden: true,
      style: flightOf(BITES_FROM[index])
    })
  })

  const yums = [[-10, 0], [10, -2], [9, 4]].slice(0, meal.pieces)

  return [
    layer('chin', chin, { className: 'lt-chin-crumb' }),
    ...bites,
    layer('yum', yums.flatMap(([dx, dy]) => sparkleOf(body.middle + dx, anchors.eyeY + dy)), {
      className: 'lt-yum'
    })
  ]
}

// Sulking: head turned away from you, a side glance under cross brows, arms folded, a pout.
const SULK_TURN = 2

const sulkingOf = (pose) => ({
  ...pose,
  face: {
    ...pose.face,
    eyes: 'side',
    lid: null,
    sparkle: false,
    gaze: null,
    brows: 'cross',
    mouth: 'frown',
    tears: null,
    drool: false,
    watery: false,
    blush: false
  },
  arms: { left: -60, right: -60 }
})

// Packing: turned to the edge where its suitcase is, looking the way it is going, one paw on
// the handle.
const PACK_TURN = 2

const packingOf = (pose) => ({
  ...pose,
  face: { ...pose.face, gaze: { x: 1, y: 0 } },
  arms: { ...pose.arms, left: pose.has('news') ? pose.arms.left : 20, right: 20 }
})

// Hungry: turned to its bowl, staring at it with its tongue out, thinking of its treat.
const HUNGRY_TURN = 2

const turnOf = (pose) => {
  if (pose.sulking) return -SULK_TURN
  if (pose.has('packing')) return PACK_TURN
  if (pose.appetite !== 'hungry' || pose.asleep || !pose.floor.bowl) return 0

  return pose.floor.bowl.side === 'left'
    ? -HUNGRY_TURN
    : HUNGRY_TURN
}

const turned = (anchors, by) => ({
  ...anchors,
  middle: anchors.middle + by,
  eyeX: anchors.eyeX + by
})

// Asleep, its bowl is put away: the drool, the thermometer and the ice pack still say how it
// is, with less piled round it.
const putAway = (pose) => {
  if (!pose.asleep || !pose.floor.bowl) return pose

  return { ...pose, floor: { ...pose.floor, bowl: null } }
}

const posedOf = (given) => {
  const pose = putAway(given)

  if (pose.sulking) return sulkingOf(pose)
  if (pose.has('packing')) return packingOf(pose)

  return pose
}

/**
 * @param {Object} options
 * @param {Object} options.pose From lib/pose
 * @param {Object} options.look From pixel/look
 * @param {number} [options.reactionKey]
 */
export const sceneOf = ({ pose: given, look, reactionKey = 0 }) => {
  const pose = posedOf(given)
  const size = sizeOf({ pose, look })
  const body = bodyOf({ size, middle: middleOf(pose), ground: GROUND })
  const facing = anchorsOf({ body, species: look.look, stage: pose.stage, look })
  const anchors = turned(facing, turnOf(pose))
  const parts = bodyPartsOf({ pose, look, body, anchors })
  const coin = look.look.coin ? coinPlaceOf({ parts, look }) : null
  const suitcase = pose.has('packing') ? onFloor(suitcaseOf(), 'right') : null
  const context = { pose, look, body, anchors, parts, coin, suitcase }
  const ears = parts.ears.behind ? outlined(parts.ears.behind) : []
  const torso = stillPetOf(context)
  const still = [...ears, ...torso]
  const split = body.bottom - 2
  const isLower = ([, y]) => y >= split
  const isUpper = (cell) => !isLower(cell)
  const headItems = headItemsOf({ ...context, headTop: headTopOf(still), still })
  const items = [...headItems, ...healthBitsOf(context)]
  const headTop = headTopOf([...still, ...items])

  const face = [
    ...eyeLayersOf(context),
    ...mouthLayersOf(context),
    ...pawLayersOf(context),
    ...wetLayersOf(context)
  ]

  const neck = pose.ghost ? [] : neckOf(look.neck, { body, anchors })

  const upper = [
    ...(ears.length ? [layer('ears', ears.filter(isUpper), { className: 'lt-ears' })] : []),
    layer('upper', flatten(torso.filter(isUpper))),
    ...(neck.length > 0 ? [layer('neck', neck)] : []),
    ...face,
    layer('items', flatten(items)),
    ...conditionLayersOf(context)
  ].filter(Boolean)

  const puff = puffOf({ x: body.rightAt(body.top + 3) + 1, y: body.top })
  const halo = haloOf({ middle: body.middle, y: Math.max(0, headTop - 4) })

  const thinking = pose.appetite === 'hungry' && !pose.asleep && !pose.eating
  const thought = thoughtOf(look.food)

  const front = [
    ...(pose.asleep && !pose.eating && !pose.reacting ? sleepLayersOf({ body, headTop }) : []),
    ...(thinking ? [layer('thought', thought)] : []),
    ...(pose.sulking ? [layer('puff', puff, { className: 'lt-puff' })] : []),
    ...(pose.ghost ? [layer('halo', halo, { className: 'lt-halo' })] : []),
    ...effectLayersOf({ pose, body, headTop })
  ]

  const shadowHalf = Math.max(4, body.halves.at(-1) + 2)
  const heartCount = pose.sulking ? 1 : 3

  return {
    body,
    anchors,
    shadow: layer('shadow', shadowOf({ middle: body.middle, y: GROUND, half: shadowHalf })),
    back: backLayersOf(context),
    tail: tailLayersOf(context),
    lower: layer('lower', flatten(still.filter(isLower))),
    upper,
    front,
    floor: floorLayersOf(context),
    eating: eatingLayersOf(context),
    hearts: pose.reacting ? heartLayersOf({ body, headTop, count: heartCount, reactionKey }) : []
  }
}

export { toned }
