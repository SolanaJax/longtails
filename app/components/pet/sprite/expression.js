import { formatChange } from '@/app/lib/format'

// Calm spans both sides of zero. Give small moves a slight curve, using the same rounding
// as the price badge. A stablecoin's face tracks its peg, not the sign of a daily move.
export const expressionOf = (state, mood) => {
  if (mood !== 'calm') return mood
  if (state.isStablecoin) return null

  const value = state.vitals?.find((row) => row.key === 'change24h')?.value
  if (!Number.isFinite(value)) return null
  if (formatChange(value) === '0%') return 'flat'

  return value > 0 ? 'up' : 'down'
}

const MOUTHS = {
  devastated: ['..#####..', '.#######.', '##ooooo##', '#ooooooo#', '#rrrtrrr#', '.#######.'],
  sad: ['..###..', '.#####.', '##ccc##', '#ccccc#'],
  worried: ['..###..', '.##c##.', '.#ccc#.'],
  down: ['cc###cc', 'c#ccc#c', '#ccccc#'],
  flat: ['ccccccc', 'c#####c', 'ccccccc'],
  up: ['#ccccc#', 'c#ccc#c', 'cc###cc'],
  happy: ['#ccccc#', '##ccc##', '.#####.', '..###..'],
  ecstatic: ['#########', '##ooooo##', '.#orrro#.', '.##ttt##.', '..#####..']
}

const TEAR = ['BBBBB', 'BwwAB', 'BwAAB', 'BAAAB', '.BAAB', '.BAB.', '..B..']
const STREAM = ['BBBBB', 'BwAAB', 'BwAAB', 'BAAAB', 'BAAwB', 'BAAAB', 'BwAAB', 'BAAAB', '.BBB.']
const INK = { '#': '#251a32', B: '#1263bd', A: '#53dfff', w: '#ffffff' }

// All front-facing frames carry the eye centre, eye spacing and distance to the mouth.
// Follow those anchors through breaths and head tilts, including stills and small portraits.
export const drawExpression = (actor, frame, put) => {
  const { expression, kind, tones } = actor
  const mouth = MOUTHS[expression]
  if (!mouth) return

  const [x, y, gap, drop] = frame.eye
  if (!gap) return

  const screen = kind === 'robot'
  const ink = screen ? { ...INK, '#': tones.q, c: tones.z } : INK
  const paint = (rows, middle, top) => {
    const left = middle - Math.floor(rows[0].length / 2)
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j += 1) {
        const slot = row[j]
        if (slot === '.') continue
        put(left + j, top + i, ink[slot] ?? tones[slot])
      }
    })
  }

  // Clear the frog's wide resting mouth before drawing a shorter expression.
  if (kind === 'frog') {
    for (let i = -8; i <= 8; i += 1) {
      put(x + i, y + drop - 1, tones.c)
      put(x + i, y + drop, tones.c)
    }
  }

  if (expression === 'worried') {
    // Lift the inner ends of the brows, even on a young pet's smaller head.
    paint(['...##', '.###.', '##...'], x - gap, y - 5)
    paint(['##...', '.###.', '...##'], x + gap, y - 5)
  }

  const crying = expression === 'sad' || expression === 'devastated'
  if (crying) {
    const tear = expression === 'sad' ? TEAR : STREAM
    for (const side of [-1, 1]) paint(tear, x + side * Math.max(gap, 5), y + 2)
  }

  paint(mouth, x, y + drop - 1)
}
