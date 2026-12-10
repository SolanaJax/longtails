import { PHYSICS, TREAT, paceOfEnergy, startOf, stepRun } from '@/app/lib/run/physics'
import { planBot, walkLevel } from '@/app/lib/run/plan'

// Builds a walk from a token's last 24 hours of prices. Pure: the same points always make the
// same level. The day is cut into 32 columns of 45 minutes, each at the height of its price.
// A small move is a slope, a big rise a wall to jump and a big fall a cliff, a hole or a leap.
// The day's biggest rises are springs and its biggest falls holes, each with a sign that says
// how much the price really moved there. How tall the whole level is follows how much the coin
// moved, at the same scale for every coin: a 1% day is a stroll, a 50% day several screens tall.
//
// Pickups are placed by walking the level's own plan (see plan.js): every one sits on a path a
// player can take, and the ones that plan does not reach are left out. Most are crumbs. Four are
// real treats, on the hardest lines: over the biggest hole, at the top of a spring's high bounce,
// at the day's high and over a wide pit. Pits on plain ground must be jumped: walking on is a fall.
// Thorns hang where a careless jump goes, never where a good walk does.

export const LEVEL = {
  COLUMNS: 32,
  COLUMN: 28,

  // Flat ground before the chart, long enough that nothing can hurt the pet in its first
  // seconds (see SAFE_REACH).
  RUNWAY_BEFORE: 8,
  RUNWAY_AFTER: 1,

  // The day's range against its first price: under FLAT_BELOW the ground is flat, above it
  // every 1% is PER_PERCENT grid pixels of height, up to MAX_HEIGHT. From WILD_AT it is a wild
  // day.
  FLAT_BELOW: 0.005,
  PER_PERCENT: 8,
  MAX_HEIGHT: 900,
  WILD_AT: 0.3,

  // A wall taller than this would not clear even with a held jump, so a steeper rise is spread
  // over the next columns. A spring can throw the pet up to SPRING_MAX.
  MAX_RISE: 22,
  SPRING_MAX: 48,

  // Rises up to SLOPE_RISE are slopes, walked up. Falls from CLIFF_FALL are cliffs. Walls up
  // to TAP_WALL take a hop, taller ones a held jump.
  SLOPE_RISE: 6,
  CLIFF_FALL: 8,
  TAP_WALL: 14,

  // A hole opens at the edge of a cliff, with a lip after it.
  HOLE_MIN: 10,
  HOLE_MAX: 16,
  LIP: 6,

  // Where a good jump starts, as the gap between the feet and the obstacle.
  WALL_LEAD: { hop: 10, high: 18 },
  HOLE_LEAD: 4,

  // A rise needs at least this to get a spring; its pad is this wide. A day gets one more
  // spring for every SPRING_EVERY of height, up to MAX_SPRINGS.
  SPRING_MIN: 2,
  PAD: 16,
  SPRING_EVERY: 120,
  MAX_SPRINGS: 5,

  // A pit on plain ground is this wide and starts this far into its column. The plan jumps it
  // from PIT_LEAD before it, early enough that a press up to LATE_ROOM later still clears it.
  PIT: 14,
  PIT_FROM: 10,
  PIT_LEAD: 8,
  LATE_ROOM: 14,

  // A thorn hangs this high over the ground: over a walking pet's head, in a jump's way.
  THORN_LIFT: 24,

  // Real treats on a walk.
  REAL_TREATS: 4,

  // The earth goes this far below the lowest ground.
  DEPTH: 90,

  // A column is tinted green or red when its price moved more than this share of the day's range.
  TINT_SHARE: 0.02
}

const HOUR = 60 * 60 * 1000

// A flat day's strip still shows its tiny wiggle, just very small.
const MIN_SPREAD = 0.06

const {
  COLUMNS,
  COLUMN,
  RUNWAY_BEFORE,
  RUNWAY_AFTER,
  FLAT_BELOW,
  PER_PERCENT,
  MAX_HEIGHT,
  WILD_AT,
  MAX_RISE,
  SPRING_MAX,
  SLOPE_RISE,
  CLIFF_FALL,
  TAP_WALL,
  HOLE_MIN,
  HOLE_MAX,
  LIP,
  WALL_LEAD,
  HOLE_LEAD,
  SPRING_MIN,
  PAD,
  SPRING_EVERY,
  MAX_SPRINGS,
  PIT,
  PIT_FROM,
  PIT_LEAD,
  LATE_ROOM,
  THORN_LIFT,
  REAL_TREATS,
  DEPTH,
  TINT_SHARE
} = LEVEL

// A WILD_AT day fills the chart strip.
const FULL_STRIP = WILD_AT * 100 * PER_PERCENT

const {
  FOOT,
  BODY_HALF,
  BODY_HEIGHT,
  TREAT_RADIUS,
  STEP,
  PAD_EARLY,
  SPRING_AIR,
  SUPER_AIR,
  THORN_HALF_X,
  THORN_HALF_Y,
  THORN_TREAT_REACH
} = PHYSICS

const LAST_COLUMN = RUNWAY_BEFORE + COLUMNS + RUNWAY_AFTER - 1

// A slope climbs one pixel every two, and never takes more than this of the two columns.
const MAX_RAMP = COLUMN - 6

const WALK_HEIGHT = 8
const BODY_MIDDLE = BODY_HEIGHT / 2

// Just over the head: out of reach on foot, still touched by the top of a hop.
const HEAD_HEIGHT = BODY_HEIGHT + 1

// A pickup at the top of a held jump sits this far over the feet there: a hold of about a third of
// a second gets it (by 385 ms of timing or more), a press let go within 0.2 s does not.
const TOP_LIFT = 16

// Over a pit, the tap's crumbs sit this far over the feet.
const PIT_LIFT = 14

// The highest a treat can be over the ground and still be touched while walking, and while
// hopping (a hop tops out at 15).
const FOOT_REACH = BODY_HEIGHT + TREAT_RADIUS
const HOP_REACH = FOOT_REACH + 16

// Groups of pickups on plain ground, one every second column, in this order. A pit has to be
// jumped, a hop is an air line worth a hop, a reach is a wide pit with a line up high for a held
// jump, and a high is that line over plain ground.
const GROUPS = [
  'pit',
  'reach',
  'pit',
  'hop',
  'pit',
  'reach',
  'pit',
  'pit',
  'hop',
  'reach'
]

const GROUP_EVERY = 2
const HELD_GROUPS = ['high', 'reach']
const PIT_GROUPS = ['pit', 'reach']

// Without flat ground for its pit, a group is the same jump without one.
const WITHOUT_PIT = { pit: 'hop', reach: 'high' }

// Springs stand at least this many columns apart.
const SPRINGS_APART = 6

// The two biggest falls with a hole get a sign.
const SIGNED_HOLES = 2

const DAY = 24 * HOUR

const isPoint = (point) => Number.isFinite(point?.t) && Number.isFinite(point?.close)

const byTime = (a, b) => a.t - b.t

const isNewTime = (point, index, list) => index === 0 || point.t !== list[index - 1].t

/**
 * Usable points, oldest first, one per time.
 * @param {{ t: number, close: number }[]} points
 */
export const cleanPoints = (points) => {
  return (points ?? []).filter(isPoint).sort(byTime).filter(isNewTime)
}

const closeAt = (points, t) => {
  const after = points.findIndex((point) => point.t >= t)
  if (after === -1) return points.at(-1).close
  if (after === 0) return points[0].close

  const a = points[after - 1]
  const b = points[after]

  return a.close + (b.close - a.close) * (t - a.t) / (b.t - a.t)
}

const FLAT_DAY = [{ t: 0, close: 1 }, { t: 24 * HOUR, close: 1 }]

/**
 * How tall the level is for a day whose range is `share` of its first price: the same height
 * for every 1%, no curve, so a big day really is a long way up or down.
 * @param {number} share
 */
export const heightOfMove = (share) => {
  if (!(share > FLAT_BELOW)) return 0

  return Math.min(MAX_HEIGHT, Math.round(share * 100 * PER_PERCENT))
}

/**
 * Only the points inside the last 24 hours, counted back from the last one.
 * @param {{ t: number, close: number }[]} points Clean, oldest first
 */
export const lastDayOf = (points) => {
  if (points.length === 0) return points

  const from = points.at(-1).t - DAY
  const isInDay = (point) => point.t >= from

  return points.filter(isInDay)
}

const columnClosesOf = (points) => {
  const first = points[0].t
  const span = points.at(-1).t - first

  return Array.from({ length: COLUMNS }, (_, index) => {
    const t = first + (index + 0.5) / COLUMNS * span

    return { t, close: closeAt(points, t) }
  })
}

// How much the price moved into each column, in percent of the price before it.
const movesOf = (closes, firstClose) => closes.map(({ close }, index) => {
  const before = index === 0 ? firstClose : closes[index - 1].close

  return before > 0 ? (close - before) / before * 100 : 0
})

// After a wall the next rise is a slope, so there is room to land and take off again. A
// spring's throw is longer and needs three.
const CALM_AFTER = { wall: 1, spring: 3 }

// A deep fall lands further on (the pet floats down, and may have leapt off the edge), so the
// ground after it stays calm as far as it can come down.
const calmAfterFall = (fall) => Math.ceil(fallReachOf(fall) / COLUMN)

