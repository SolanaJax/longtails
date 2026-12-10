import { artOf, flipped } from '@/app/components/pet/pixel/grid'

// Each kind of face: where its eyes, nose and mouth sit, which mouths it uses (face.js), and
// what is painted on the body round them: a muzzle, a beak, a snout, a panda's eye patches.
// Painted parts have no outline of their own; they sit on the body like fur.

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
  n: 'night',
  r: 'red',
  g: 'gold',
  x: 'ironLight',
  X: 'iron'
}

const art = (rows, left, top) => artOf(rows, LEGEND, left, top)

const bothSides = (cells, middle) => [...cells, ...flipped(cells, middle)]

// Centred on the middle column, top row on `top`.
const centred = (rows, middle, top) => art(rows, middle - Math.floor(rows[0].length / 2), top)

// The light patch round a dog's or a bear's nose, with the nose on top.
const muzzleOf = ({ middle, noseY }, wide) => {
  const rows = wide
    ? ['.lllll.', 'lllllll', 'lllllll', '.lllll.']
    : ['.lll.', 'lllll', 'lllll', '.lll.']

  return [
    ...centred(rows, middle, noseY - 1),
    ...art(['iii'], middle - 1, noseY)
  ]
}

// A cat's pink nose and whiskers poking out past its cheeks.
const whiskersOf = ({ middle, eyeY }, body) => {
  const whiskers = [eyeY + 3, eyeY + 4].flatMap((y) => {
    const edge = body.leftAt(y)

    return [[edge - 2, y, 'line'], [edge - 1, y, 'line']]
  })

  return [...whiskers, ...flipped(whiskers, middle)]
}

const pinkNoseOf = ({ middle, eyeY }) => [[middle, eyeY + 2, 'blush']]

// Dark patches round a panda's eyes. The eyes' white shine still shows on them.
const pandaPatchesOf = ({ middle, eyeX, eyeY }) => {
  return bothSides(art(['.nn.', 'nnnn', 'nnnn', '.nn.'], eyeX - 1, eyeY - 1), middle)
}

// A monkey's bare face: round round each eye, joined over the nose, narrowing to the chin.
const facePlateOf = ({ middle, eyeX, eyeY }) => {
  const half = middle - eyeX + 1
  const halves = [half - 1, half, half, half - 1, half - 2, half - 3]

  return halves.flatMap((rowHalf, row) => {
    const y = eyeY - 1 + row
    const across = Array.from({ length: rowHalf * 2 + 1 }, (_, index) => middle - rowHalf + index)
    const isNotch = (x) => row === 0 && Math.abs(x - middle) <= 1

    return across.filter((x) => !isNotch(x)).map((x) => [x, y, 'light'])
  })
}

// A penguin's white front: from over its eyes to its feet, a little in from its sides, with a
// dip in the middle at the top like a mask. When it turns its head, the front moves with it
// but stays inside its body.
const penguinFrontOf = ({ middle, eyeY }, body) => {
  const rows = Array.from({ length: body.bottom - eyeY + 2 }, (_, index) => eyeY - 1 + index)

  return rows.flatMap((y) => {
    const half = Math.max(1, body.middle - body.leftAt(y) - 2)
    const across = Array.from({ length: half * 2 + 1 }, (_, index) => middle - half + index)
    const isDip = (x) => y === eyeY - 1 && Math.abs(x - middle) <= 1
    const isInside = (x) => x > body.leftAt(y) && x < body.rightAt(y)
    const isWhite = (x) => isInside(x) && !isDip(x)

    return across.filter(isWhite).map((x) => [x, y, 'white'])
  })
}

// A pig's snout, with the mouth under it.
const snoutOf = ({ middle, noseY }) => centred(['.sss.', 'sLsLs', '.sss.'], middle, noseY - 1)

// A fox's white chest.
const chestOf = (body) => centred(['.lll.', 'lllll', 'lllll'], body.middle, body.bottom - 3)

// A dragon's belly plates.
const PLATES = ['.lll.', 'sssss', 'lllll', 'sssss']

