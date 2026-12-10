import { bodyOf } from '@/app/components/pet/pixel/body'
import { eyesOf } from '@/app/components/pet/pixel/face'
import { flatten, outlined, shifted } from '@/app/components/pet/pixel/grid'
import { GROUND, MIDDLE } from '@/app/components/pet/pixel/scene'
import { shadowOf, zOf, ZZZ } from '@/app/components/pet/pixel/props'

// An egg: a speckled shell whose cap has lifted a little, with the hatchling's eyes peeking out
// of the gap. The shell's pattern comes from the same marking as the grown pet.

const EGG = { width: 13, height: 16, look: { top: 2, bottom: 2.4, narrowTop: 0.72 } }

const CAP_LIFT = 2

const SPECKLES = [[-3, 8], [2, 10], [-1, 12], [3, 6], [-4, 11], [1, 7]]

const PATTERNS = {
  none: (egg) => SPECKLES.map(([dx, dy]) => [egg.middle + dx, egg.top + dy, 'shade']),
  spots: (egg) => [[-3, 8], [2, 10], [3, 6]].flatMap(([dx, dy]) => [
    [egg.middle + dx, egg.top + dy, 'shade'],
    [egg.middle + dx + 1, egg.top + dy, 'shade'],
    [egg.middle + dx, egg.top + dy + 1, 'shade'],
    [egg.middle + dx + 1, egg.top + dy + 1, 'shade']
  ]),
  stripes: (egg) => {
    const isStripe = ([x, y]) => [10, 11].includes(y - egg.top - (x % 2))

    return egg.cells
      .filter(isStripe)
      .map(([x, y]) => [x, y, 'shade'])
  }
}

const patternOf = (egg, marking) => (PATTERNS[marking] ?? PATTERNS.none)(egg)

// The shell breaks along a zigzag a third of the way down.
const crackOf = (egg) => (x) => egg.top + 5 + ((x + 1) % 2)

/**
 * @param {Object} options
 * @param {Object} options.pose
 * @param {Object} options.look
 */
export const eggSceneOf = ({ pose, look }) => {
  const egg = bodyOf({ size: EGG, middle: MIDDLE, ground: GROUND })
  const crack = crackOf(egg)
  const isCap = ([x, y]) => y < crack(x)
  const isShell = (cell) => !isCap(cell)
  const isGap = ([x, y]) => y >= crack(x) - CAP_LIFT && y < crack(x)
  const shell = egg.cells.filter(isShell).map(([x, y]) => [x, y, 'light'])
  const cap = shifted(egg.cells.filter(isCap).map(([x, y]) => [x, y, 'light']), 0, -CAP_LIFT)
  const hatchling = egg.cells.filter(isGap).map(([x, y]) => [x, y, 'body'])
  const pattern = patternOf(egg, look.marking).filter(isShell)
  const capPattern = shifted(patternOf(egg, look.marking).filter(isCap), 0, -CAP_LIFT)
  const anchors = { middle: egg.middle, eyeX: egg.middle - 3, eyeY: egg.top + 4 }
  const { open, shut } = eyesOf(pose.face, anchors)

  const still = flatten([
    ...outlined(hatchling),
    ...outlined(shell),
    ...pattern,
    ...outlined(cap),
    ...capPattern
  ])

  const sleep = pose.asleep
    ? [
      { key: 'z', cells: zOf(ZZZ.big, egg.middle + 5, egg.top - 5), className: 'lt-z' },
      {
        key: 'z-small',
        cells: zOf(ZZZ.small, egg.middle + 10, egg.top - 8),
        className: 'lt-z lt-z-late'
      }
    ]
    : []

  return {
    shadow: { key: 'shadow', cells: shadowOf({ middle: egg.middle, y: GROUND + 1, half: 5 }) },
    egg: [
      { key: 'egg', cells: still },
      { key: 'eyes', cells: open, className: shut ? 'lt-blink-open' : null },
      shut && { key: 'shut', cells: shut, className: 'lt-blink-shut', hidden: true }
    ].filter(Boolean),
    front: sleep
  }
}