// Heights follow the price, but a rise never outgrows a held jump (or a spring's throw), and a
// wall or a spring always has calm ground after it. The rest of a rise carries over.
const heightsOf = ({ closes, min, max, height, springs }) => {
  const range = max - min
  let previous = null
  let calm = 0

  return closes.map(({ close }, index) => {
    const target = range > 0 && height > 0
      ? Math.round((close - min) / range * height)
      : 0

    const most = springs.has(index) ? SPRING_MAX : MAX_RISE
    const allowed = calm > 0 ? SLOPE_RISE : most
    const top = previous === null
      ? target
      : Math.min(target, previous + allowed)

    const rise = previous === null ? 0 : top - previous

    calm = Math.max(0, calm - 1)
    if (rise > SLOPE_RISE) calm = CALM_AFTER.wall
    if (springs.has(index)) calm = CALM_AFTER.spring
    if (rise <= -CLIFF_FALL) calm = Math.max(calm, calmAfterFall(-rise))

    previous = top

    return top
  })
}

const isFarFrom = (picked, apart) => (index) => {
  return picked.every((other) => Math.abs(other - index) >= apart)
}

// The day's biggest rises become springs: one, and more on a tall day. A spring needs a calm
// column before it for its pad.
const springsOf = ({ tops, moves, height }) => {
  const isCandidate = (index) => {
    const rise = tops[index] - tops[index - 1]
    const before = tops[index - 1] - tops[index - 2]

    return rise >= SPRING_MIN && before <= SLOPE_RISE && -before < CLIFF_FALL
  }

  const inside = (index) => index >= 2 && index < COLUMNS - 1
  const isSpring = (index) => inside(index) && isCandidate(index)

  const candidates = tops
    .map((_, index) => index)
    .filter(isSpring)
    .sort((a, b) => moves[b] - moves[a])

  const wanted = Math.min(MAX_SPRINGS, 1 + Math.floor(height / SPRING_EVERY))
  const picked = []

  // The springs after the first need a rise that would be a wall.
  const isBigEnough = (index) => picked.length === 0 || tops[index] - tops[index - 1] > SLOPE_RISE

  candidates.forEach((index) => {
    const fits = isFarFrom(picked, SPRINGS_APART)(index) && isBigEnough(index)

    if (picked.length < wanted && fits) picked.push(index)
  })

  return new Set(picked)
}

const tintOf = (change, range, flat) => {
  if (flat || range <= 0) return 'flat'

  const share = change / range
  if (share > TINT_SHARE) return 'up'
  if (share < -TINT_SHARE) return 'down'

  return 'flat'
}

const columnsOf = ({ tops, closes, firstClose, min, max, flat, moves }) => {
  const range = max - min
  const before = Array.from({ length: RUNWAY_BEFORE }, () => ({ top: tops[0], tint: 'flat' }))
  const after = Array.from({ length: RUNWAY_AFTER }, () => ({ top: tops.at(-1), tint: 'flat' }))

  const chart = tops.map((top, index) => {
    const previous = index === 0 ? firstClose : closes[index - 1].close

    return {
      top,
      tint: tintOf(closes[index].close - previous, range, flat),
      move: moves[index]
    }
  })

  return [...before, ...chart, ...after].map((column, index) => ({
    move: 0,
    ...column,
    index,
    x0: index * COLUMN,
    x1: (index + 1) * COLUMN
  }))
}

const isChartColumn = (index) => index >= RUNWAY_BEFORE && index < RUNWAY_BEFORE + COLUMNS

// What happens where column `index` starts.
const edgeOf = (columns, index, springs) => {
  if (index === 0) return { kind: 'flat', rise: 0 }

  const rise = columns[index].top - columns[index - 1].top
  if (springs.has(index)) return { kind: 'spring', rise }
  if (rise > SLOPE_RISE) return { kind: 'wall', rise }
  if (-rise >= CLIFF_FALL) return { kind: 'fall', rise }

  return { kind: rise === 0 ? 'flat' : 'slope', rise }
}

const CALM_EDGES = ['flat', 'slope']

const isCalm = (edge) => CALM_EDGES.includes(edge?.kind)

// Whether a column is where the pet may still be coming down from a deep fall just before it.
const isLandingAfterFall = (edges, index) => [1, 2, 3, 4].some((back) => {
  const edge = edges[index - back]

  return edge?.kind === 'fall' && back < calmAfterFall(-edge.rise)
})

const holeWidthOf = (fall) => {
  const width = Math.round(HOLE_MIN + (fall - CLIFF_FALL) * 0.1)

  return Math.min(HOLE_MAX, Math.max(HOLE_MIN, width))
}

// Cliffs walked up to calmly, with calm ground or another cliff after, can hold a hole. The two
// biggest falls are holes with a sign; after that every other one with calm ground to land on is
// a leap.
const cliffsOf = (columns, edges) => {
  const isCliff = (index) => {
    const ledge = index - 1
    const after = edges[index + 1]?.kind

    // A spring's throw lands up to three columns on, and a deep fall can float further: no hole
    // there.
    const isSpringBack = (back) => edges[ledge - back]?.kind === 'spring'
    const afterSpring = [0, 1, 2].some(isSpringBack)

    return edges[index].kind === 'fall' &&
      isChartColumn(ledge) &&
      isCalm(edges[ledge]) &&
      !afterSpring &&
      !isLandingAfterFall(edges, ledge) &&
      (isCalm(edges[index + 1]) || after === 'fall')
  }

  const isLedge = (index) => index > 0 && isCliff(index)
  const indices = columns.map((_, index) => index).filter(isLedge)
  const biggest = [...indices]
    .sort((a, b) => columns[a].move - columns[b].move)
    .slice(0, SIGNED_HOLES)

  const rest = indices.filter((index) => !biggest.includes(index))
  const leapsOk = (index) => {
    return isCalm(edges[index + 1]) && (isCalm(edges[index + 2]) || edges[index + 2] === undefined)
  }

  const isLeap = (index, order) => order % 2 === 0 && leapsOk(index)
  const leaps = rest.filter(isLeap)

  return {
    holes: indices.filter((index) => !leaps.includes(index)),
    signed: new Set(biggest),
    leaps: new Set(leaps)
  }
}

const holeOf = (columns, edges, index) => {
  const ledge = columns[index - 1]
  const width = holeWidthOf(-edges[index].rise)
  const x1 = ledge.x1 - LIP

  return { x0: x1 - width, x1, top: ledge.top, column: ledge.index }
}

// A slope's ramp sits across the edge, or wholly before it when a hole comes right after.
const rampOf = (column, edge, holeColumns) => {
  const width = Math.min(MAX_RAMP, Math.max(2, Math.abs(edge.rise) * 2))
  const from = holeColumns.has(column.index)
    ? column.x0 - width
    : column.x0 - Math.floor(width / 2)

  return { from, width }
}

const cellsOf = ({ columns, edges, holes, bump }) => {
  const cells = columns.flatMap((column) => Array.from({ length: COLUMN }, () => column.top))
  const tints = columns.flatMap((column) => Array.from({ length: COLUMN }, () => column.tint))
  const holeColumns = new Set(holes.map((hole) => hole.column))

  columns.forEach((column, index) => {
    const edge = edges[index]
    if (edge.kind !== 'slope') return

    const before = columns[index - 1].top
    const { from, width } = rampOf(column, edge, holeColumns)

    for (let x = from; x < from + width; x += 1) {
      cells[x] = Math.round(before + edge.rise * (x - from + 0.5) / width)
      tints[x] = column.tint
    }
  })

  holes.forEach((hole) => {
    for (let x = hole.x0; x < hole.x1; x += 1) cells[x] = null
  })

  if (bump) bump.cells.forEach(({ x, rise }) => { cells[x] += rise })

  return { cells, tints }
}

// On a flat day the biggest little rise gets a two pixel bump, and a sign.
const BUMP = [[8, 1], [9, 1], [10, 2], [11, 2], [12, 2], [13, 2], [14, 2], [15, 1], [16, 1]]

const bumpOf = (columns) => {
  const chart = columns.filter((column) => isChartColumn(column.index))
  const middle = chart[Math.floor(COLUMNS / 2)]
  const column = chart.reduce((best, each) => (each.move > best.move ? each : best), middle)

  return {
    column,
    cells: BUMP.map(([dx, rise]) => ({ x: column.x0 + dx, rise }))
  }
}

const middleOf = (column) => (column.x0 + column.x1) / 2

const fallOf = (edges, hole) => -edges[hole.column + 1].rise

const isDeeper = (edges) => (best, hole) => {
  return fallOf(edges, hole) > fallOf(edges, best) ? hole : best
}

// The hole at the day's biggest fall, or null.
const biggestHoleOf = (holes, edges) => {
  return holes.length > 0 ? holes.reduce(isDeeper(edges)) : null
}

// The plan presses for a spring's high bounce this far before its pad, as early as still counts,
// so a late press still gets it.
const PAD_PRESS = 1 - PAD_EARLY

// A walk-off fall this deep gets crumbs down the drop, at most FALL_CRUMBS, for a hop off its
// edge from LIP_HOP before it.
const LONG_FALL = 12
const FALL_CRUMBS = 10
const LIP_HOP = 8

const isLongFall = ({ edges, holes, leaps }) => {
  const holeLedges = new Set(holes.map((hole) => hole.column + 1))

  return (edge, index) => {
    const deep = edge.kind === 'fall' && -edge.rise >= LONG_FALL

    return deep && isChartColumn(index) && !holeLedges.has(index) && !leaps.has(index)
  }
}

