import { artOf, flipped, outlined } from '@/app/components/pet/pixel/grid'
import { crownOf, haloOf, hatOf } from '@/app/components/pet/pixel/props'

// The looks on the classic animals, drawn on their 28 pixel grid around the head: on top of it,
// on its corners, over the eyes or round its sides. Pixel art with a one pixel ink outline,
// lit from the top left, in the shared colours. Each look has the shape and colours it has on the
// hand-drawn pets (hero/wear.js), as far as the smaller grid allows.

const LEGEND = {
  r: 'red',
  R: 'redDeep',
  w: 'white',
  k: 'cream',
  g: 'gold',
  G: 'goldDeep',
  y: 'goldLight',
  b: 'blue',
  B: 'blueDeep',
  c: 'blueLight',
  p: 'blush',
  t: 'tongue',
  i: 'iron',
  I: 'ironLight',
  n: 'night',
  s: 'storm',
  l: 'leather',
  L: 'leatherDeep',
  o: 'cloud',
  u: 'bone',
  v: 'purple',
  V: 'purpleDeep'
}

const art = (rows, left, top) => artOf(rows, LEGEND, left, top)

const inked = (rows, left, top) => outlined(art(rows, left, top), 'ink')

const BOW = [
  'rr.rr',
  'rRrRr',
  'rr.Rr'
]

const FLOWER = [
  '.pp.',
  'pggp',
  'pgGt',
  '.tt.'
]

const PARTY_HAT = [
  '..y..',
  '..c..',
  '.bgb.',
  '.gbg.',
  'bcgbg'
]

// Red knit, a cream pom on top, a ribbed cuff.
const BEANIE = [
  '...wwk...',
  '..rrrrR..',
  '.rrrrrrR.',
  'rRrRrRrRr'
]

// The school looks, grander than the bond looks: a mortarboard with a gold tassel, a checked
// deerstalker with its flaps down, a tall chef's hat, a navy captain's hat with a gold badge, a
// sleeping cap, a hard hat and a wizard hat.
const GRAD_CAP = [
  '..ssssynnnn..',
  'nnnnnnnnnnnng',
  '...nnnnnnn..g',
  '...nnnnnnn..G'
]

const DETECTIVE = [
  '...LuLuL...',
  '..LuLuLuL..',
  '.LuLuLuLuL.',
  'LLLLLLLLLLL',
  'uL.LuuuL.Lu'
]

const CHEF_HAT = [
  '.ww.w.ww.',
  'wwwwwwwwo',
  'wwwwwwwwo',
  '.wwwwwwo.',
  '.ooooooo.'
]

const CAPTAIN = [
  '..bbBBBBB..',
  'bbBBBBBBBBB',
  'BBBBgGgBBBB',
  'GGGGGGGGGGG',
  '..nnnnnnn..'
]

// A pale blue sleeping cap, its tip flopped over to a white bobble on the right.
const NIGHTCAP = [
  '..cccc....',
  '.cccccccb.',
  'cccccb..ww',
  'wwwwwwk.ww'
]

// A yellow hard hat with two ridges over a brim.
const HARD_HAT = [
  '...yyggg...',
  '..ygGggGg..',
  '.yggGggGgg.',
  'GGGGGGGGGGG'
]

// A purple wizard hat, its tip bent over to the right, a gold star on it.
const WIZARD_HAT = [
  '.......VV..',
  '......vV...',
  '.....vvV...',
  '....vyvV...',
  '...vvvvV...',
  '..vvvgvvV..',
  'vvvvvvvvvVV'
]

// The Beat the plan look: a small tear-off calendar page, two rings through a thick red top, and
// a bold 1 with its flag and foot, the bottom right corner curled.
const CALENDAR_HAT = [
  '.i.....i.',
  'rIrrrrrIR',
  'RRRRRRRRR',
  'wwwwwwwwo',
  'wwwnnwwwo',
  'wwwwnwwwo',
  'wwwwnwwwo',
  'wwwnnnwo.'
]

const CUP = [
  'rr',
  'rR',
  'RR'
]

