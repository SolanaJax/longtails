import { BRAND_HATS } from '@/app/components/pet/hero/things'
import { artOf, outlined, shifted } from '@/app/components/pet/pixel/grid'
import {
  ballOf,
  bowlOf,
  foodOf,
  friendOf,
  onFloor,
  paperOf,
  puffOf,
  shiverOf,
  sparkleOf,
  suitcaseOf,
  thoughtOf
} from '@/app/components/pet/pixel/props'
import { neckOf, wearOf } from '@/app/components/pet/pixel/wear'
import { SHARED } from '@/app/components/pet/pixel/tone'
import { wearPixels } from '@/app/components/pet/sprite/colour'

const KNIT = { p: 'blush', t: 'tongue', m: 'mouth', h: 'white' }

const glasses = ([x, y, gap], dark) => {
  const rim = ['.#####.', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '.#####.']
  const lens = ['#######', '#cBBBB#', '#BcBBB#', '#BBBBB#', '#BBBBB#', '.#####.']
  const legend = { '#': 'ink', c: 'blueLight', B: 'blueDeep' }
  const pair = gap ? [x - gap, x + gap] : [x]
  const bridge = gap ? x - gap + 3 : x - 8
  const length = gap ? 2 * gap - 5 : 6

  return [
    ...pair.flatMap((a) => artOf(dark ? lens : rim, legend, a - 3, y - 3)),
    ...artOf(['#'.repeat(length)], legend, bridge, y)
  ]
}

const accessory = (item, frame, look) => {
  const [middle, top] = frame.hat
  const [x, y, gap, drop] = frame.eye
  const [left, right, row] = frame.neck
  const reach = look.species === 'frog' ? 13 : 10

  if (item === 'scarf') {
    const body = {
      middle: Math.round((left + right) / 2),
      leftAt: () => left,
      rightAt: () => right,
      bottom: Math.min(row + 7, 40)
    }

    return neckOf(item, { body, anchors: { eyeY: row - 3, mouthY: row - 2 } })
  }

  if (item === 'collar' || item === 'leash') {
    const band = wearPixels(frame, 'collar')
    if (item === 'collar') return band

    const line = Array.from({ length: 43 - right }, (_, i) => {
      return [right + i, row - Math.max(0, i - 6), 'redDeep']
    })

    return [...line, ...band]
  }

  if (item === 'glasses' || item === 'shades') return glasses(frame.eye, item === 'shades')

  if (item === 'hat' && look.famous.hat === 'knit') {
    return artOf(BRAND_HATS.knit.rows, KNIT, middle - 6, top - 4)
  }

  const body = {
    middle,
    leftAt: (v) => middle - (v < top + 3 ? 7 : reach),
    rightAt: (v) => middle + (v < top + 3 ? 7 : reach)
  }

  const anchors = { middle, eyeX: x - gap, eyeY: y, mouthY: y + drop }

  return wearOf(item, { middle, body, anchors, top, headTop: top })
}

export const wardrobe = (items, frame, look) => items.flatMap((item) => {
  const cells = accessory(item, frame, look)
  const dx = Math.min(0, 43 - Math.max(...cells.map(([x]) => x)))
  const dy = Math.max(0, -Math.min(...cells.map(([, y]) => y)))

  return shifted(cells, dx, dy)
})

const EAR_SHAPES = {
  pointed: ['..d...', '.dbd..', 'dbbbd.', 'dbppbd', 'dbppbb'],
  floppy: ['.ddddd', 'dbbbbb', 'dbsbbb', 'dbssbb', 'dbssd.', '.ddd..'],
  round: ['.dddd.', 'dbbbbd', 'dbppbd', 'dbppbd', '.dbbb.'],
  long: ['.dd..', 'dbbd.', 'dbpbd', 'dbpbd', 'dbpbd', 'dbpbd', 'dbbbd'],
  antennae: ['.gg.', 'gggg', '.gg.', '.d..', '.d..', '.d..', '.d..']
}