// The plan: the jumps one good walk makes. Walls and holes as anyone would jump them, held over
// the biggest hole, a hop over every pit, hops and high jumps for the treat groups, a held leap
// from the very edge of every leap cliff, and a press by every spring's pad for the high bounce.
const planOf = ({ columns, edges, holes, groups, leaps, goldenWalls, springs }) => {
  const walls = columns.flatMap((column, index) => {
    const edge = edges[index]
    if (edge.kind !== 'wall') return []

    const high = edge.rise > TAP_WALL
    const lead = high ? WALL_LEAD.high : WALL_LEAD.hop
    const golden = !high && goldenWalls.has(index)

    return [{ x: column.x0 - lead - FOOT, hold: high || golden, golden }]
  })

  const biggest = biggestHoleOf(holes, edges)
  const hops = holes.map((hole) => ({ x: hole.x0 - HOLE_LEAD - FOOT, hold: hole === biggest }))
  const jumps = groups.flatMap((group) => (group.jump ? [group.jump] : []))
  const edgeLeaps = [...leaps].map((index) => ({ x: columns[index].x0 + 1, hold: true }))
  const bounces = springs.map((spring) => ({ x: spring.x0 + PAD_PRESS, hold: false, pad: true }))

  const lipHops = edges.flatMap((edge, index) => {
    const long = isLongFall({ edges, holes, leaps })(edge, index)

    return long ? [{ x: columns[index].x0 - LIP_HOP, hold: true }] : []
  })

  const all = [...walls, ...hops, ...jumps, ...edgeLeaps, ...bounces, ...lipHops]

  return all.sort((a, b) => a.x - b.x)
}

// The step of a walk at x: the first one at or past it.
const pathAt = (path, x) => {
  let low = 0
  let high = path.length - 1

  while (low < high) {
    const middle = Math.floor((low + high) / 2)

    if (path[middle].x < x) low = middle + 1
    else high = middle
  }

  return path[low]
}

// How far to each side a walking pet touches treats.
const ACROSS = BODY_HALF + TREAT_RADIUS

const groundNear = (cells, x) => {
  let best = -Infinity

  for (let cell = Math.floor(x - ACROSS); cell <= x + ACROSS; cell += 1) {
    const top = cells[Math.min(cells.length - 1, Math.max(0, cell))]
    if (top !== null && top > best) best = top
  }

  return best
}

const treatOf = (step, lift, fields) => ({
  x: step.x,
  y: step.y + lift,
  kind: 'crumb',
  golden: false,
  spot: null,
  fork: null,
  line: null,
  ...fields
})

// Treats on the plan's path, kept only where they are out of reach without the jump: higher
// than anyone walking nearby can touch (or the ground given as `floor`), or than a hop can for
// a high jump's treats. Never inside the ground.
const onPath = ({ path, cells, xs, lift, reach, fields, floor }) => xs.flatMap((x) => {
  const step = pathAt(path, x)
  const treat = treatOf(step, lift, fields)
  const under = cells[Math.floor(treat.x)] ?? -Infinity
  const walkedFrom = floor ?? groundNear(cells, treat.x)

  return treat.y > walkedFrom + reach && treat.y > under + TREAT_RADIUS ? [treat] : []
})

// Whether a walk touches a treat before it gets to `until`.
const touchedOnPath = (path, treat, until = Infinity) => path.some((step) => {
  if (step.x > until) return false

  const across = Math.abs(treat.x - step.x) <= ACROSS
  const below = treat.y >= step.y - TREAT_RADIUS
  const above = treat.y <= step.y + BODY_HEIGHT + TREAT_RADIUS

  return across && below && above
})

// A low-line treat counts only if the plain walk does not already touch it before the high line.
const untouchedBefore = (path, high) => (treat) => {
  return high.length > 0 && !touchedOnPath(path, treat, high[0].x)
}

// The middle one of a line, where a real treat can go.
const middleSpot = (treats, spot) => treats.map((treat, index) => {
  return index === Math.floor(treats.length / 2) ? { ...treat, spot } : treat
})

// Crumbs on the ground walking up to a pit, so the jump is asked for.
const LEAD_UP = [-18, -10]

const leadUpOf = ({ column, path, pit }) => LEAD_UP.flatMap((dx) => {
  const step = pathAt(path, pit.x0 + dx)

  return step.grounded ? [treatOf(step, WALK_HEIGHT, { group: `lead-${ column.index }` })] : []
})

const GROUP_PLACES = {
  pit: ({ column, path, cells, start, pit }) => [
    ...leadUpOf({ column, path, pit }),
    ...onPath({
      path,
      cells,
      xs: [start + 6, start + 11, start + 16],
      lift: PIT_LIFT,
      reach: FOOT_REACH,
      fields: { group: `pit-${ column.index }` }
    })
  ],
  reach: ({ column, path, cells, start, pit }) => [
    ...leadUpOf({ column, path, pit }),
    ...middleSpot(onPath({
      path,
      cells,
      xs: [start + 18, start + 24, start + 30],
      lift: TOP_LIFT,
      reach: HOP_REACH,
      fields: { group: `reach-${ column.index }`, golden: true }
    }), 'reach')
  ],
  hop: ({ column, path, cells, start }) => onPath({
    path,
    cells,
    xs: [start + 6, start + 12, start + 18],
    lift: HEAD_HEIGHT,
    reach: FOOT_REACH,
    fields: { group: `hop-${ column.index }` }
  }),
  high: ({ column, path, cells, start }) => middleSpot(onPath({
    path,
    cells,
    xs: [start + 18, start + 24, start + 30],
    lift: TOP_LIFT,
    reach: HOP_REACH,
    fields: { group: `high-${ column.index }`, golden: true }
  }), 'high')
}

const pitStartOf = (column) => column.x0 + PIT_FROM - PIT_LEAD

const GROUP_STARTS = {
  pit: pitStartOf,
  reach: pitStartOf,
  hop: (column) => middleOf(column) - 8,
  high: (column) => middleOf(column) - 14
}

// A pit needs level ground under it and a little to each side.
const PIT_EDGE = 3

const pitOf = (column) => {
  const x0 = column.x0 + PIT_FROM

  return { x0, x1: x0 + PIT, top: column.top, column: column.index, pit: true }
}

const hasFlatFor = (cells, pit) => {
  const tops = cells.slice(pit.x0 - PIT_EDGE, pit.x1 + PIT_EDGE)

  return tops.every((top) => top === pit.top)
}

// A held jump's group has plain ground walked before it, with no other group's jump, so a thorn
// can hang there for a jump made too early.
const hasRoomBefore = (groups) => (group) => groups.every((other) => {
  const held = HELD_GROUPS.includes(other.kind)
  const before = other.column.index - group.column.index

  return !held || before <= 0 || before > GROUP_EVERY
})

// Groups sit on plain ground every second column, taking turns through GROUPS. A group with a
// jump needs calm ground after it too, to land on; where there is none, the turn waits for the
// next group. The day's high gets a high one, golden. Pits go where the ground is flat.
// A new player's first jumps are taps: the walk's first held group is a plain one instead.
const FIRST_GROUP = { reach: 'pit', high: 'pit' }

const isHeldGroup = (group) => HELD_GROUPS.includes(group.kind)

const groupsOf = (ground) => {
  const all = allGroupsOf(ground)
  const firstHeld = all.findIndex(isHeldGroup)

  const groups = all.map((group, index) => {
    if (index !== firstHeld) return group

    return groupAt({ column: group.column, wanted: FIRST_GROUP[group.kind], cells: ground.cells })
  })

  return groups.filter(hasRoomBefore(groups))
}

const allGroupsOf = ({ columns, edges, busy, highColumn, cells }) => {
  const isPlain = (index) => {
    return isCalm(edges[index]) && isCalm(edges[index + 1]) && !busy.has(index)
  }

  const canLand = (index) => !busy.has(index + 1) && isCalm(edges[index + 2])
  let turn = 0

  return columns.flatMap((column) => {
    const { index } = column
    if (index < RUNWAY_BEFORE || index >= LAST_COLUMN || !isPlain(index)) return []

    const isHigh = index === highColumn && canLand(index)
    if (!isHigh && index % GROUP_EVERY !== 0) return []
    if (!canLand(index)) return []

    const wanted = isHigh ? 'high' : GROUPS[turn % GROUPS.length]

    if (!isHigh) turn += 1

    return [groupAt({ column, wanted, cells })]
  })
}

const groupAt = ({ column, wanted, cells }) => {
  const pit = PIT_GROUPS.includes(wanted) ? pitOf(column) : null
  const fits = pit === null || hasFlatFor(cells, pit)
  const kind = fits ? wanted : WITHOUT_PIT[wanted]

  const start = GROUP_STARTS[kind](column)
  const jump = { x: start, hold: HELD_GROUPS.includes(kind) }

  return { kind, column, start, jump, pit: fits ? pit : null }
}

const wallTreats = ({ columns, edges, path, cells }) => columns.flatMap((column, index) => {
  const edge = edges[index]
  if (edge.kind !== 'wall') return []

  const high = edge.rise > TAP_WALL
  const wall = column.x0

  // Only the low side counts: a stumble at the wall knocks these away before the rescue hop.
  return onPath({
    path,
    cells,
    xs: [wall - 8, wall + 2, wall + 12],
    lift: high ? BODY_MIDDLE : HEAD_HEIGHT,
    reach: FOOT_REACH,
    floor: columns[index - 1].top,
    fields: { group: `wall-${ index }` }
  })
})

// Every other wall small enough to hop has two golden treats over its top that only a held
// jump reaches.
const goldenWallsOf = (edges) => {
  const small = edges.flatMap((edge, index) => {
    return edge.kind === 'wall' && edge.rise <= TAP_WALL ? [index] : []
  })

  return new Set(small.filter((_, order) => order % 2 === 1))
}

const wallGoldTreats = ({ columns, path, cells, goldenWalls }) => {
  return [...goldenWalls].flatMap((index) => onPath({
    path,
    cells,
    xs: [columns[index].x0 + 8, columns[index].x0 + 14],
    lift: HEAD_HEIGHT,
    reach: HOP_REACH,
    floor: columns[index].top,
    fields: { group: `wall-${ index }`, golden: true }
  }))
}

