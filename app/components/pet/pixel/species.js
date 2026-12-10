import { artOf, flipped, shifted } from '@/app/components/pet/pixel/grid'

// What makes each kind of pet readable on the grid: ears (or horns, antennae, a crest), tail
// and its treat. Every species keeps the same round body; faces and the extras painted on the
// body (a panda's eye patches, a penguin's white tummy) are in features.js.
//
// Ears and tails are drawn for the left side and mirrored. `behind` parts join the body's
// outline; `front` parts get their own outline over the body; `bare` parts have no outline at
// all, for thin stalks.

const LEGEND = {
  b: 'body',
  s: 'shade',
  l: 'light',
  d: 'deep',
  p: 'blush',
  L: 'line',
  i: 'ink',
  w: 'white',
  a: 'accent',
  A: 'accentShade',
  v: 'green',
  V: 'greenDeep',
  n: 'night',
  h: 'bone',
  r: 'red',
  x: 'ironLight',
  X: 'iron',
  g: 'gold',
  G: 'goldDeep'
}

const art = (rows, left, top) => artOf(rows, LEGEND, left, top)

// Big ears for a kid and up, small ones for a baby.
const sized = (body, big, small) => (body.width >= 17 ? big : small)

const bothEars = (cells, body) => [...cells, ...flipped(cells, body.middle)]

// Ears on the top corners: `inset` columns in from the body's edge one row down, `lift` rows
// sticking up over the top.
const cornerEars = (body, rows, { inset = 0, lift = rows.length - 1 } = {}) => {
  const left = body.leftAt(body.top + 1) + inset

  return bothEars(art(rows, left, body.top - lift), body)
}

// Each ear kind: where the left ear goes and what it looks like.
const EARS = {
  // A dog's ears hang down the sides of its head and stick out past them, whatever its shape.
  floppy: (body) => {
    const rows = sized(
      body,
      ['.ddd', 'dddd', 'dddd', 'ddd.', 'ddd.', '.dd.'],
      ['.dd', 'ddd', 'ddd', 'dd.']
    )

    const left = body.leftAt(body.top + 3) - 2

    return { front: bothEars(art(rows, left, body.top + 1), body) }
  },
  pointy: (body) => {
    const rows = sized(
      body,
      ['b....', 'bb...', 'bpb..', 'bppb.', 'bbbbb'],
      ['b...', 'bb..', 'bpb.', 'bbbb']
    )

    return { behind: cornerEars(body, rows) }
  },
  tufted: (body) => {
    const rows = sized(
      body,
      ['.b...', '.bb..', 'bpbb.', 'bppbb', 'bbbbb'],
      ['.b..', 'bbb.', 'bpbb', 'bbbb']
    )

    return { behind: cornerEars(body, rows, { inset: -1 }) }
  },
  round: (body) => {
    const rows = sized(body, ['.bbb.', 'bbsbb', 'bsssb', 'bbbbb'], ['.bb.', 'bssb', 'bbbb'])

    return { behind: cornerEars(body, rows, { inset: -1, lift: rows.length - 2 }) }
  },
  little: (body) => {
    const rows = sized(body, ['.bb.', 'bssb', 'bbbb'], ['bb', 'bb'])

    return { behind: cornerEars(body, rows, { inset: -1 }) }
  },
  panda: (body) => {
    const rows = sized(body, ['.nnn.', 'nnnnn', 'nnnnn', 'nnnnn'], ['.nn.', 'nnnn', 'nnnn'])

    return { behind: cornerEars(body, rows, { inset: -1, lift: rows.length - 2 }) }
  },
  bumps: (body, face) => {
    const rows = ['.bbbb.', 'bwwwwb', 'bw..wb', 'bw..wb', 'bbbbbb']

    return { behind: bothEars(art(rows, face.eyeX - 2, face.eyeY - 2), body) }
  },
  monkey: (body, face) => {
    const rows = sized(body, ['.bbb', 'bpp.', 'bpp.', '.bbb'], ['.bb', 'bp.', '.bb'])
    const left = body.leftAt(face.eyeY) - rows[0].length + 1

    return { behind: bothEars(art(rows, left, face.eyeY - 1), body) }
  },
  piggy: (body) => {
    const rows = sized(body, ['bb..', 'bpb.', 'bbbb'], ['b..', 'bb.', 'bbb'])

    return { behind: cornerEars(body, rows, { inset: 1 }) }
  },
  bunny: (body) => {
    const rows = sized(
      body,
      ['.bb.', 'bppb', 'bppb', 'bppb', 'bppb', 'bppb', 'bbbb'],
      ['.b.', 'bpb', 'bpb', 'bpb', 'bbb']
    )

    const left = body.middle - (body.width >= 17 ? 5 : 3)

    return { behind: bothEars(art(rows, left, body.top - rows.length + 2), body) }
  },
  fox: (body) => {
    const rows = sized(
      body,
      ['d....', 'dd...', 'bpb..', 'bppb.', 'bbbbb'],
      ['d...', 'dd..', 'bpb.', 'bbbb']
    )

    return { behind: cornerEars(body, rows) }
  },
  horns: (body) => {
    const horn = art(['h..', 'hh.', '.hh'], body.middle - 5, body.top - 3)
    const spikes = art(['..a..', '.aaa.'], body.middle - 2, body.top - 2)

    return { behind: [...bothEars(horn, body), ...spikes] }
  },

  // Big bone horns out of the sides of the head, curling up at the tips.
  bull: (body) => {
    const rows = sized(
      body,
      ['hh....', 'hh....', 'hhh...', '.hhhhh', '..hhhh'],
      ['h...', 'hh..', '.hhh']
    )

    const left = body.leftAt(body.top + 2) - (body.width >= 17 ? 3 : 2)

    return { behind: bothEars(art(rows, left, body.top + 2 - rows.length), body) }
  },

  // A red light on a thin aerial, and a bolt on each side of the head.
  robot: (body, face) => {
    const light = art(['.r.', 'rrr'], body.middle - 1, body.top - 5)
    const aerial = art(['X', 'X', 'X'], body.middle, body.top - 3)
    const bolt = art(['xx', 'XX'], body.leftAt(face.eyeY + 1) - 1, face.eyeY + 1)

    return { behind: [...light, ...bothEars(bolt, body)], bare: aerial }
  },

  // Two thin antennae with a ball on each.
  alien: (body) => {
    const ball = art(['aa', 'aa'], body.middle - 6, body.top - 6)
    const stalk = art(['L..', '.L.', '..L', '..L'], body.middle - 5, body.top - 4)

    return { behind: bothEars(ball, body), bare: bothEars(stalk, body) }
  },
  crest: (body) => ({
    behind: art(['a.a.a', '.aaa.', '..a..'], body.middle - 2, body.top - 2)
  }),
  dorsal: (body) => ({
    behind: art(['a....', 'aa...', 'aaa..', 'aaaa.'], body.middle - 2, body.top - 3)
  }),
  antenna: (body) => ({
    behind: art(['.a.', 'aAa', '.a.', '.L.', '.L.'], body.middle - 1, body.top - 5)
  }),
  sprout: (body) => ({
    behind: art(['vv.vv', 'vVvVv', '..V..', '..V..'], body.middle - 2, body.top - 4)
  }),
  tuft: (body) => ({
    behind: art(['..bb', '.b..', '.b..'], body.middle - 1, body.top - 3)
  }),
  curl: (body) => ({
    front: art(['.LL.', 'L..L', '..L.'], body.middle - 1, body.top - 2)
  }),
  none: () => ({})
}

