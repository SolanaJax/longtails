import { artOf, has, shifted, spotsOf } from '@/app/components/pet/pixel/grid'
import { FLOOR_ROW } from '@/app/components/pet/pixel/scale'
import { hexToOklch, oklchToHex } from '@/app/components/pet/pixel/tone'
import { DOG } from '@/app/components/pet/hero/dog'
import { cellsOf, LEGEND, rowsOf } from '@/app/components/pet/hero/sprite'
import { neckPlaceOf, wearPlaceOf, wearZzzOf } from '@/app/components/pet/hero/wear'
import { HEAD_WEARS } from '@/app/components/pet/wear'
import {
  CHAIN,
  COLLAR,
  FLOOR_THINGS,
  HEART,
  LEAD,
  Z_BIG,
  Z_SMALL
} from '@/app/components/pet/hero/things'

// A hand-drawn creature's scene: which drawing, which face, and at most one thing on the floor
// and one thing on or above its head, as layers of grid cells in the shape PetArt draws for
// every pet. The creature (DOG in dog.js, PLAIN in coin.js) brings its own drawings and the
// spots where things go on them.

// The scene is the 32 by 32 grid in scale.js. The drawings are 32 by 30 and stand two rows
// down, so the feet are on row 29, the shadow on GROUND (rows 30 and 31) and floor things stand
// on FLOOR_ROW, one column in from the left edge.
const TOP = 2
const WIDTH = 32
const HEIGHT = 30
const FLOOR_LEFT = 1

// With something on the floor the dog moves right to make room for it on the left.
const MAKE_ROOM = 0

const layer = (key, cells, { className = null, hidden = false, style } = {}) => ({
  key,
  cells,
  className,
  hidden,
  style
})

const blank = (count = HEIGHT) => Array.from({ length: count }, () => '.'.repeat(WIDTH))

// Dots on an empty grid, as cells.
const dotCells = (dots) => cellsOf(rowsOf({ rows: blank() }, dots))

const lowered = (dots, drop) => dots.map(([x, y, chars]) => [x, y + drop, chars])

const moved = (dots, [dx, dy]) => dots.map(([x, y, chars]) => [x + dx, y + dy, chars])

const thingDots = ({ at: [x, y], rows }) => {
  return rows.map((row, at) => [x, y + at, row.replaceAll('.', ' ')])
}

// --- Faces ------------------------------------------------------------------------------------

// Each face: eyes, mouth and cheeks from dog.js, the tail that goes with it, and its wet bits.
// `blink` faces have open eyes that shut now and then.
export const FACES = {
  ecstatic: { eyes: 'joy', mouth: 'grin', cheeks: 'rosy', tail: 'wag' },
  happy: { eyes: 'open', mouth: 'pant', cheeks: 'blush', tail: 'wag', blink: true },
  calm: { eyes: 'calm', mouth: 'smile', cheeks: 'blush', tail: 'up', blink: true },
  worried: { eyes: 'worried', mouth: 'wobble', cheeks: 'plain', tail: 'up', sweat: true },
  sad: { eyes: 'sad', mouth: 'frown', cheeks: 'plain', tail: 'down', wet: 'tears' },
  devastated: { eyes: 'squeezed', mouth: 'wail', cheeks: 'plain', tail: 'down', stream: true },
  nervous: { eyes: 'nervous', mouth: 'shaky', cheeks: 'plain', tail: 'up', shiver: true },
  petted: { eyes: 'joy', mouth: 'smile', cheeks: 'rosy', tail: 'wag' },
  hungry: { eyes: 'sparkle', mouth: 'lick', cheeks: 'blush', tail: 'wag', drool: true },
  sick: { eyes: 'tired', mouth: 'thermometer', cheeks: 'green', tail: 'down' },
  full: { eyes: 'closed', mouth: 'smile', cheeks: 'rosy', tail: 'up', round: true },
  yum: { eyes: 'joy', mouth: 'yum', cheeks: 'rosy', tail: 'wag' },
  ghost: { eyes: 'closed', mouth: 'smile', cheeks: 'blush', tail: 'none' }
}

