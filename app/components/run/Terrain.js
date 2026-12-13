import { memo } from 'react'
import { pathsOf } from '@/app/components/pet/pixel/grid'
import { CRUMB, THORN, TREAT } from '@/app/components/pet/sprites'
import { PixelArt } from '@/app/components/world/PixelArt'
import { artOf } from '@/app/components/world/pixels'
import { PixelSprite } from '@/app/components/run/SpriteIcon'
import {
  FLAG_ROWS,
  POST_ROWS,
  SPRING_LEGEND,
  SPRING_ROWS
} from '@/app/components/run/sprites'

// The whole level as one still picture in grid pixels, drawn once and slid under the pet. y goes
// up in the game and down in SVG, so every height is drawn at -y. The ground is dirt under a
// grass cap. The cap's top edge is green where the price rose and red where it fell, so the
// chart can be read off the ground itself.

// The ground goes on this far past both ends, so the screen is never empty.
export const SIDE = 200

// Open sky kept above the highest ground, for the jumps, springs and treats.
export const AIR = 110

const GRASS_ROWS = 5

// The dirt gets darker in two steps this far under the grass.
const DEEPER = [16, 40]

const EDGES = {
  flat: 'var(--run-flat)',
  up: 'var(--run-up)',
  down: 'var(--run-down)'
}

const sameTone = (tone) => tone

// Runs of ground pixels at the same height and tint, so each colour is one path.
const runsOf = (heights, tints) => {
  const runs = []

  heights.forEach((top, x) => {
    const last = runs.at(-1)
    if (top === null) return

    const joins = last && last.x1 === x && last.top === top && last.tint === tints[x]

    if (joins) last.x1 = x + 1
    else runs.push({ x0: x, x1: x + 1, top, tint: tints[x] })
  })

  return runs
}

const boxPath = (x, y, width, height) => `M${ x } ${ y }h${ width }v${ height }h${ -width }z`

const withSides = (runs) => runs.map((run, index) => ({
  ...run,
  x0: index === 0 ? run.x0 - SIDE : run.x0,
  x1: index === runs.length - 1 ? run.x1 + SIDE : run.x1
}))

// Where a run stands above the ground next to it, its dirt side gets a dark edge. A hole has a
// rim of its own.
const dropOf = (run, neighbour) => (neighbour === undefined || neighbour === null)
  ? 0
  : run.top - neighbour

const sideOf = (x, run, drop) => {
  return drop > GRASS_ROWS ? [boxPath(x, -run.top + GRASS_ROWS, 1, drop - GRASS_ROWS)] : []
}

const sidesOf = (runs, heights) => runs.flatMap((run) => [
  ...sideOf(run.x0, run, dropOf(run, heights[run.x0 - 1])),
  ...sideOf(run.x1 - 1, run, dropOf(run, heights[run.x1]))
])

const Ground = ({ level, dirtId }) => {
  const runs = withSides(runsOf(level.heights, level.tints))
  const { bottom } = level
  const body = runs.map((run) => boxPath(run.x0, -run.top, run.x1 - run.x0, run.top - bottom))
  const grass = runs.map((run) => boxPath(run.x0, -run.top + 1, run.x1 - run.x0, GRASS_ROWS - 1))
  const under = runs.map((run) => boxPath(run.x0, -run.top + GRASS_ROWS, run.x1 - run.x0, 1))

  const deeper = DEEPER.map((depth) => ({
    depth,
    d: runs.map((run) => {
      return boxPath(run.x0, -run.top + depth, run.x1 - run.x0, run.top - depth - bottom)
    }).join('')
  }))

  const edgeOf = (tint) => runs
    .filter((run) => run.tint === tint)
    .map((run) => boxPath(run.x0, -run.top, run.x1 - run.x0, 2))
    .join('')

  return (
    <g>
      <path d={body.join('')} fill='var(--run-dirt)' />
      {deeper.map(({ depth, d }) => (
        <path key={depth} d={d} fill='var(--run-dirt-deep)' opacity={0.18} />
      ))}
      <path className='trail-rock' d={body.join('')} fill={`url(#${ dirtId })`} />
      <path d={sidesOf(runs, level.heights).join('')} fill='var(--run-dirt-deep)' />
      <path d={under.join('')} fill='var(--run-dirt-deep)' />
      <path d={grass.join('')} fill='var(--run-sod)' />
      <path d={grass.join('')} fill='var(--run-rim)' transform='translate(0 -1)' />
      {Object.entries(EDGES).map(([tint, fill]) => (
        <path key={tint} d={edgeOf(tint)} fill={fill} />
      ))}
    </g>
  )
}