export const earsOf = (kind, body, face) => (EARS[kind] ?? EARS.tuft)(body, face)

// Tails come out of the body's left side, low down, and rise behind it. Longer with every
// stage. Drawn with the joining pixel at the bottom right.
const TAILS = {
  long: {
    baby: ['bb..', '.bbb'],
    kid: ['bb...', 'bb...', 'bb...', '.bbbb'],
    adult: ['.bb..', 'bb...', 'bb...', 'bb...', 'bb...', '.bbb.', '..bbb'],
    elder: ['.bb..', 'bb...', 'bb...', 'bb...', 'bb...', 'bb...', 'bb...', '.bbb.', '..bbb']
  },
  wag: {
    baby: ['b..', 'bbb'],
    kid: ['bb..', '.bb.', '.bbb'],
    adult: ['bb..', 'bbb.', '.bb.', '.bbb', '..bb'],
    elder: ['bb..', 'bbb.', '.bb.', '.bbb', '..bb']
  },
  stub: {
    baby: [],
    kid: ['bb'],
    adult: ['bb', 'bb'],
    elder: ['bb', 'bb']
  },
  curl: {
    baby: ['bb', '.b'],
    kid: ['bb.', 'b.b', '..b'],
    adult: ['.bb.', 'b..b', 'b.b.', '.b..', '..bb'],
    elder: ['.bb.', 'b..b', 'b.b.', '.b..', '..bb']
  },
  swing: {
    baby: ['b..', '.bb'],
    kid: ['.bb..', 'b..b.', 'b....', '.bbbb'],
    adult: ['.bb..', 'b..b.', 'b.b..', 'b....', 'b....', '.b...', '..bbb'],
    elder: ['.bb..', 'b..b.', 'b.b..', 'b....', 'b....', 'b....', '.b...', '..bbb']
  },
  fan: {
    baby: ['a.', 'ab'],
    kid: ['aa.', 'aab'],
    adult: ['a...', 'aa..', 'aaab', '.aab'],
    elder: ['a...', 'aa..', 'aaab', '.aab']
  },
  fin: {
    baby: ['aa..', '.aab', 'aa..'],
    kid: ['aa...', '.aa..', '..aab', '.aa..', 'aa...'],
    adult: ['aa...', 'aAa..', '.aAa.', '..aab', '.aAa.', 'aAa..', 'aa...'],
    elder: ['aa...', 'aAa..', '.aAa.', '..aab', '.aAa.', 'aAa..', 'aa...']
  },
  pom: {
    baby: ['l'],
    kid: ['ll', 'll'],
    adult: ['.l.', 'lll', 'll.'],
    elder: ['.l.', 'lll', 'll.']
  },
  bushy: {
    baby: ['l..', 'bbb'],
    kid: ['ll..', 'lbb.', '.bbb'],
    adult: ['.ll..', 'llbb.', 'bbbbb', '.bbbb', '..bbb'],
    elder: ['.ll..', 'llbb.', 'bbbbb', '.bbbb', '..bbb']
  },
  spade: {
    baby: ['a..', '.bb'],
    kid: ['.a..', 'aaa.', '.b..', '..bb'],
    adult: ['.a...', 'aaa..', '.b...', '.b...', '..b..', '..bbb'],
    elder: ['.a...', 'aaa..', '.b...', '.b...', '..b..', '..bbb']
  },
  tasselled: {
    baby: ['b.', '.b'],
    kid: ['d..', 'dd.', '.bb'],
    adult: ['d...', 'dd..', 'db..', '.b..', '.b..', '..bb'],
    elder: ['d...', 'dd..', 'db..', '.b..', '.b..', '..bb']
  },
  cable: {
    baby: ['X.', '.X'],
    kid: ['xx..', 'xx..', '.X..', '..XX'],
    adult: ['xx...', 'xx...', '.X...', '.X...', '..X..', '...XX'],
    elder: ['xx...', 'xx...', '.X...', '.X...', '..X..', '...XX']
  },
  none: { baby: [], kid: [], adult: [], elder: [] }
}