// On the head's top left corner. A pet with its eyes on top of its head wears it on the left
// eye instead.
const bowOf = ({ body, anchors, top, headTop, eyesHigh }) => {
  return eyesHigh
    ? inked(BOW, anchors.eyeX - 2, headTop - 2)
    : inked(BOW, body.leftAt(top + 1), top - 2)
}

// On the head's top right corner, or on the right eye.
const flowerOf = ({ body, anchors, top, headTop, eyesHigh }) => {
  const rightEye = 2 * anchors.middle - anchors.eyeX - 1

  return eyesHigh
    ? inked(FLOWER, rightEye - 1, headTop - 3)
    : inked(FLOWER, body.rightAt(top + 1) - 3, top - 2)
}

const partyHatOf = ({ middle, top }) => inked(PARTY_HAT, middle - 2, top - 5)

const beanieOf = ({ middle, top }) => inked(BEANIE, middle - 4, top - 3)

// Sunglasses: a dark lens over each eye, wider than the eye, a shine in its top left corner,
// joined by a bridge. A mouth right under the eyes (a baby penguin's beak) gets one row lenses.
const LENS = [
  'cBBB',
  'BBBB'
]

const shadesOf = ({ anchors }) => {
  const { eyeX, eyeY, middle, mouthY } = anchors
  const rightX = 2 * middle - eyeX - 2
  const lens = mouthY - eyeY > 2 ? LENS : LENS.slice(0, 1)

  const bridge = Array.from({ length: Math.max(0, rightX - eyeX - 3) }, (_, at) => {
    return [eyeX + 3 + at, eyeY, 'ink']
  })

  return outlined([
    ...bridge,
    ...art(lens, eyeX - 1, eyeY),
    ...art(lens, rightX, eyeY)
  ], 'ink')
}

// A band over the head just outside its outline, stepping down round it to a cup on each side.
// The band's left half is drawn and mirrored; both cups are lit from the left. Eyes on top of
// the head go under the band, with the cups below them.
const headphonesOf = ({ body, anchors, top, headTop, eyesHigh }) => {
  const { middle } = body
  const cupY = eyesHigh ? anchors.eyeY + 1 : Math.max(top + 1, anchors.eyeY - 1)
  const band = eyesHigh ? headTop - 1 : top - 2
  const outside = eyesHigh ? anchors.eyeX - 4 : Infinity
  const sideAt = (y) => Math.min(body.leftAt(Math.min(Math.max(top, y + 2), cupY)) - 2, outside)

  const half = Array.from({ length: cupY - band }, (_, at) => band + at).flatMap((y) => {
    const from = sideAt(y)
    const to = y === band ? middle : sideAt(y - 1)
    const tone = y === band ? 'ironLight' : 'iron'

    return Array.from({ length: to - from + 1 }, (_, step) => [from + step, y, tone])
  })

  const frame = outlined([...half, ...flipped(half, middle)], 'ink')
  const cupX = sideAt(cupY - 1)

  return [
    ...frame,
    ...inked(CUP, cupX, cupY),
    ...inked(CUP, 2 * middle - cupX - 1, cupY)
  ]
}

const gradCapOf = ({ middle, top }) => inked(GRAD_CAP, middle - 6, top - 3)

const detectiveOf = ({ middle, top }) => inked(DETECTIVE, middle - 5, top - 4)

const chefHatOf = ({ middle, top }) => inked(CHEF_HAT, middle - 4, top - 4)

const captainOf = ({ middle, top }) => inked(CAPTAIN, middle - 5, top - 4)

const nightcapOf = ({ middle, top }) => inked(NIGHTCAP, middle - 5, top - 3)

const hardHatOf = ({ middle, top }) => inked(HARD_HAT, middle - 5, top - 3)

// A tall look with its bottom row at `top`. On a head near the top of the picture it loses its
// top rows, so it still sits on the head and its outline stays inside.
const tallOf = (rows, left, top) => {
  const cut = Math.max(0, rows.length - top)

  return inked(rows.slice(cut), left, top - rows.length + 1 + cut)
}

const wizardHatOf = ({ middle, top }) => tallOf(WIZARD_HAT, middle - 5, top)