// The first row that matches picks the face; otherwise the mood does.
const FACE_RULES = [
  { face: 'ghost', when: (pose) => pose.ghost },
  { face: 'yum', when: (pose) => Boolean(pose.eating) },
  { face: 'petted', when: (pose) => pose.reacting },
  { face: 'hungry', when: (pose) => pose.appetite === 'hungry' },
  { face: 'sick', when: (pose) => pose.appetite === 'sick' },
  { face: 'nervous', when: (pose) => pose.has('nervous') },
  { face: 'full', when: (pose) => pose.appetite === 'full' }
]

export const faceNameOf = (pose) => {
  const rule = FACE_RULES.find(({ when }) => when(pose))

  return rule?.face ?? pose.mood
}

// Poor health tires any open eye.
const TIRING = ['open', 'calm', 'sparkle']

export const faceOf = (pose) => {
  const face = FACES[faceNameOf(pose)] ?? FACES.calm
  const tired = pose.health?.name === 'unwell' && TIRING.includes(face.eyes)

  return tired
    ? { ...face, eyes: 'tired', blink: false }
    : face
}

const faceDots = (creature, face) => [
  ...creature.eyes[face.eyes],
  ...creature.mouths[face.mouth],
  ...creature.cheeks[face.cheeks],
  ...(face.wet ? creature.wet[face.wet] : [])
]

// A baby has one of three faces: content, upset or asleep.
const UPSET = ['worried', 'sad', 'devastated', 'nervous', 'sick']

const babyFaceOf = (pose, face) => {
  if (pose.asleep && !pose.reacting && !pose.eating) return 'asleep'

  return UPSET.includes(faceNameOf(pose)) || face.eyes === 'tired'
    ? 'upset'
    : 'content'
}

// --- The drawing for a pose -------------------------------------------------------------------

// The form is the drawing: the sitting dog at three ages, or one of the other drawings.
const FORM_RULES = [
  { form: 'egg', when: (pose) => pose.stage === 'egg' },
  { form: 'ghost', when: (pose) => pose.ghost },
  { form: 'back', when: (pose) => pose.sulking },
  { form: 'baby', when: (pose) => pose.stage === 'baby' },
  { form: 'asleep', when: (pose) => pose.asleep && !pose.reacting && !pose.eating },
  { form: 'kid', when: (pose) => pose.stage === 'kid' }
]

export const formOf = (pose) => FORM_RULES.find(({ when }) => when(pose))?.form ?? 'sitting'

const bodyNameOf = (pose, face, form) => {
  if (form === 'ghost' || form === 'kid') return form
  if (pose.has('thin')) return 'thin'
  if (face.round || pose.round) return 'round'

  return 'sitting'
}

// Rows of the sitting creature: the head (lower for a kid) on one of the bodies. A body can
// bring its own head.
const sittingOf = ({ creature, body, drop, dots }) => {
  const head = body.head ?? creature.head
  const rows = [...blank(drop), ...head.half.map(mirror), ...body.half.map(mirror)].slice(0, HEIGHT)

  return rowsOf({ rows, dots: [...lowered(head.dots, drop), ...body.dots] }, dots)
}

const mirror = (row) => (row.length === WIDTH ? row : row + [...row].reverse().join(''))

// Where the head ends, for each drawing; the head bobs and the rest stays put.
const neckOf = ({ neck, kidDrop, necks }, form) => {
  const own = { kid: neck + kidDrop, ...necks }

  return own[form] ?? neck
}

// An old dog's beard, and bushy brows where the face keeps its brows in the usual place.
const BROWED = ['open', 'joy', 'calm', 'closed', 'nervous', 'sparkle', 'tired']

const elderDots = ({ elder, elderBrows }, pose, face) => {
  if (pose.stage !== 'elder') return []

  return BROWED.includes(face.eyes)
    ? [...elder, ...elderBrows]
    : elder
}