// A wagging tail: everything above the two rows that join the body moves a pixel out.
const wagged = (cells, joinY) => cells.map(([x, y, tone]) => {
  return y < joinY - 1
    ? [x - 1, y, tone]
    : [x, y, tone]
})

// A fish's tail fin sits halfway up its side, and flaps by closing its fork a little.
const FIN_FORK = 2

const flapped = (cells, middleY) => cells.map(([x, y, tone]) => {
  return Math.abs(y - middleY) >= FIN_FORK
    ? [x + 1, y, tone]
    : [x, y, tone]
})

const finOf = (rows, body) => {
  const middleY = body.top + Math.floor(body.halves.length / 2)
  const width = Math.max(...rows.map((row) => row.length))
  const left = body.leftAt(middleY) - width + 1
  const cells = art(rows, left, middleY - Math.floor(rows.length / 2))

  return { frames: [cells, flapped(cells, middleY)], joinY: middleY }
}

// The plain pet's long thin tail: out of its side low down, then straight up past its head,
// where it flies the logo. It stops three rows over the eyes, clear of the brows.
const flagTailOf = ({ body, eyeY }) => {
  const joinY = body.bottom - 2
  const x = body.leftAt(joinY) - 2
  const tipY = Math.max(6, eyeY - 3)
  const stalk = Array.from({ length: joinY - tipY }, (_, index) => [x, tipY + index, 'body'])
  const cells = [...stalk, [x + 1, joinY, 'body'], [x + 1, joinY - 1, 'body']]

  return { frames: [cells, wagged(cells, joinY)], joinY, tipX: x, tipY }
}

/**
 * The tail in two frames: still and wagged.
 * @returns {{ frames: Array[], joinY?: number, tipX?: number, tipY?: number }}
 */
export const tailOf = ({ kind, stage, body, eyeY }) => {
  if (kind === 'flag') return flagTailOf({ body, eyeY })

  const rows = (TAILS[kind] ?? TAILS.none)[stage === 'ghost' ? 'adult' : stage] ?? []
  if (rows.length === 0) return { frames: [[]] }
  if (kind === 'fin') return finOf(rows, body)

  const joinY = body.bottom - 2
  const width = Math.max(...rows.map((row) => row.length))
  const left = body.leftAt(joinY) - width + 1
  const cells = art(rows, left, joinY - rows.length + 1)

  return { frames: [cells, wagged(cells, joinY)], joinY }
}