const platesOf = (body) => centred(PLATES, body.middle, body.bottom - 4)

const nostrilsOf = ({ middle, eyeY }) => [
  [middle - 1, eyeY + 2, 'line'],
  [middle + 1, eyeY + 2, 'line']
]

// A fish's gill: a little arc behind its eye.
const gillOf = ({ middle, eyeX, eyeY }) => {
  return bothSides(art(['s.', '.s', 's.'], eyeX - 3, eyeY + 1), middle)
}

// A robot's face is a dark screen with rounded corners; its eyes and mouth glow on it.
const screenOf = ({ middle, eyeX, eyeY, mouthY }) => {
  const half = middle - eyeX + 2
  const rows = Array.from({ length: mouthY - eyeY + 6 }, (_, index) => eyeY - 2 + index)
  const last = rows.at(-1)

  return rows.flatMap((y) => {
    const corner = y === rows[0] || y === last ? 1 : 0
    const across = Array.from({ length: (half - corner) * 2 + 1 }, (_, index) => {
      return middle - half + corner + index
    })

    return across.map((x) => [x, y, 'night'])
  })
}

// A bull's big pale muzzle with two nostrils and a gold ring through its nose.
const BULL_MUZZLE = ['.lllll.', 'lllllll', 'lLlllLl', 'llglgll', 'llgggll', '.lllll.']

const bullMuzzleOf = ({ middle, noseY }) => centred(BULL_MUZZLE, middle, noseY - 2)

const inkNoseOf = ({ middle, noseY }) => art(['iii'], middle - 1, noseY)

// What each face paints on the body, from the anchors and the body.
const PAINTS = {
  none: () => [],
  muzzle: (anchors, body) => muzzleOf(anchors, body.width >= 21),
  cat: (anchors, body) => [...pinkNoseOf(anchors), ...whiskersOf(anchors, body)],
  panda: (anchors) => [...pandaPatchesOf(anchors), ...inkNoseOf(anchors)],
  monkey: (anchors) => [...facePlateOf(anchors), ...nostrilsOf(anchors)],
  penguin: (anchors, body) => penguinFrontOf(anchors, body),
  fish: (anchors) => gillOf(anchors),
  snout: (anchors) => snoutOf(anchors),
  bunny: (anchors) => pinkNoseOf(anchors),
  fox: (anchors, body) => [...muzzleOf(anchors, false), ...chestOf(body)],
  dragon: (anchors, body) => [...nostrilsOf(anchors), ...platesOf(body)],
  bull: (anchors) => bullMuzzleOf(anchors),
  robot: (anchors) => screenOf(anchors)
}

// `mouths` is the mouth set in face.js; `nose` and `mouth` are rows under the eyes. `glow` is
// the colour the eyes, brows and mouth take on a dark face; `eyes` is a set of eyes in face.js.
const face = (mouths, nose, mouth, paint = 'none') => ({
  mouths,
  nose: (eyeY) => eyeY + nose,
  mouth: (eyeY) => eyeY + mouth,
  paint: PAINTS[paint]
})

export const FACES = {
  plain: face('plain', 3, 3),
  muzzle: face('muzzle', 3, 3, 'muzzle'),
  cat: face('cat', 3, 3, 'cat'),
  wide: { ...face('wide', 3, 4), eyesHigh: true },
  panda: face('muzzle', 3, 3, 'panda'),
  monkey: face('plain', 2, 3, 'monkey'),
  penguin: face('beak', 2, 2, 'penguin'),
  beak: face('beak', 2, 2),
  fish: face('plain', 3, 3, 'fish'),
  snout: face('plain', 3, 5, 'snout'),
  bunny: face('cat', 3, 3, 'bunny'),
  fox: face('muzzle', 3, 3, 'fox'),
  dragon: face('plain', 3, 3, 'dragon'),
  bull: face('plain', 3, 6, 'bull'),
  robot: { ...face('plain', 3, 3, 'robot'), glow: 'tear' },
  alien: { ...face('plain', 3, 3), eyes: 'big' }
}

export const faceKindOf = (face) => FACES[face] ?? FACES.plain