const Dirt = ({ id }) => (
  <pattern id={id} width={132} height={44} patternUnits='userSpaceOnUse'>
    <image
      href='/trail-soil.webp'
      width={132}
      height={44}
      preserveAspectRatio='none'
      style={{ imageRendering: 'pixelated' }}
    />
  </pattern>
)

// A hole is a dark pit, lighter at its rim.
const Pit = ({ hole, bottom }) => {
  const width = hole.x1 - hole.x0
  const depth = hole.top - bottom

  return (
    <g>
      <rect x={hole.x0} y={-hole.top} width={width} height={depth} fill='var(--run-pit)' />
      <rect x={hole.x0} y={-hole.top} width={1} height={depth} fill='var(--run-dirt-deep)' />
      <rect x={hole.x1 - 1} y={-hole.top} width={1} height={depth} fill='var(--run-dirt-deep)' />
    </g>
  )
}

const Sprite = ({ rows, legend }) => {
  return pathsOf(artOf(rows, legend), sameTone).map(({ fill, d }) => (
    <path key={fill} fill={fill} d={d} />
  ))
}

const Spring = ({ spring, index }) => (
  <g transform={`translate(${ spring.x0 } ${ -spring.top })`}>
    <g data-spring={index}>
      <Sprite rows={SPRING_ROWS} legend={SPRING_LEGEND} />
    </g>
  </g>
)

const sizeOf = (rows) => ({ width: rows[0].length, height: rows.length })

const CRUMB_SIZE = sizeOf(CRUMB)
const TREAT_SIZE = sizeOf(TREAT)
const THORN_SIZE = sizeOf(THORN)

// A real treat is drawn at least this many screen pixels across, so it reads as the prize.
const TREAT_MIN_PX = 27

// A crumb is a small twinkle; a real treat the big star biscuit, centred on the same spot.
const Pickup = ({ treat, ids, px }) => {
  const real = treat.kind === 'treat'
  const size = real ? TREAT_SIZE : CRUMB_SIZE
  const scale = real ? Math.max(1, TREAT_MIN_PX / (TREAT_SIZE.width * px)) : 1
  const left = Math.round(treat.x) - size.width * scale / 2
  const top = -Math.round(treat.y) - size.height * scale / 2

  return (
    <g data-treat={treat.id} data-kind={treat.kind}>
      <use
        href={`#${ real ? ids.treat : ids.crumb }`}
        transform={`translate(${ left } ${ top }) scale(${ scale })`}
      />
    </g>
  )
}

const Thorn = ({ thorn, index, ids }) => (
  <g data-thorn={index}>
    <use
      href={`#${ ids.thorn }`}
      x={Math.round(thorn.x) - THORN_SIZE.width / 2}
      y={-Math.round(thorn.y) - THORN_SIZE.height / 2}
    />
  </g>
)

const POST_LEGEND = { p: 'var(--edge)' }
const FLAG_LEGEND = { p: 'var(--edge)', f: 'var(--accent)' }

const topAt = (level, x) => level.heights[Math.min(level.length - 1, Math.max(0, Math.floor(x)))]

const SIGN_COLOURS = {
  up: { background: 'var(--good-soft)', color: 'var(--good)' },
  down: { background: 'var(--bad-soft)', color: 'var(--bad)' },
  joke: { background: 'var(--paper)', color: 'var(--ink)' },
  hour: { background: 'var(--paper)', color: 'var(--ink)' }
}

// A sign on a post in the ground: an hour mark, the "now" flag or a move sign.
const Sign = ({ x, label, kind, level, px, flag = false }) => {
  const ground = topAt(level, x) ?? 0
  const rows = flag ? FLAG_ROWS : POST_ROWS
  const left = (Math.round(x) - 1) * px
  const top = -(ground + rows.length) * px

  return (
    <div className='absolute' style={{ left, top }} aria-hidden='true'>
      <PixelArt rows={rows} legend={flag ? FLAG_LEGEND : POST_LEGEND} px={px} />
      <span
        className='absolute whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-extrabold'
        style={{
          left: px * 1.5,
          bottom: (rows.length + 1) * px,
          transform: 'translateX(-50%)',
          border: '2px solid var(--edge)',
          ...SIGN_COLOURS[kind]
        }}
      >
        {label}
      </span>
    </div>
  )
}

// The walk's only teaching: a word over the first held jump, the first spring and the first hole,
// once each. "Hold!" ends just before the spot to press, so the pet walks under it a moment before
// it is time, high enough to clear the streak count over the pet and short of the treats the jump
// gets. The spring's sits close over its pad, so it is in view by the time the pet stands level
// with it.
const HINT_AIR = { hold: 34, hole: 22, spring: 10 }
const HOLD_HINT_LEAD = 10