const drawingOf = ({ creature, pose, face, form }) => {
  const neck = neckOf(creature, form)
  const glasses = (drop) => glassesFor(creature, pose, drop)

  if (form === 'egg') return { rows: placedRows(creature.egg), neck: 0 }
  if (form === 'back') return { rows: rowsOf(creature.back), neck }

  if (form === 'asleep') {
    const { asleep } = creature

    return { rows: rowsOf(asleep, glasses(creature.headDrops.asleep)), neck, logoAt: asleep.logo }
  }

  if (form === 'baby') {
    const rows = placedRows(creature.baby, creature.babyFaces[babyFaceOf(pose, face)])

    return { rows, neck }
  }

  const drop = form === 'kid' ? creature.kidDrop : 0
  const body = creature.bodies[bodyNameOf(pose, face, form)]
  const marks = [...faceDots(creature, face), ...elderDots(creature, pose, face), ...glasses(0)]
  const rows = sittingOf({ creature, body, drop, dots: lowered(marks, drop) })
  const logoAt = body.logo && [body.logo[0], body.logo[1] + drop]

  return { rows, neck, body, drop, logoAt }
}

// A small drawing with its own `at`, on the 32 by 30 grid.
const placedRows = ({ half, rows, dots = [], at: [left, top] }, more = []) => {
  const own = rowsOf({ half, rows, dots: [] })
  const placed = own.map((row, y) => [left, top + y, row.replaceAll('.', ' ')])
  const local = [...dots, ...more].map(([x, y, chars]) => [left + x, top + y, chars])

  return rowsOf({ rows: blank() }, [...placed, ...local])
}

const glassesFor = ({ headThings }, pose, drop) => {
  const wears = pose.items?.includes('glasses')

  return wears
    ? lowered(thingDots(headThings.glasses), drop)
    : []
}

// --- The logo on the coin -------------------------------------------------------------------

const DIGITS = '0123456789'

// A ghost's logo loses its colour but keeps its light and dark, so ghosts stay told apart.
const greyed = (hex) => {
  const { l } = hexToOklch(hex)

  return oklchToHex({ l: 0.62 + l * 0.33, c: 0, h: 0 })
}

// The logo picture painted into the drawing's rows as digits, with the legend that turns each
// digit into the logo's own colour. Only the cream inside the coin takes the logo, so the ring
// stays whole. With no logo, or one of the wrong size, the drawing stays as it is: the cream
// belly.
const CREAM = 'w'

const withLogo = ({ rows, logoAt }, { creature, logo, ghost }) => {
  const fits = logo && logoAt && logo.size === creature.logo?.size
  if (!fits) return { rows, legend: LEGEND }

  const [left, top] = logoAt
  const grid = rows.map((row) => [...row])

  logo.rows.forEach((row, y) => [...row].forEach((char, x) => {
    const inCoin = grid[top + y]?.[left + x] === CREAM
    if (char !== '.' && inCoin) grid[top + y][left + x] = char
  }))

  const colours = logo.colours.map((hex) => (ghost ? greyed(hex) : hex))
  const digits = Object.fromEntries(colours.map((hex, at) => [DIGITS[at], hex]))

  return { rows: grid.map((row) => row.join('')), legend: { ...LEGEND, ...digits } }
}

// A logo with more pixels than the coin has cells cannot be painted into the drawing. It is
// drawn over the coin in pixels smaller than the pet's own, small enough to read the logo and
// still pixel art. Its cells count in logo pixels from the corner of the coin's square, and
// `step` is how much of a grid cell one of them covers.
const fineLogoOf = (logo, size, ghost) => {
  const isFiner = Boolean(logo) && logo.size > size
  if (!isFiner) return null

  const colours = logo.colours.map((hex) => (ghost ? greyed(hex) : hex))

  const cells = logo.rows.flatMap((row, y) => [...row].flatMap((char, x) => {
    return char === '.'
      ? []
      : [[x, y, colours[Number(char)]]]
  }))

  return { step: size / logo.size, cells }
}

// Where the token's logo goes when it is not painted into the drawing: the square it fills and
// the cream cells inside the coin, which trim it to the coin's shape. Null for a drawing with
// no coin.
const coinOf = ({ rows, logoAt }, { creature, logo, ghost }, dx) => {
  if (!logoAt || !creature.logo) return null

  const [left, top] = logoAt
  const { size } = creature.logo
  const inSquare = ([x, y]) => x >= left && x < left + size && y >= top && y < top + size
  const isCoin = (cell) => cell[2] === 'cream' && inSquare(cell)

  return {
    x: left + dx,
    y: top + TOP,
    size,
    cells: shifted(cellsOf(rows).filter(isCoin), dx, TOP),
    logo: fineLogoOf(logo, size, ghost)
  }
}