// Crumbs along a flight sit this far apart, at these heights in the body.
const CLOUD_LIFTS = [2, 10, 18]
const CLOUD_GAP = 9

const isInTheAirFrom = (x) => (step) => step.x >= x && !step.grounded

const landsAfter = (from) => (step, at) => at > from && step.grounded

// The top of a jump's flight from x on: the highest step before it lands.
const topOfFlight = (path, x) => {
  const from = path.findIndex(isInTheAirFrom(x))
  if (from < 0) return null

  const landing = path.findIndex(landsAfter(from))
  const flight = path.slice(from, landing < 0 ? undefined : landing)

  return flight.reduce((best, step) => (step.y > best.y ? step : best), flight[0])
}

const holeTreats = ({ holes, edges, path, cells }) => {
  const biggest = biggestHoleOf(holes, edges)

  const crumbs = holes.flatMap((hole) => onPath({
    path,
    cells,
    xs: [hole.x0 + 1, (hole.x0 + hole.x1) / 2, hole.x1 - 1],
    lift: HEAD_HEIGHT,
    reach: FOOT_REACH,
    fields: { group: `hole-${ hole.column }` }
  }))

  // Over the biggest hole, at the top of the held jump: a hop does not reach it.
  const top = biggest ? topOfFlight(path, biggest.x0 - HOLE_LEAD - FOOT) : null
  const real = top
    ? [treatOf(top, TOP_LIFT, { group: `hole-${ biggest.column }`, spot: 'hole' })]
    : []

  const isClear = (crumb) => real.every((treat) => Math.abs(treat.x - crumb.x) > CLOUD_GAP)

  return [...crumbs.filter(isClear), ...real]
}

// The flight from a spring's high bounce: a cloud of crumbs along it at three heights in the
// body, and a real treat at the top that the plain bounce does not reach.

// A jump starts at 124 a second; a spring throws harder than this.
const THROWN = 150

// A high bounce tops out this close to its full height.
const HIGH_SLACK = 4

const springTreats = ({ springs, path, cells }) => springs.flatMap((spring, index) => {
  const launch = path.findIndex((step, at) => {
    const thrown = at > 0 && step.vy - path[at - 1].vy > THROWN

    return thrown && step.x >= spring.x0 - PAD_EARLY - 1 && step.x <= spring.x1 + 1
  })

  if (launch < 0) return []

  const landsAfterLaunch = (step, at) => at > launch && step.grounded
  const landing = path.findIndex(landsAfterLaunch)
  const flight = path.slice(launch, landing < 0 ? undefined : landing)
  const top = flight.reduce((best, step) => (step.y > best.y ? step : best), flight[0])
  const group = `spring-${ index }`
  const count = Math.floor((flight.at(-1).x - flight[0].x) / CLOUD_GAP)

  const cloud = Array.from({ length: count }, (_, at) => {
    const step = pathAt(flight, flight[0].x + (at + 1) * CLOUD_GAP)

    return treatOf(step, CLOUD_LIFTS[at % CLOUD_LIFTS.length], { group })
  }).filter((treat) => {
    const clear = treat.y > (cells[Math.floor(treat.x)] ?? -Infinity) + TREAT_RADIUS * 2

    return clear && Math.abs(treat.x - top.x) > CLOUD_GAP
  })

  // Only a high bounce gets a crown: without one, the plain bounce would get it for free.
  const isHigh = top.y >= spring.top + SPRING_AIR + SUPER_AIR - HIGH_SLACK
  const crown = isHigh ? [treatOf(top, TOP_LIFT, { group, golden: true, spot: 'spring' })] : []

  return [...cloud, ...crown]
})

// Walking off the ledge with no press: the low line of a leap is on this path.
const walkOffPath = (level, edge, ledgeTop) => {
  let state = { ...startOf(level), x: edge - 14, y: ledgeTop }
  const path = []
  const most = Math.round(2 / STEP)

  for (let step = 0; step < most; step += 1) {
    state = stepRun(level, state, { pressed: false, held: false }, { collect: false }).state
    path.push({ x: state.x, y: state.y, grounded: state.grounded })

    if (state.x > edge + 24) break
  }

  return path
}

// A leap is a fork: walk off the cliff through two plain treats, or leap from its very edge,
// held, for three golden ones. Only a late, held leap reaches the far ones.
const leapTreats = ({ leaps, columns, path, cells, level }) => [...leaps].flatMap((index) => {
  const edge = columns[index].x0
  const ledgeTop = columns[index - 1].top
  const fork = `leap-${ index }`

  const isHighEnough = (treat) => treat.y > ledgeTop + FOOT_REACH + 2

  const high = middleSpot(onPath({
    path,
    cells,
    xs: [edge + 21, edge + 29, edge + 35],
    lift: HEAD_HEIGHT,
    reach: FOOT_REACH,
    fields: { group: fork, golden: true, fork, line: 'high' }
  }).filter(isHighEnough), 'leap')

  const walkOff = walkOffPath(level, edge, ledgeTop)
  const low = [edge + 10, edge + 18]
    .map((x) => treatOf(pathAt(walkOff, x), WALK_HEIGHT, { group: fork, fork, line: 'low' }))
    .filter(untouchedBefore(path, high))

  return high.length >= 2 && low.length > 0 ? [...high, ...low] : []
})

// Falls walked off (not a hole, not a leap): the plan hops off the edge and rides down through
// a line of crumbs at the body's middle. Walking off drops too close to the cliff for them.
const fallTreats = ({ columns, edges, holes, leaps, path }) => {
  return edges.flatMap((edge, index) => {
    if (!isLongFall({ edges, holes, leaps })(edge, index)) return []

    const edgeX = columns[index].x0
    const from = path.findIndex(isInTheAirFrom(edgeX - FOOT))
    if (from < 0 || path[from].x > edgeX + FOOT) return []

    const landing = path.findIndex(landsAfter(from))
    const flight = path.slice(from, landing < 0 ? undefined : landing)
    const count = Math.min(FALL_CRUMBS, Math.floor((flight.at(-1).x - edgeX) / CLOUD_GAP))

    return Array.from({ length: count }, (_, at) => {
      const step = pathAt(flight, edgeX + (at + 1) * CLOUD_GAP)

      return treatOf(step, BODY_MIDDLE, { group: `fall-${ index }` })
    })
  })
}

// Thorns keep this far from walls, springs, holes and leaps, so the jumps there stay clear, and
// this far from each other.
const THORN_CLEAR = 8
const THORN_GAP = 36

// The ground under a thorn, this far to each side, is solid and close to level.
const THORN_FLAT = 10
const THORN_SLOPE = 10

// A thorn this far before a hop line catches a jump made too early.
const HOP_THORN = 14

// Further back, a guard is looked for every this many grid pixels, and no further than this
// short of THORN_TREAT_REACH: the pet touches a thorn a little before it.
const GUARD_STEP = 4
const GUARD_MARGIN = 16

// The plan passes a thorn with this much room.
const THORN_ROOM = 3

// Along the plan's walk, a place for a thorn is looked for every this many grid pixels.
const THORN_LOOK = 4

const solidGroundAt = (cells, from, to) => {
  const tops = []

  for (let x = Math.floor(from); x <= Math.floor(to); x += 1) tops.push(cells[x] ?? null)

  if (tops.some((top) => top === null)) return null

  const high = Math.max(...tops)

  return high - Math.min(...tops) <= THORN_SLOPE ? high : null
}

// How far on a pet that went over a fall's edge, by any jump, may still be coming down: a held
// jump's length plus the time the drop takes, floating.
const HELD_LENGTH = 40
const SPRING_REACH = 72

const fallReachOf = (fall) => {
  const { SPEED, GRAVITY_FALL, FLOAT_FALL } = PHYSICS
  const freeFall = FLOAT_FALL * FLOAT_FALL / (2 * GRAVITY_FALL)
  const seconds = fall <= freeFall
    ? Math.sqrt(2 * fall / GRAVITY_FALL)
    : FLOAT_FALL / GRAVITY_FALL + (fall - freeFall) / FLOAT_FALL

  return HELD_LENGTH + SPEED * seconds
}

// Where a thorn is in the way: walls, springs, holes and leaps, and below every fall, where a
// pet coming down on another line than the plan's passes. The lip before a fall stays free.
const obstaclesOf = ({ columns, edges, holes, springs, leaps }) => {
  const isJumped = (edge, index) => ['wall', 'spring'].includes(edge.kind) || leaps.has(index)

  const edgeSpans = edges.flatMap((edge, index) => {
    return isJumped(edge, index) ? [{ x0: columns[index].x0, x1: columns[index].x0 }] : []
  })

  const fallSpans = edges.flatMap((edge, index) => {
    if (edge.kind !== 'fall') return []

    const x0 = columns[index].x0

    return [{ x0, x1: x0 + fallReachOf(-edge.rise), clear: 0 }]
  })

  // A spring throws the pet one way on a press and another way without.
  const flights = springs.map((spring) => ({ x0: spring.x0, x1: spring.x1 + SPRING_REACH }))

  return [...edgeSpans, ...holes, ...flights, ...fallSpans]
}

const isClearOf = (obstacles) => (thorn) => obstacles.every((span) => {
  const clear = span.clear ?? THORN_CLEAR

  return thorn.x < span.x0 - clear || thorn.x > span.x1 + clear
})

// The plan walks under or flies over every thorn, with room to spare.
const isOffPath = (path) => (thorn) => path.every((step) => {
  const across = Math.abs(step.x - thorn.x) < BODY_HALF + THORN_HALF_X + THORN_ROOM
  if (!across) return true

  const under = step.y + BODY_HEIGHT + THORN_ROOM <= thorn.y - THORN_HALF_Y
  const over = step.y >= thorn.y + THORN_HALF_Y + THORN_ROOM

  return under || over
})