const MARKS = {
  blaze: ['..cc..', '.cwwc.', '.cwwc.', 'ccwwcc', 'ccwwcc'],
  spots: ['bbbbb', 'mbbmm', 'MMbbM', 'bbbbb'],
  stripes: ['mbmbm', 'mbmbm', 'MbMbM'],
  none: ['bbbbb', 'bbbbb', 'bbbbb', 'bbbbb'],
  tufts: ['bbbbb', 'bbbbb', 'ccbcc', 'cbbbc']
}

export const identity = (look, frame, tones, action) => {
  if (look.species || action === 'sulk') return []

  const { parts, ears } = look.famous
  if (!parts) return []

  const [x, y] = frame.hat
  const hue = ears === 'cream' ? SHARED.cream : ears
  const legend = { ...tones, b: hue || tones.b, m: hue || tones.m }
  const shape = EAR_SHAPES[parts.ears]
  const marks = artOf(MARKS[parts.marking], { ...tones, m: legend.m }, x - 2, y + 1)
  const right = shape.map((row) => [...row].reverse().join(''))
  const top = y - shape.length + 2

  return [
    ...outlined(artOf(shape, legend, x - 11, top), 'ink'),
    ...outlined(artOf(right, legend, x + 5, top), 'ink'),
    ...marks
  ]
}

const snack = ({ eating }, look, frame, phase) => {
  const [x, y, , drop] = frame.eye
  const count = eating.pieces
  const row = y + drop
  const cells = foodOf(look.food, { x: x + phase * 4, y: row + 4 + phase * 3 })

  for (let i = 1; i < count; i++) {
    cells.push(...foodOf(look.food, { x: 4 + (i - 1) * 7, y: 37 }))
  }

  return cells
}

export const extras = (pose, look, frame, phase) => {
  const cells = []
  const [x, y] = frame.eye
  const [left, right, row] = frame.neck
  const floor = (art, side) => shifted(onFloor(art, side), side === 'right' ? 16 : 0, 13)

  if (pose.floor.gift) {
    const bow = ['.rr.rr.', '.yriry.', 'YYyrYYY', 'rrrirrr', 'gyyrgyg', 'gggrggg', 'gggrggg']
    const ribbon = { r: 'red', i: 'redDeep', Y: 'goldLight', g: 'orange', y: 'gold' }
    const box = outlined(artOf(bow, ribbon, 0, 0), 'ink')
    const side = pose.floor.gift.side

    cells.push(...floor(box, side), ...sparkleOf(side === 'right' ? 39 : 4, 28))
  }

  if (pose.has('packing')) cells.push(...floor(suitcaseOf(), 'right'))
  if (pose.has('news')) cells.push(...paperOf({ x: 6, y: 28 }))
  if (pose.has('stuck')) cells.push(...shifted(ballOf({ footX: 14, footY: 23 }), 0, 13))
  if (pose.has('crowd')) {
    cells.push(...shifted(friendOf('left'), 0, 12), ...shifted(friendOf('right'), 16, 12))
  }

  if (pose.has('nervous')) {
    const body = { middle: x, leftAt: () => left - 6, rightAt: () => right + 5 }
    cells.push(...shiverOf({ body, y: row }, phase % 2))
  }

  if (pose.stage === 'elder') {
    const gap = frame.eye[2]
    for (const a of gap ? [x - gap, x + gap] : [x]) {
      cells.push(...artOf(['.www.', 'wwccc'], { w: 'white', c: 'grey' }, a - 2, y - 5))
    }
  }

  if (pose.eating) cells.push(...snack(pose, look, frame, phase))
  else if (pose.floor.bowl) cells.push(...floor(bowlOf(), pose.floor.bowl.side))

  if (pose.appetite === 'hungry' && !pose.eating) {
    cells.push(...shifted(thoughtOf(look.food), 15, 1))
  }

  if (pose.appetite === 'full') cells.push(...puffOf({ x: 36, y: 15 }))
  if (pose.appetite === 'peckish') cells.push(...foodOf(look.food, { x: 37, y: 36 }))

  return cells
}