// --- One thing on the head, one on the floor ----------------------------------------------------

// The head has room for one thing. The first that applies wins.
export const HEAD_RULES = [
  { thing: 'halo', when: (pose) => pose.ghost },
  { thing: 'zzz', when: (pose, form) => form === 'asleep' || (form === 'baby' && pose.asleep) },
  { thing: 'icePack', when: (pose) => pose.appetite === 'sick' },
  { thing: 'plaster', when: (pose) => pose.health?.name === 'unwell' },
  { thing: 'crown', when: (pose) => pose.items?.includes('crown') },
  { thing: 'hat', when: (pose) => pose.items?.includes('hat') }
]

// The floor has room for one thing. The bowl and the gift ask the owner to do something, so
// they come first; then the pet's conditions, which arrive most important first.
const CONDITION_THINGS = {
  packing: 'suitcase',
  stuck: 'ball',
  leash: 'lead',
  news: 'paper',
  crowd: 'friend'
}

// A look worn on the head takes the ice pack's place.
const isHeadWear = (wear) => HEAD_WEARS.includes(wear)

export const headThingOf = (pose, form = formOf(pose), wear = null) => {
  if (form === 'egg' || form === 'back') return null

  const rules = isHeadWear(wear)
    ? HEAD_RULES.filter(({ thing }) => thing !== 'icePack')
    : HEAD_RULES

  return rules.find(({ when }) => when(pose, form))?.thing ?? null
}

export const floorThingOf = (pose, form = formOf(pose)) => {
  if (form === 'egg' || pose.ghost) return null
  if (pose.floor?.bowl) return pose.appetite === 'sick' ? 'bowlFull' : 'bowlEmpty'
  if (pose.floor?.gift) return 'gift'

  const condition = pose.conditions.find((name) => CONDITION_THINGS[name])

  return condition ? CONDITION_THINGS[condition] : null
}

// --- Layers -----------------------------------------------------------------------------------

const tailLayersOf = ({ creature, face, form, body }, dx) => {
  const kind = face.tail
  const tails = body?.tails ?? creature.tails
  if (!body || kind === 'none') return []

  const place = (dots) => shifted(dotCells(moved(dots, body.tail)), dx, TOP)
  const still = place(tails[kind === 'wag' ? 'up' : kind])

  if (kind !== 'wag' || form === 'ghost') return [layer('tail', still)]

  return [
    layer('tail', still, { className: 'lt-frame-a lt-wag' }),
    layer('tail-b', place(tails.wag), { className: 'lt-frame-b lt-wag', hidden: true })
  ]
}

const huffOf = (huff, dx) => {
  return layer('huff', shifted(dotCells(huff), dx, TOP), { className: 'lt-puff' })
}

const faceLayersOf = ({ creature, face, form, drop }, dx) => {
  const { eyes, wet, shivers } = creature
  if (form === 'back') return [huffOf(creature.huff, dx)]
  if (!['sitting', 'kid', 'ghost'].includes(form)) return []

  const parts = [
    face.blink && ['blink', eyes.shut, { className: 'lt-blink-shut', hidden: true }],
    face.sweat && ['sweat', wet.sweat, { className: 'lt-sweat' }],
    face.drool && ['drool', wet.drool, { className: 'lt-drool' }],
    face.stream && ['stream', wet.streamA, { className: 'lt-frame-a lt-fast' }],
    face.stream && ['stream-b', wet.streamB, { className: 'lt-frame-b lt-fast', hidden: true }],
    face.shiver && ['shiver', shivers.a, { className: 'lt-frame-a lt-fast' }],
    face.shiver && ['shiver-b', shivers.b, { className: 'lt-frame-b lt-fast', hidden: true }]
  ].filter(Boolean)

  return parts.map(([key, dots, options]) => {
    return layer(key, shifted(dotCells(lowered(dots, drop)), dx, TOP), options)
  })
}