const calendarHatOf = ({ middle, top }) => tallOf(CALENDAR_HAT, middle - 4, top)

const LOOKS = {
  bow: bowOf,
  flower: flowerOf,
  partyHat: partyHatOf,
  shades: shadesOf,
  beanie: beanieOf,
  headphones: headphonesOf,
  hat: hatOf,
  halo: ({ middle, headTop }) => haloOf({ middle, y: Math.max(0, headTop - 4) }),
  crown: ({ middle, top }) => crownOf({ middle, top }),
  gradCap: gradCapOf,
  detective: detectiveOf,
  chefHat: chefHatOf,
  captain: captainOf,
  nightcap: nightcapOf,
  hardHat: hardHatOf,
  wizardHat: wizardHatOf,
  calendarHat: calendarHatOf
}

// Looks with a wide brim, one row higher on eyes on top of the head so the brim clears them.
const BRIMMED = [
  'beanie',
  'hat',
  'crown',
  'gradCap',
  'detective',
  'chefHat',
  'captain',
  'nightcap',
  'hardHat',
  'wizardHat',
  'calendarHat'
]

// The friendship scarf: a band of red and gold knit round the body under the mouth, a little
// wider than the body, with one end hanging down the front to a gold fringe.
const SCARF_STRIPES = [['red', 'gold'], ['redDeep', 'goldDeep']]
const END_STRIPES = ['gold', 'red', 'gold']
const END_WIDTH = 2

const scarfBandOf = (body, y) => [y, y + 1].flatMap((row, shade) => {
  const from = body.leftAt(row)
  const to = body.rightAt(row)

  return Array.from({ length: to - from + 1 }, (_, at) => {
    const stripe = Math.floor(at / 2) % 2

    return [from + at, row, SCARF_STRIPES[shade][stripe]]
  })
})

// The end hangs from the band right of the middle, as long as the body has room for above its
// fringe. A body with no room left under the band has no end.
const scarfEndOf = (body, y) => {
  const room = Math.min(END_STRIPES.length, body.bottom - y - 3)
  if (room < 1) return { knit: [], fringe: [] }

  const x = body.middle + Math.max(1, Math.round((body.rightAt(y) - body.middle) * 0.4))

  const knit = END_STRIPES.slice(0, room).flatMap((tone, row) => [
    [x, y + 2 + row, tone],
    [x + 1, y + 2 + row, tone]
  ])

  const fringeY = y + 3 + room
  const fringe = [[x - 1, fringeY, 'goldDeep'], [x + END_WIDTH, fringeY, 'goldDeep']]

  return { knit, fringe }
}

// Under the mouth, but never over the eyes: a mouth low on the face (a bull's, a pig's) gets the
// scarf over its chin, and the mouth is drawn over it.
const scarfRowOf = (body, anchors) => {
  const underMouth = Math.min(anchors.mouthY + 2, body.bottom - 3)

  return Math.max(anchors.eyeY + 3, underMouth)
}

const scarfOf = ({ body, anchors }) => {
  const y = scarfRowOf(body, anchors)
  const { knit, fringe } = scarfEndOf(body, y)

  return [...outlined([...scarfBandOf(body, y), ...knit], 'ink'), ...fringe]
}

const NECK_LOOKS = { scarf: scarfOf }

/**
 * A look on a classic animal's neck (NECK_WEARS in pet/wear.js), as grid cells.
 * @param {string|null} neck
 * @param {Object} at body and anchors, from the scene
 */
export const neckOf = (neck, at) => NECK_LOOKS[neck]?.(at) ?? []

/**
 * A look on a classic animal, as grid cells.
 * @param {string} wear One of WEARS, SCHOOL_WEARS or PLAN_WEARS
 * @param {Object} at body, anchors, top, middle, headTop and eyesHigh, from the scene
 */
export const wearOf = (wear, at) => {
  const draw = LOOKS[wear]
  if (!draw) return []

  const raised = at.eyesHigh && BRIMMED.includes(wear)

  return draw({ ...at, top: raised ? at.top - 1 : at.top })
}