// Hints closer than this would overlap, so the later kind in HINT_ORDER is left out.
const HINT_GAP = 30

const DARK_OUTLINE = [
  '0 2px 0 var(--edge)',
  '0 -2px 0 var(--edge)',
  '2px 0 0 var(--edge)',
  '-2px 0 0 var(--edge)'
].join(', ')

const byStart = (a, b) => a.x0 - b.x0
const isHeld = (action) => action.hold

const holdHintOf = ({ plan = [], heights }) => {
  const action = plan.find(isHeld)
  const ground = action ? heights[Math.round(action.x)] : null
  if (ground === null || ground === undefined) return null

  return { x: action.x - HOLD_HINT_LEAD, y: ground + HINT_AIR.hold, text: 'Hold!' }
}

const holeHintOf = ({ holes }) => {
  const [hole] = [...holes].sort(byStart)

  return hole ? { x: (hole.x0 + hole.x1) / 2, y: hole.top + HINT_AIR.hole, text: 'Jump!' } : null
}

const springHintOf = ({ springs }) => {
  const [spring] = [...springs].sort(byStart)
  if (!spring) return null

  return { x: (spring.x0 + spring.x1) / 2, y: spring.top + HINT_AIR.spring, text: 'Tap here' }
}

const HINT_ORDER = [holdHintOf, springHintOf, holeHintOf]

const hintsOf = (level) => HINT_ORDER.reduce((kept, hintOf) => {
  const hint = hintOf(level)
  const isNear = (other) => hint && Math.abs(other.x - hint.x) < HINT_GAP

  return hint && !kept.some(isNear) ? [...kept, hint] : kept
}, [])

const Hint = ({ x, y, text, px }) => (
  <span
    className='absolute whitespace-nowrap font-display text-xl font-bold'
    style={{
      left: x * px,
      top: -y * px,
      transform: 'translate(-50%, -100%)',
      color: 'var(--sun)',
      background: 'var(--edge)',
      padding: '0 6px',
      textShadow: DARK_OUTLINE
    }}
    aria-hidden='true'
  >
    {text}
  </span>
)

/**
 * @param {{ level: Object, px: number, ids: { crumb: string, treat: string, thorn: string,
 *   dirt: string } }} props `ids` are the SVG ids, unique on the page
 */
const TerrainView = ({ level, px, ids }) => {
  const { holes, springs, treats, thorns = [], marks, signs, bottom, top } = level
  const x0 = -SIDE
  const width = level.length + SIDE * 2
  const ceiling = top + AIR
  const height = ceiling - bottom

  return (
    <>
      <svg
        className='absolute'
        style={{ left: x0 * px, top: -ceiling * px }}
        width={width * px}
        height={height * px}
        viewBox={`${ x0 } ${ -ceiling } ${ width } ${ height }`}
        shapeRendering='crispEdges'
        aria-hidden='true'
      >
        <defs>
          <Dirt id={ids.dirt} />
          <symbol id={ids.crumb} overflow='visible'>
            <PixelSprite rows={CRUMB} />
          </symbol>
          <symbol id={ids.treat} overflow='visible'>
            <PixelSprite rows={TREAT} />
          </symbol>
          <symbol id={ids.thorn} overflow='visible'>
            <PixelSprite rows={THORN} />
          </symbol>
        </defs>
        <Ground level={level} dirtId={ids.dirt} />
        {holes.map((hole) => <Pit key={hole.x0} hole={hole} bottom={bottom} />)}
        {springs.map((spring, index) => <Spring key={spring.x0} spring={spring} index={index} />)}
        {thorns.map((thorn, index) => (
          <Thorn key={`${ thorn.x }-${ thorn.y }`} thorn={thorn} index={index} ids={ids} />
        ))}
        {treats.map((treat) => <Pickup key={treat.id} treat={treat} ids={ids} px={px} />)}
      </svg>
      {marks.map((mark, index) => (
        <Sign
          key={mark.label}
          x={mark.x}
          label={mark.label}
          kind='hour'
          level={level}
          px={px}
          flag={index === marks.length - 1}
        />
      ))}
      {signs.map((sign) => (
        <Sign key={`${ sign.kind }-${ sign.x }`} {...sign} level={level} px={px} />
      ))}
      {hintsOf(level).map((hint) => <Hint key={hint.text} {...hint} px={px} />)}
    </>
  )
}

export const Terrain = memo(TerrainView)