/**
 * The drawn species.
 * - `shapes`, `markings`, `ears`: the seed picks one of each
 * - `face`: which nose and mouths (see features.js)
 * - `body`: a change to its body colours, as tone.js takes them
 * - `feet`: how wide its feet are and their colour; 0 for none
 * - `paws`: their colour, when not the body's
 * - `extra`: more or less room than its stage gives, as bodySizeOf takes it
 * - `frames`: the colour of its glasses, when ink would not show on its face
 */
export const PIXEL_SPECIES = {
  dog: {
    shapes: ['round', 'bean', 'pear'],
    markings: ['none', 'patch', 'spots', 'socks'],
    ears: ['floppy'],
    tail: 'wag',
    face: 'muzzle',
    food: 'bone'
  },
  cat: {
    shapes: ['round', 'pear', 'tall'],
    markings: ['none', 'stripes', 'socks', 'patch'],
    ears: ['pointy', 'tufted'],
    tail: 'long',
    face: 'cat',
    food: 'fish'
  },
  frog: {
    shapes: ['bean', 'mochi'],
    markings: ['none', 'spots'],
    ears: ['bumps'],
    tail: 'none',
    face: 'wide',
    food: 'fly',
    feet: { width: 4 }
  },
  bear: {
    shapes: ['round', 'pear', 'mochi'],
    markings: ['none', 'socks'],
    ears: ['round', 'little'],
    tail: 'stub',
    face: 'muzzle',
    food: 'honey'
  },
  panda: {
    shapes: ['round', 'mochi'],
    markings: ['none'],
    ears: ['panda'],
    tail: 'stub',
    face: 'panda',
    food: 'bamboo',
    body: { snow: 1 },
    feet: { tone: 'night' },
    paws: 'night',
    frames: 'red'
  },
  monkey: {
    shapes: ['round', 'pear'],
    markings: ['none', 'socks'],
    ears: ['monkey'],
    tail: 'swing',
    face: 'monkey',
    food: 'banana'
  },
  penguin: {
    shapes: ['tall', 'pear'],
    markings: ['none'],
    ears: ['none'],
    tail: 'none',
    face: 'penguin',
    food: 'shrimp',
    body: { dusk: 1 },
    feet: { tone: 'orange' },
    frames: 'red'
  },
  bird: {
    shapes: ['round', 'tall'],
    markings: ['none', 'spots'],
    ears: ['crest'],
    tail: 'fan',
    face: 'beak',
    food: 'seeds',
    feet: { tone: 'orange', width: 2 }
  },
  fish: {
    shapes: ['round'],
    markings: ['none', 'stripes', 'spots'],
    ears: ['dorsal'],
    tail: 'fin',
    face: 'fish',
    food: 'worm',
    extra: { height: -2 },
    feet: { width: 0 },
    paws: 'accent'
  },
  pig: {
    shapes: ['round', 'mochi', 'bean'],
    markings: ['none', 'spots'],
    ears: ['piggy'],
    tail: 'curl',
    face: 'snout',
    food: 'apple'
  },
  bunny: {
    shapes: ['round', 'pear'],
    markings: ['none', 'patch', 'socks'],
    ears: ['bunny'],
    tail: 'pom',
    face: 'bunny',
    food: 'carrot'
  },
  fox: {
    shapes: ['round', 'pear'],
    markings: ['none', 'socks'],
    ears: ['fox'],
    tail: 'bushy',
    face: 'fox',
    food: 'grapes'
  },
  dragon: {
    shapes: ['round', 'bean', 'pear'],
    markings: ['none', 'spots'],
    ears: ['horns'],
    tail: 'spade',
    face: 'dragon',
    food: 'chili'
  },
  bull: {
    shapes: ['round', 'bean', 'mochi'],
    markings: ['none', 'patch', 'spots'],
    ears: ['bull'],
    tail: 'tasselled',
    face: 'bull',
    food: 'hay'
  },
  robot: {
    shapes: ['box'],
    markings: ['none'],
    ears: ['robot'],
    tail: 'cable',
    face: 'robot',
    food: 'battery',
    feet: { tone: 'iron' },
    frames: 'red'
  },
  alien: {
    shapes: ['pear', 'tall'],
    markings: ['none', 'spots'],
    ears: ['alien'],
    tail: 'none',
    face: 'alien',
    food: 'donut'
  },
  plain: {
    shapes: ['round', 'bean', 'mochi'],
    markings: ['none', 'spots', 'socks'],
    ears: ['antenna', 'sprout', 'tuft', 'curl'],
    tail: 'flag',
    face: 'plain',
    food: 'cookie',
    coin: true
  }
}

export const speciesOf = (species) => PIXEL_SPECIES[species] ?? PIXEL_SPECIES.plain

export const isDrawn = (species) => Boolean(PIXEL_SPECIES[species]) && species !== 'plain'

export const shiftAll = (parts, dx, dy) => parts.map((cells) => shifted(cells, dx, dy))