const headThingLayersOf = ({ creature, thing, form, wear }, dx) => {
  if (!thing) return []

  const drops = { kid: creature.kidDrop, ...creature.headDrops }
  const drop = drops[form] ?? 0
  const place = (rows, x, y) => shifted(cellsOf(rows, x, y + drop), dx, TOP)

  if (thing === 'zzz') {
    const { big, small } = wear ? wearZzzOf(creature.wear, wear) : creature.zzz

    return [
      layer('z', place(Z_BIG, ...big), { className: 'lt-z' }),
      layer('z-small', place(Z_SMALL, ...small), { className: 'lt-z lt-z-late' })
    ]
  }

  const { at: [x, y], rows } = creature.headThings[thing]

  return [layer(thing, place(rows, x, y))]
}

// The look the pet wears, over its face and under the sleep z, ice pack and plaster.
const wearLayersOf = ({ creature, wear, form }, dx) => {
  const place = wear && wearPlaceOf(creature.wear, wear, form)
  if (!place) return []

  const { at: [x, y], rows } = place

  return [layer('wear', shifted(cellsOf(rows, x, y), dx, TOP))]
}

// A look on the neck, over the body and under the face, the look on the head and the head thing.
// It goes behind the coin the plain pet holds.
const neckLayersOf = ({ creature, neck, form, coin }, dx) => {
  const place = neck && neckPlaceOf(creature.wear, neck, form)
  if (!place) return []

  const { at: [x, y], rows } = place
  const coinSpots = spotsOf(coin?.cells ?? [])
  const isClear = ([cellX, cellY]) => !has(coinSpots, cellX, cellY)

  return [layer('neck', shifted(cellsOf(rows, x, y), dx, TOP).filter(isClear))]
}

const floorLayersOf = ({ thing }) => {
  if (!thing) return []

  const rows = FLOOR_THINGS[thing]
  const top = FLOOR_ROW - rows.length + 1
  const cells = cellsOf(rows, FLOOR_LEFT, top)

  if (thing === 'friend') return [layer('friend', cells, { className: 'lt-friend' })]
  if (thing === 'lead') return [layer('lead', [...cells, ...cellsOf(LEAD.rows, ...LEAD.at)])]
  if (thing === 'ball') return [layer('ball', [...cells, ...cellsOf(CHAIN.rows, ...CHAIN.at)])]

  return [layer(thing, cells)]
}

const collarOf = ({ creature, thing, form, drop }, dx) => {
  if (thing !== 'lead' || !['sitting', 'kid'].includes(form)) return []

  return shifted(cellsOf([COLLAR], 10, creature.neck + drop), dx, TOP)
}

const shadowOf = (rows, dx) => {
  const bottom = rows.findLastIndex((row) => row.replaceAll('.', '').length > 0)
  const left = rows[bottom].search(/[^.]/)
  const right = rows[bottom].length - 1 - [...rows[bottom]].reverse().join('').search(/[^.]/)

  const wide = Array.from({ length: right - left - 1 }, (_, at) => [left + 1 + at, 0, 'shadow'])
  const narrow = wide.slice(2, -2).map(([x]) => [x, 1, 'shadow'])

  return shifted([...wide, ...narrow], dx, bottom + TOP + 1)
}

const FLIGHTS = [[10, -7], [-10, -6], [9, -11]]

const flightOf = ([x, y]) => ({
  '--lt-from-x': `${ x }px`,
  '--lt-from-y': `${ y }px`,
  '--lt-mid-x': `${ Math.round(x * 0.6) }px`,
  '--lt-mid-y': `${ Math.round(y * 0.6) - 1 }px`,
  '--lt-near-x': `${ Math.round(x * 0.25) }px`,
  '--lt-near-y': `${ Math.round(y * 0.25) - 1 }px`
})