const thornAt = (cells, x, until = Infinity) => {
  const ground = solidGroundAt(cells, x - THORN_FLAT, Math.min(x + THORN_FLAT, until))

  return ground === null ? [] : [{ x, y: ground + THORN_LIFT }]
}

const isFarFromAll = (kept) => (thorn) => kept.every((other) => {
  return Math.abs(other.x - thorn.x) >= THORN_GAP
})

// Keeps thorns in the order given, each far enough from the ones kept before it.
const spreadOut = (thorns) => thorns.reduce((kept, thorn) => {
  return isFarFromAll(kept)(thorn) ? [...kept, thorn] : kept
}, [])

// The press that gets a pickup: the plan's last press before it.
const takeOffFor = (plan, treat) => {
  const before = plan.filter((action) => action.x <= treat.x)

  return before.at(-1) ?? null
}

// After a landing, a careless second jump goes through here.
const AFTER_LANDING = [12, 20]

const isLanding = (step, at, path) => at > 0 && step.grounded && !path[at - 1].grounded

// Thorns hang where a careless jump goes: before the jump to each real treat, so a jump made too
// early (or a mashed one) trips and loses it, before the hop lines, and just after each landing,
// where a second jump straight away goes. Never on the plan's walk, nor on the same walk pressed
// up to LATE_ROOM late, so a press where it is needed never hits one, and mashing hits plenty.
const thornsOf = ({ groups, cells, treats, paths, thornPlaces }) => {
  const { isFair, guardOf } = thornPlaces
  const guards = treats.filter((treat) => treat.kind === 'treat').flatMap(guardOf)

  const beforeHops = groups
    .filter((group) => group.kind === 'hop')
    .flatMap((group) => thornAt(cells, group.start - HOP_THORN))

  const [path] = paths
  const afterLandings = path
    .filter(isLanding)
    .flatMap((step) => AFTER_LANDING.flatMap((dx) => thornAt(cells, step.x + dx)))

  const all = [...guards, ...beforeHops, ...afterLandings]
  const kept = spreadOut(all.filter(isFair))

  return kept.sort(byX)
}

// Where a thorn may hang: clear of the jumps at walls, springs, holes and leaps, and off the
// plan's walk and its late walks. A real treat's guard hangs before its take-off, as near it as
// fits and close enough to knock the treat away.
const thornPlacesOf = (places) => {
  const { columns, edges, holes, springs, leaps, cells, plan, paths, firstPaths } = places
  const obstacles = obstaclesOf({ columns, edges, holes, springs, leaps })
  const isEarly = (thorn) => thorn.x < FIRST_STRETCH
  const isPastStart = (thorn) => thorn.x >= THORNS_FROM

  const isFair = (thorn) => {
    const offPaths = paths.every((each) => isOffPath(each)(thorn))
    const offFirstPaths = firstPaths.every((each) => isOffPath(each)(thorn))
    const fairFirst = !isEarly(thorn) || offFirstPaths

    return isPastStart(thorn) && isClearOf(obstacles)(thorn) && offPaths && fairFirst
  }

  const guardOf = (treat) => {
    const action = takeOffFor(plan, treat)
    if (!action) return []

    const reach = treat.x - THORN_TREAT_REACH + GUARD_MARGIN
    const spots = []

    for (let x = action.x - HOP_THORN; x >= reach; x -= GUARD_STEP) spots.push(x)

    const fair = spots.flatMap((x) => thornAt(cells, x)).find(isFair)

    return fair ? [fair] : []
  }

  return { isFair, guardOf }
}

// A person often presses late. The plan's walk pressed this much late, all along, is checked
// too: no thorn sits on it.
const LATE_WALKS = [LATE_ROOM / 2, LATE_ROOM]

// A new player's first 10 seconds: taps only, a bit early or a bit late. No thorn there sits
// on those walks either.
const FIRST_STRETCH = LEVEL.COLUMN + 10 * PHYSICS.SPEED
const FIRST_EARLY = 10
const FIRST_SHIFTS = [-FIRST_EARLY, -FIRST_EARLY / 2, 0, LATE_ROOM / 2, LATE_ROOM]

// Nothing can hurt the pet in the first 3 seconds after it starts moving, aimed taps or not,
// even at the top pace a lot of energy gives: SAFE_REACH is as far as its body gets by then.
// The chart, with its walls and pits, starts after the runway, past it, and so do the thorns.
export const SAFE_SECONDS = 3

export const SAFE_REACH = LEVEL.COLUMN
  + SAFE_SECONDS * paceOfEnergy(100) * PHYSICS.SPEED
  + PHYSICS.BODY_HALF

const THORNS_FROM = SAFE_REACH + PHYSICS.THORN_HALF_X

const asTap = (action) => ({ ...action, hold: false })

const lateOf = (plan, late) => plan.map((action) => ({ ...action, x: action.x + late }))

// Where a jump to check starts from: the last step on the ground at least RUN_UP before it.
const RUN_UP = 16

const runUpOf = (path, x) => {
  const isBefore = (step) => step.grounded && step.x <= x - RUN_UP

  return path.findLast(isBefore) ?? null
}

// A jump that lands and then walks on WALK_ON with no stumble works.
const JUMP_CHECK = Math.round(1.6 / STEP)
const WALK_ON = 12

const jumpWorks = (level, path, action) => {
  const from = runUpOf(path, action.x)
  if (!from) return false

  const bot = planBot([action])
  let state = { ...startOf(level), x: from.x, y: from.y }
  let landed = null

  for (let step = 0; step < JUMP_CHECK; step += 1) {
    const wasUp = !state.grounded

    state = stepRun(level, state, bot(level, state), { collect: false }).state
    if (state.stumbles > 0) return false

    if (landed === null && wasUp && state.grounded) landed = state.x
    if (landed !== null && state.x > landed + WALK_ON) return true
  }

  return false
}

const EARLIER = [0, 2, 4, 6, 8, 10, 12]

// Moves each press of the plan earlier where a press LATE_ROOM after it would not work, as long
// as the plan's own press still does, so a late press is mostly still fine. A press by a spring's
// pad is as early as it can be already.
const roomyPlanOf = (level, plan, path) => plan.map((action) => {
  if (action.pad) return action

  const works = (back) => {
    const early = { ...action, x: action.x - back }

    return jumpWorks(level, path, early) && jumpWorks(level, path, lateOf([early], LATE_ROOM)[0])
  }

  const back = EARLIER.find(works)

  return back === undefined ? action : { ...action, x: action.x - back }
})

const TRIES = 4

const isStumble = (event) => event.type === 'stumble'

// The moved presses checked on the whole walk: where it still trips, the press before the trip
// goes back to where it was.
const steadyPlanOf = (level, first, moved) => {
  let plan = moved

  for (let tries = 0; tries < TRIES; tries += 1) {
    const trip = walkLevel(level, planBot(plan), { collect: false }).events.find(isStumble)
    if (!trip) return plan

    const before = plan.findLastIndex((action) => action.x <= trip.x)
    if (before < 0 || plan[before] === first[before]) return plan

    plan = plan.map((action, index) => (index === before ? first[index] : action))
  }

  return plan
}

// The real treats, in order: over the biggest hole, at a spring's top, at the day's high, and over
// a pit at the top of a held jump. Where a level has none of one, more of the others, then other
// golden ones, as far apart as they come.
const FIRST_SPOTS = ['hole', 'spring', 'high', 'reach']
const HELD_SPOTS = ['reach', 'high', 'hole']
const MOST_SPRING_TREATS = 2

const farthestFrom = (picked) => (best, treat) => {
  const distance = (one) => Math.min(...picked.map((other) => Math.abs(other.x - one.x)))

  return distance(treat) > distance(best) ? treat : best
}

// A last pick for a real treat: one that takes a jump of the player's own. (A spring's cloud
// is no good: a spring throws anyone through it.)
const isUpInTheAir = (treat) => ['hop', 'hole', 'wall', 'fall'].includes(treat.group.split('-')[0])

// A fall line is mashed too easily: it only gets a real treat when nothing else is left.
const isOwnJump = (treat) => isUpInTheAir(treat) && !treat.group.startsWith('fall-')

// A level with too few good lines gets a second real treat on a line, never a third, so the
// treats stay spread over the walk.
const MOST_ON_A_LINE = 2

const withSpareTreats = (treats, picked) => {
  const onLine = (treat) => picked.filter((other) => other.group === treat.group).length
  const isSpare = (treat) => {
    return isUpInTheAir(treat) && !picked.includes(treat) && onLine(treat) < MOST_ON_A_LINE
  }

  let spares = treats.filter(isSpare)

  while (picked.length < REAL_TREATS && spares.length > 0) {
    picked.push(spares.reduce(farthestFrom(picked)))
    spares = spares.filter(isSpare)
  }

  return picked
}