const eatingLayersOf = ({ creature, pose, form, drop }, dx) => {
  const meal = pose.eating
  if (!meal || !['sitting', 'kid', 'baby'].includes(form)) return []

  const food = creature.food[meal.size] ?? creature.food.snack
  const width = food[0].length
  const { grown, baby } = creature.mouth
  const mouth = form === 'baby' ? baby : [grown[0], grown[1] + drop]
  const at = [mouth[0] - Math.floor(width / 2), mouth[1] - Math.floor(food.length / 2)]
  const bone = shifted(cellsOf(food, ...at), dx, TOP)

  const bites = meal.timeline.bites.map((_, index) => layer(`bite-${ index }`, bone, {
    className: `lt-bite lt-bite-${ index }`,
    hidden: true,
    style: flightOf(FLIGHTS[index])
  }))

  // Once the first bone lands the dog holds it while it chews. The head dips behind it every
  // other beat, and bits fly off on the beats in between.
  const held = layer('held', bone, { className: 'lt-held', hidden: true })

  if (form === 'baby') return bites

  const crumbs = shifted(dotCells(lowered(creature.chewCrumbs, drop)), dx, TOP)
  const chin = shifted(dotCells(lowered(creature.wet.crumbs, drop)), dx, TOP)

  return [
    layer('chin', chin, { className: 'lt-chin-crumb' }),
    held,
    layer('chomp', crumbs, { className: 'lt-chomp', hidden: true }),
    ...bites
  ]
}

const heartLayersOf = ({ creature, pose, reactionKey }, dx) => {
  if (!pose.reacting) return []

  const spots = creature.hearts.slice(0, pose.sulking ? 1 : 2)

  return spots.map(([x, y], index) => layer(
    `heart-${ reactionKey }-${ index }`,
    shifted(cellsOf(HEART, x, y), dx, TOP),
    { className: `lt-heart lt-heart-${ index }` }
  ))
}

/**
 * A hand-drawn creature's layers for a pose, in the same shape as the pixel scene.
 * @param {Object} options
 * @param {Object} options.pose From lib/pose
 * @param {string[]} [options.items] hat, crown, glasses
 * @param {number} [options.reactionKey]
 * @param {Object} [options.creature] DOG or PLAIN
 * @param {{ size: number, colours: string[], rows: string[] }|null} [options.logo] For a
 *   creature with a coin: the token's logo as pixels. One the size of the coin is painted into
 *   the drawing, a finer one comes back as `coin.logo`
 * @param {string|null} [options.wear] A look from WEARS (pet/wear.js), or null for none
 * @param {string|null} [options.neck] A look from NECK_WEARS (pet/wear.js), or null for none
 */
export const heroSceneOf = ({
  pose: given,
  items = [],
  reactionKey = 0,
  creature = DOG,
  logo = null,
  wear: chosen = null,
  neck: chosenNeck = null
}) => {
  const pose = { ...given, items }
  const form = formOf(pose)
  const bare = pose.ghost || form === 'egg'
  const wear = bare ? null : chosen
  const neckLook = bare ? null : chosenNeck
  const face = faceOf(pose)
  const floorThing = floorThingOf(pose, form)
  const headThing = headThingOf(pose, form, wear)
  const dx = floorThing ? MAKE_ROOM : 0
  const drawing = drawingOf({ creature, pose, face, form })
  const { rows, legend } = withLogo(drawing, { creature, logo, ghost: pose.ghost })
  const { neck, body, drop = 0 } = drawing
  const context = { creature, pose, face, form, body, drop, reactionKey, thing: floorThing }
  const cells = shifted(artOf(rows, legend), dx, TOP)
  const isHead = ([, y]) => y < neck + TOP
  const isBody = (cell) => !isHead(cell)
  const coin = coinOf(drawing, { creature, logo, ghost: pose.ghost }, dx)

  return {
    form,
    face: faceNameOf(pose),
    floorThing,
    headThing,
    coin,
    shadow: layer('shadow', shadowOf(rows, dx)),
    lower: layer('lower', [...cells.filter(isBody), ...collarOf(context, dx)]),
    tail: tailLayersOf(context, dx),
    upper: [
      layer('upper', cells.filter(isHead)),
      ...neckLayersOf({ creature, neck: neckLook, form, coin }, dx),
      ...faceLayersOf(context, dx),
      ...wearLayersOf({ creature, wear, form }, dx),
      ...headThingLayersOf({ creature, thing: headThing, form, wear }, dx)
    ],
    floor: floorLayersOf(context),
    eating: eatingLayersOf(context, dx),
    hearts: heartLayersOf(context, dx)
  }
}