// Picks from `treats` until there are four, after those `picked` already.
const pickRealTreats = (treats, picked) => {
  const hasSpot = (spots) => (treat) => [spots].flat().includes(treat.spot)
  const isNewTreat = (treat) => !picked.includes(treat)

  FIRST_SPOTS.forEach((spots) => {
    const taken = picked.some(hasSpot(spots))
    const found = treats.filter(isNewTreat).find(hasSpot(spots))

    if (!taken && found && picked.length < REAL_TREATS) picked.push(found)
  })

  // One real treat a line at most.
  const isNewLine = (treat) => isNewTreat(treat) && picked.every((other) => {
    return other.group !== treat.group
  })

  const fillFrom = (pool, isAllowed = () => true) => {
    const isOpen = (treat) => isNewLine(treat) && isAllowed(treat)
    let left = pool.filter(isOpen)

    while (picked.length < REAL_TREATS && left.length > 0) {
      const next = picked.length > 0 ? left.reduce(farthestFrom(picked)) : left[0]

      picked.push(next)
      left = left.filter(isOpen)
    }
  }

  // Then each kind of place once more before any kind twice.
  const isNewSpot = (treat) => picked.every((other) => other.spot !== treat.spot)
  const isSpring = (treat) => treat.spot === 'spring'
  const spotted = treats.filter((treat) => treat.spot !== null)

  // Two springs at most: a third is the same trick again.
  const isSpareSpot = (treat) => {
    return !isSpring(treat) || picked.filter(isSpring).length < MOST_SPRING_TREATS
  }

  fillFrom(spotted.filter(isNewSpot))

  // Then more of the held jumps, before easier lines.
  const isHeldSpot = (treat) => HELD_SPOTS.includes(treat.spot)

  fillFrom(spotted.filter(isHeldSpot))
  const isGoldenNotSpring = (treat) => treat.golden && !isSpring(treat)

  fillFrom(treats.filter(isGoldenNotSpring))
  fillFrom(spotted, isSpareSpot)
  fillFrom(treats.filter(isOwnJump))

  return withSpareTreats(treats, picked)
}

const HARD_SPOTS = [...HELD_SPOTS, 'spring']

const isHard = (treat) => HARD_SPOTS.includes(treat.spot)
const isHeld = (treat) => HELD_SPOTS.includes(treat.spot)

// A leap's far line takes a leap from the very last pixel of the edge: fine for crumbs, too
// much to ask for a treat.
const isLeapLine = (treat) => treat.group.startsWith('leap-')

// Every walk has two real treats that plain, well timed taps get, on two lines as far apart as
// they come. The first is the first one in sight when the first jump comes, so the player sees a
// treat to aim for before pressing. Lines with room for a guard thorn come first, and pits and
// falls last, so mashing gets as few as can be. The other two are picked as on any walk.
const EASY_TREATS = 2

// A treat this far past the first press is on screen when it is made (a phone shows about 65
// grid pixels ahead of the pet).
const IN_SIGHT = 56

// Mashing crosses pits and rides down falls anyway.
const MASHED_LINES = ['pit', 'fall']

const isHardToMash = (treat) => !MASHED_LINES.includes(treat.group.split('-')[0])

// A stumble on the walk of taps knocks away what waits this near it.
const isClearOfStumbles = (stumbleXs) => (treat) => stumbleXs.every((x) => {
  return treat.x < x - PHYSICS.LOSE_BEHIND || treat.x > x + PHYSICS.LOSE_AHEAD
})

const easyTreatsOf = (treats, { tapPath, tapStumbles, isGuarded, firstX }) => {
  const picked = []
  const isKept = isClearOfStumbles(tapStumbles)
  const isTapped = (treat) => touchedOnPath(tapPath, treat) && isKept(treat)
  const isNewLine = (treat) => picked.every((other) => other.group !== treat.group)
  const tapped = treats.filter(isTapped)
  const guarded = tapped.filter(isGuarded)
  const tiers = [guarded.filter(isHardToMash), guarded, tapped.filter(isHardToMash), tapped]
  const isInSight = (treat) => treat.x <= firstX + IN_SIGHT
  const earliest = (best, treat) => (treat.x < best.x ? treat : best)
  const easyCount = () => picked.filter(isTapped).length

  // With no easy one in sight, the first easy one comes first all the same: the first treat a
  // new player sees is one a plain tap gets.
  const hasSome = (tier) => tier.length > 0
  const inSight = tiers.map((tier) => tier.filter(isInSight)).find(hasSome) ?? tiers.find(hasSome)

  const fillFrom = (pool) => {
    let left = pool.filter(isNewLine)

    while (easyCount() < EASY_TREATS && left.length > 0) {
      picked.push(picked.length > 0 ? left.reduce(farthestFrom(picked)) : left[0])
      left = left.filter(isNewLine)
    }
  }

  if (inSight) picked.push(inSight.reduce(earliest))

  tiers.forEach(fillFrom)

  return picked
}

// The hard jumps with room for a guard thorn come first, so mashing does not get them, two on a
// line if there are too few. Then the held ones without (a spring is mashed too easily without
// its thorn), then the rest. Never one a walk with no presses touches.
const realTreatsOf = (allTreats, { isGuarded, idlePath, ...easy }) => {
  const isOpen = (treat) => !isLeapLine(treat) && !touchedOnPath(idlePath, treat)
  const open = allTreats.filter(isOpen)
  const easyOnes = easyTreatsOf(open, { ...easy, isGuarded })
  const easySet = new Set(easyOnes)

  // A new player's first jumps are taps: no treat a tap misses comes before the first easy one.
  const isTapped = (treat) => touchedOnPath(easy.tapPath, treat)
  const tappedXs = easyOnes.filter(isTapped).map((treat) => treat.x)

  // On a day with no easy treat at all, any treat may be real.
  const firstEasyX = tappedXs.length > 0 ? Math.min(...tappedXs) : -Infinity
  const isFairFirst = (treat) => treat.x > firstEasyX || isTapped(treat)
  const treats = open.filter(isFairFirst)
  const isHardAndGuarded = (treat) => isHard(treat) && isGuarded(treat)
  const pools = [treats.filter(isHardAndGuarded), treats.filter(isHeld), treats.filter(isGuarded)]
  const picked = [...pools, treats].reduce((sofar, pool) => pickRealTreats(pool, sofar), easyOnes)

  return { real: new Set(picked.slice(0, REAL_TREATS)), easy: easySet }
}

const withRealTreats = (level, options) => {
  const { real, easy } = realTreatsOf(level.treats, options)

  const treats = level.treats.map((treat) => ({
    ...treat,
    kind: real.has(treat) ? 'treat' : 'crumb',
    easy: easy.has(treat)
  }))

  return { ...level, treats }
}

const byX = (a, b) => a.x - b.x

const withIds = (treats) => [...treats].sort(byX).map((treat, id) => ({ ...treat, id }))

// Each fork's treats by line, and its last treat, by index into the sorted treats.
const forksOf = (treats) => {
  const forked = treats.filter((treat) => treat.fork !== null)
  const keys = [...new Set(forked.map((treat) => treat.fork))]

  const forks = keys.map((key) => {
    const indices = treats.flatMap((treat, index) => (treat.fork === key ? [index] : []))

    return {
      key,
      high: indices.filter((index) => treats[index].line === 'high'),
      low: indices.filter((index) => treats[index].line === 'low'),
      last: Math.max(...indices)
    }
  })

  const numbered = treats.map((treat) => {
    return treat.fork === null ? treat : { ...treat, fork: keys.indexOf(treat.fork) }
  })

  return { treats: numbered, forks }
}

const withForks = (level, treats) => {
  const sorted = withIds(treats)
  const { treats: numbered, forks } = forksOf(sorted)

  return { ...level, treats: numbered, forks }
}

// Walks the plan with every treat in place and keeps only what it picks up, plus the low lines
// of the forks it leapt over. A fork whose leap did not get more than its low line becomes a
// plain golden line.
const settled = (level, plan) => {
  const draft = withForks(level, level.treats)
  const { state } = walkLevel(draft, planBot(plan))

  const kept = draft.treats.filter((treat, index) => {
    return state.treats[index] === TREAT.GOT || treat.line === 'low'
  })

  const lines = (fork, line) => {
    const onLine = (treat) => treat.fork === fork && treat.line === line

    return kept.filter(onLine)
  }

  const fair = kept.flatMap((treat) => {
    if (treat.fork === null) return [treat]

    const worthIt = lines(treat.fork, 'high').length > lines(treat.fork, 'low').length
    if (worthIt) return [{ ...treat, fork: `leap-${ treat.fork }` }]

    return treat.line === 'high' ? [{ ...treat, fork: null, line: null }] : []
  })

  return withForks(level, fair)
}

const highestIndexOf = (closes) => closes.reduce((best, point, index) => {
  return point.close > closes[best].close ? index : best
}, 0)

// "+6.2% here", with two decimals for a very small move.
export const moveLabelOf = (move) => {
  const size = Math.abs(move)
  const shown = size >= 0.1 ? size.toFixed(1) : size.toFixed(2)

  return `${ move < 0 ? '-' : '+' }${ shown }% here`
}

const signsOf = ({ columns, springs, holes, signedHoles, bump }) => {
  const up = springs.map((spring) => ({
    x: spring.x0 - 6,
    kind: 'up',
    label: moveLabelOf(columns[spring.column].move)
  }))

  const down = holes
    .filter((hole) => signedHoles.has(hole.column + 1))
    .map((hole) => ({
      x: hole.x0 - 12,
      kind: 'down',
      label: moveLabelOf(columns[hole.column + 1].move)
    }))

  const joke = bump
    ? [{ x: bump.column.x0 + 4, kind: 'joke', label: moveLabelOf(Math.max(0, bump.column.move)) }]
    : []

  return [...up, ...down, ...joke].sort(byX)
}

// Hour signs every 6 hours back from the last price, or every 3 on a short day.
const marksOf = (points, xOfTime) => {
  const last = points.at(-1).t
  const hours = (last - points[0].t) / HOUR
  const every = hours >= 12 ? 6 : 3

  const back = Array.from({ length: Math.floor(hours / every) }, (_, index) => (index + 1) * every)
    .filter((ago) => ago < hours)
    .map((ago) => ({ x: xOfTime(last - ago * HOUR), label: `${ ago } h ago` }))

  return [...back.reverse(), { x: xOfTime(last), label: 'now' }]
}

// An hour sign this close to a move sign would cover it, at any size the walk draws, so it is
// left out. The "now" flag always stays.
const SIGN_ROOM = 36

const clearOfSigns = (marks, signs) => {
  const isClear = (mark, index) => {
    const isNow = index === marks.length - 1
    const isFar = (sign) => Math.abs(sign.x - mark.x) >= SIGN_ROOM

    return isNow || signs.every(isFar)
  }

  return marks.filter(isClear)
}

// What the day is, in words: a long line for the start card and a short one for the header.
const BIG_MOVE = 20
const CALM_DAY = 0.02

const LABELS = [
  {
    text: 'No chart today. Just a stroll.',
    short: 'no chart',
    isMatch: ({ known }) => !known
  },
  {
    text: 'Flat day. An easy stroll.',
    short: 'flat',
    isMatch: ({ height }) => height === 0
  },
  {
    text: 'A calm day. Just a stroll.',
    short: 'a stroll',
    isMatch: ({ share }) => share < CALM_DAY
  },
  {
    text: 'A long way down today.',
    short: 'a long way down',
    isMatch: ({ change }) => change <= -BIG_MOVE
  },
  {
    text: 'A big climb today.',
    short: 'a big climb',
    isMatch: ({ change }) => change >= BIG_MOVE
  },
  {
    text: 'Wild day. A bumpy run.',
    short: 'wild',
    isMatch: ({ share }) => share >= WILD_AT / 2
  },
  {
    text: 'Up today. Mostly uphill.',
    short: 'uphill',
    isMatch: ({ change }) => change >= 3
  },
  {
    text: 'Down today. Mind the drops.',
    short: 'downhill',
    isMatch: ({ change }) => change <= -3
  },
  {
    text: 'A few bumps today.',
    short: 'a few bumps',
    isMatch: () => true
  }
]

const labelOf = (facts) => LABELS.find((row) => row.isMatch(facts))

const HALF_HOUR = HOUR / 2

// The biggest move inside any half hour of the day, up or down.
const sharpestOf = (points) => {
  let best = { size: 0, t: points[0].t }

  points.forEach((from, index) => {
    for (let at = index + 1; at < points.length; at += 1) {
      const to = points[at]
      if (to.t - from.t > HALF_HOUR) break

      const size = from.close > 0 ? (to.close - from.close) / from.close : 0
      const middle = (from.t + to.t) / 2

      if (Math.abs(size) > Math.abs(best.size)) best = { size, t: middle }
    }
  })

  return best
}

// A half hour move this big is worth telling, and a day that swings this much is.
const SHARP_MOVE = 0.03
const SWING = 0.2

/**
 * One thing worth knowing about the coin from this day: calm, its sharpest half hour, a big
 * swing, or how far it moved.
 * @param {{ t: number, close: number }[]} rawPoints
 * @returns {{ kind: 'calm'|'drop'|'jump'|'swing'|'range'|'unknown', size: number,
 *   t: number|null }} `size` is a share (0.079 for 7.9%), `t` the middle of the sharpest move
 */
export const dayFactOf = (rawPoints) => {
  const points = lastDayOf(cleanPoints(rawPoints))
  if (points.length < 2) return { kind: 'unknown', size: 0, t: null }

  const prices = points.map((point) => point.close)
  const first = points[0].close
  const range = first > 0 ? (Math.max(...prices) - Math.min(...prices)) / first : 0
  const sharpest = sharpestOf(points)

  if (range < CALM_DAY) return { kind: 'calm', size: range, t: null }
  if (Math.abs(sharpest.size) >= SHARP_MOVE) {
    const kind = sharpest.size < 0 ? 'drop' : 'jump'

    return { kind, size: Math.abs(sharpest.size), t: sharpest.t }
  }

  return { kind: range >= SWING ? 'swing' : 'range', size: range, t: null }
}

const percentOf = (share) => `${ (share * 100).toFixed(1) }%`

const FACT_LINES = {
  calm: ({ size }) => `Calm day: it stayed within ${ percentOf(size) }`,
  drop: ({ size }, time) => `Biggest drop: ${ percentOf(size) } in half an hour, around ${ time }`,
  jump: ({ size }, time) => `Biggest jump: ${ percentOf(size) } in half an hour, around ${ time }`,
  swing: ({ size }) => `It swung ${ percentOf(size) } from low to high today`,
  range: ({ size }) => `It moved ${ percentOf(size) } from low to high today`,
  unknown: () => null
}

/**
 * The day's fact as a line for the end card.
 * @param {ReturnType<typeof dayFactOf>} fact
 * @param {(t: number) => string} clockOf The local time of day, like "14:00"
 */
export const factLineOf = (fact, clockOf) => {
  const time = fact.t === null ? '' : clockOf(fact.t)

  return FACT_LINES[fact.kind](fact, time)
}

// The price at each whole hour from the first point, and the move over each of those hours.
const hourlyMovesOf = (points) => {
  const start = points[0].t
  const hours = Math.floor((points.at(-1).t - start) / HOUR)
  const closes = Array.from({ length: hours + 1 }, (_, hour) => {
    return closeAt(points, start + hour * HOUR)
  })

  return closes.slice(1).map((close, hour) => ({
    t: start + (hour + 1) * HOUR,
    size: closes[hour] > 0 ? (close - closes[hour]) / closes[hour] : 0
  }))
}

const isFall = (move) => move.size < 0
const isRise = (move) => move.size > 0
const bySize = (a, b) => a.size - b.size

// The most hours in a row the price fell, and the hour that run ended.
const longestFallOf = (moves) => {
  let run = 0
  let best = { hours: 0, t: null }

  moves.forEach((move) => {
    run = isFall(move) ? run + 1 : 0
    if (run > best.hours) best = { hours: run, t: move.t }
  })

  return best
}

// An hour or a run is worth a line from these sizes up.
const BIG_HOUR = 0.01
const FALLING_HOURS = 3
const COUNTED_HOURS = 6
const TINY_DAY = 0.001

const dayFactsOf = (points) => {
  const prices = points.map((point) => point.close)
  const first = prices[0]
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const moves = hourlyMovesOf(points)
  const sorted = [...moves].sort(bySize)

  return {
    hours: moves.length,
    net: first > 0 ? (prices.at(-1) - first) / first : 0,
    range: first > 0 ? (high - low) / first : 0,
    underHigh: high > 0 ? (high - low) / high : 0,
    worst: sorted[0] ?? null,
    best: sorted.at(-1) ?? null,
    rises: moves.filter(isRise).length,
    fall: longestFallOf(moves)
  }
}

const upOrDownOf = (share) => `${ share < 0 ? 'down' : 'up' } ${ percentOf(Math.abs(share)) }`

// A fall of 20% needs a rise of 25% to get back, so the worst hour says both, once the two
// differ in what is shown.
const worstHourLine = ({ worst }, clockOf) => {
  const fall = percentOf(-worst.size)
  const back = percentOf(1 / (1 + worst.size) - 1)
  if (back === fall) return `Worst hour: down ${ fall }, around ${ clockOf(worst.t - HOUR / 2) }`

  return `Worst hour: down ${ fall }. Getting back needs ${ back } up.`
}

const bestHourLine = ({ best }, clockOf) => {
  const time = clockOf(best.t - HOUR / 2)

  return `Best hour: up ${ percentOf(best.size) }, around ${ time }`
}

const longestFallLine = ({ fall }, clockOf) => {
  return `It fell ${ fall.hours } hours in a row, until ${ clockOf(fall.t) }`
}

// Each row is a true line about the day, when the day has it. None gives advice. On a calm day
// the hour by hour ups and downs are noise, so it gets no lines about them.
const DAY_LINES = [
  {
    isTrue: ({ range }) => range < CALM_DAY,
    lineOf: ({ range }) => `Calm day: it stayed within ${ percentOf(range) }`
  },
  {
    isTrue: ({ worst }) => worst && worst.size <= -BIG_HOUR,
    lineOf: worstHourLine
  },
  {
    isTrue: ({ best }) => best && best.size >= BIG_HOUR,
    lineOf: bestHourLine
  },
  {
    isTrue: ({ fall, range }) => fall.hours >= FALLING_HOURS && range >= CALM_DAY,
    lineOf: longestFallLine
  },
  {
    isTrue: ({ range }) => range >= CALM_DAY,
    lineOf: ({ underHigh }) => `Its low was ${ percentOf(underHigh) } under its high`
  },
  {
    isTrue: ({ hours, range }) => hours >= COUNTED_HOURS && range >= CALM_DAY,
    lineOf: ({ rises, hours }) => `It rose in ${ rises } of the last ${ hours } hours`
  },
  {
    isTrue: ({ net, hours }) => Math.abs(net) >= TINY_DAY && hours >= 1,
    lineOf: ({ net, hours }) => `Over ${ hours } hours it went ${ upOrDownOf(net) }`
  }
]

/**
 * Every true line about this day for the end card, so each walk can tell a different one: its
 * worst and best hour, its longest fall, its low under its high, its net move. Each line is 12
 * words at most, with the day's real numbers, and gives no advice.
 * @param {{ t: number, close: number }[]} rawPoints
 * @param {(t: number) => string} clockOf The local time of day, like "14:00"
 * @returns {string[]} Empty when there are no prices
 */
export const factLinesOf = (rawPoints, clockOf) => {
  const points = lastDayOf(cleanPoints(rawPoints))
  if (points.length < 2) return []

  const facts = dayFactsOf(points)
  const sharp = dayFactOf(points)
  const sharpLine = ['drop', 'jump'].includes(sharp.kind) ? [factLineOf(sharp, clockOf)] : []

  const isTrueOf = (row) => row.isTrue(facts)
  const lines = DAY_LINES.filter(isTrueOf).map((row) => row.lineOf(facts, clockOf))

  return [...lines, ...sharpLine]
}

const dayOf = (rawPoints) => {
  const usable = lastDayOf(cleanPoints(rawPoints))
  const known = usable.length >= 2
  const points = known ? usable : FLAT_DAY
  const prices = points.map((point) => point.close)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const first = points[0].close
  const share = first > 0 ? (max - min) / first : 0
  const height = heightOfMove(share)
  const closes = columnClosesOf(points)
  const moves = movesOf(closes, points[0].close)

  return { known, points, min, max, share, height, closes, moves }
}

// The ground: column heights with springs at the biggest rises, edges, holes and leaps.
const groundOf = (day) => {
  const { closes, min, max, height, moves, points } = day
  const flat = height === 0
  const firstTops = heightsOf({ closes, min, max, height, springs: new Set() })
  const springIndices = flat ? new Set() : springsOf({ tops: firstTops, moves, height })
  const tops = heightsOf({ closes, min, max, height, springs: springIndices })
  const columns = columnsOf({ tops, closes, firstClose: points[0].close, min, max, flat, moves })
  const springColumns = new Set([...springIndices].map((index) => index + RUNWAY_BEFORE))
  const edges = columns.map((_, index) => edgeOf(columns, index, springColumns))
  const cliffs = cliffsOf(columns, edges)
  const holes = cliffs.holes.map((index) => holeOf(columns, edges, index))
  const bump = flat ? bumpOf(columns) : null
  const { cells, tints } = cellsOf({ columns, edges, holes, bump })

  const springs = [...springColumns].sort((a, b) => a - b).map((index) => ({
    x0: columns[index].x0 - PAD,
    x1: columns[index].x0,
    top: columns[index].top,
    column: index
  }))

  return { columns, edges, holes, cliffs, springs, bump, cells, tints }
}

// Columns where a pet may still be coming down from the fall at `index`.
const landingColumnsOf = (edge, index) => {
  if (edge.kind !== 'fall') return []

  return Array.from({ length: calmAfterFall(-edge.rise) }, (_, after) => index + after)
}

// Columns that already have something going on, so they get no group of treats.
const busyOf = ({ holes, springs, cliffs, edges }) => new Set([
  ...holes.map((hole) => hole.column),
  ...springs.flatMap((spring) => [-2, -1, 0, 1, 2].map((back) => spring.column + back)),
  ...[...cliffs.leaps].flatMap((index) => [index - 1, index, index + 1]),
  ...edges.flatMap(landingColumnsOf)
])

const countOf = (treats, kind) => treats.filter((treat) => treat.kind === kind).length

const byStart = (a, b) => a.x0 - b.x0

const withPits = (cells, pits) => {
  const pitted = [...cells]

  pits.forEach((pit) => pitted.fill(null, pit.x0, pit.x1))

  return pitted
}

/**
 * The walk for a token's last 24 hours.
 * @param {{ t: number, close: number }[]} rawPoints Oldest first. Only the last 24 hours are
 *   used. Fewer than 2 usable points make a flat day
 * @param {{ change?: number }} [options] `change` is the day's change in percent from the pet's
 *   state. When given it wins over the points' own change, for the words
 * @returns {Object} heights per grid pixel (null over a hole), tints per grid pixel, columns,
 *   holes, springs, thorns, signs, treats sorted by x (each a crumb or a real treat, `easy` on
 *   the two real ones plain taps get), forks, the plan, `total` (the crumbs a perfect walk
 *   gets), `realTotal` (its real treats), hour marks, the chart line for the strip, start and
 *   finish, and a summary
 */
export const levelOf = (rawPoints, { change: given } = {}) => {
  const day = dayOf(rawPoints)
  const { known, points, min, max, share, height, closes } = day
  const ground = groundOf(day)
  const { columns, edges, holes, cliffs, springs, bump, tints } = ground

  const first = points[0].t
  const span = points.at(-1).t - first || 1
  const chartStart = RUNWAY_BEFORE * COLUMN
  const chartEnd = (RUNWAY_BEFORE + COLUMNS) * COLUMN
  const xOfTime = (t) => chartStart + (t - first) / span * (chartEnd - chartStart)
  const ownChange = points[0].close > 0
    ? (points.at(-1).close - points[0].close) / points[0].close * 100
    : 0

  const change = Number.isFinite(given) ? given : ownChange

  const highColumn = RUNWAY_BEFORE + highestIndexOf(closes)
  const busy = busyOf(ground)
  const groups = groupsOf({ columns, edges, busy, highColumn, cells: ground.cells })
  const pits = groups.flatMap((group) => (group.pit ? [group.pit] : []))
  const cells = withPits(ground.cells, pits)
  const allHoles = [...holes, ...pits].sort(byStart)
  const goldenWalls = goldenWallsOf(edges)
  const planned = { columns, edges, holes, groups, leaps: cliffs.leaps, springs }

  const bare = {
    heights: cells,
    holes: allHoles,
    springs,
    treats: [],
    thorns: [],
    forks: [],
    start: COLUMN,
    chartEnd,
    finish: chartEnd + COLUMN / 2
  }

  const pathOf = (steps) => walkLevel(bare, planBot(steps), { collect: false, path: true }).path
  const isKnock = (event) => event.type === 'stumble' && !event.bump

  // Where a walk of these presses knocks treats away: a bump at a wall knocks none.
  const stumblesOf = (steps) => {
    const { events } = walkLevel(bare, planBot(steps), { collect: false })

    return events.filter(isKnock).map((event) => event.x)
  }

  const firstPlan = planOf({ ...planned, goldenWalls })
  const plan = steadyPlanOf(bare, firstPlan, roomyPlanOf(bare, firstPlan, pathOf(firstPlan)))
  const path = pathOf(plan)

  // The plain treats over walls sit where everyone jumps, not on the golden walls' held jumps.
  const plainPlan = plan.map((action) => (action.golden ? { ...action, hold: false } : action))
  const plainPath = goldenWalls.size > 0 ? pathOf(plainPlan) : path

  const placed = {
    columns,
    edges,
    holes,
    springs,
    path,
    cells,
    goldenWalls,
    leaps: cliffs.leaps,
    level: bare
  }

  const treats = [
    ...groups.flatMap((group) => GROUP_PLACES[group.kind]({ ...group, path, cells })),
    ...wallTreats({ ...placed, path: plainPath }),
    ...wallGoldTreats(placed),
    ...holeTreats(placed),
    ...springTreats(placed),
    ...leapTreats(placed),
    ...fallTreats(placed)
  ]

  const paths = [path, ...LATE_WALKS.map((late) => pathOf(lateOf(plan, late)))]
  const tapPlan = plan.map(asTap)
  const firstPaths = FIRST_SHIFTS.map((shift) => pathOf(lateOf(tapPlan, shift)))
  const thornPlaces = thornPlacesOf({ ...placed, holes: allHoles, plan, paths, firstPaths })
  const isGuarded = (treat) => thornPlaces.guardOf(treat).length > 0

  // A rescue hop picks nothing up.
  const isPicking = (step) => !step.recovering
  const idlePath = pathOf([]).filter(isPicking)
  const tapPath = pathOf(tapPlan).filter(isPicking)
  const tapStumbles = stumblesOf(tapPlan)
  const firstX = plan[0]?.x ?? Infinity
  const chosen = { isGuarded, idlePath, tapPath, tapStumbles, firstX }
  const picked = withRealTreats(settled({ ...bare, treats }, plan), chosen)

  const thorns = thornsOf({
    groups,
    cells,
    treats: picked.treats,
    paths,
    thornPlaces
  })

  const level = { ...picked, thorns }
  const lowLines = level.forks.reduce((sum, fork) => sum + fork.low.length, 0)

  // The strip uses the ground's own scale: a 30% day fills it, a stablecoin's day is a flat line.
  const spread = Math.max(MIN_SPREAD, Math.min(1, height / FULL_STRIP))

  const line = points.map((point) => {
    const value = max > min ? (point.close - min) / (max - min) : 0.5

    return { p: (point.t - first) / span, v: 0.5 + (value - 0.5) * spread }
  })

  const tops = columns.map((column) => column.top)
  const label = labelOf({ known, height, share, change })
  const signs = signsOf({ columns, springs, holes, signedHoles: cliffs.signed, bump })

  return {
    ...level,
    tints,
    columns,
    edges,
    plan,
    total: countOf(level.treats, 'crumb') - lowLines,
    realTotal: countOf(level.treats, 'treat'),
    signs,
    marks: known ? clearOfSigns(marksOf(points, xOfTime), signs) : [],
    line,
    length: cells.length,
    chartStart,
    chartEnd,
    top: Math.max(...cells.filter((cell) => cell !== null), ...tops),
    bottom: Math.min(...tops) - DEPTH,
    summary: {
      known,
      change: known || Number.isFinite(given) ? change : null,
      share,
      height,
      label: label.text,
      short: label.short
    }
  }
}

/**
 * Where along the day a pet at x is, 0 at the first price and 1 at the last.
 * @param {Object} level
 * @param {number} x
 */
export const progressOf = (level, x) => {
  const share = (x - level.chartStart) / (level.chartEnd - level.chartStart)

  return Math.min(1, Math.max(0, share))
}

/**
 * The chart line's height (0 at the day's low, 1 at its high) at a share of the day.
 * @param {{ p: number, v: number }[]} line
 * @param {number} progress
 */
export const lineAt = (line, progress) => {
  const after = line.findIndex((point) => point.p >= progress)
  if (after === -1) return line.at(-1).v
  if (after === 0) return line[0].v

  const a = line[after - 1]
  const b = line[after]

  return a.v + (b.v - a.v) * (progress - a.p) / (b.p - a.p || 1)
}
