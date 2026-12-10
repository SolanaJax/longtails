import { BOB_ROW, HEIGHT, spriteOf, WIDTH } from '@/app/lab/styles/components/pixels'

// Option B, the pixel sprite: a 23 by 24 sprite in four tones of the logo colour, drawn at a
// whole number of screen pixels per sprite pixel so it stays crisp. The upper body bobs one pixel
// on a two frame loop, and the eyes blink.

const FIXED_TONES = {
  white: '#ffffff',
  blue: '#7cc8ff',
  red: '#e5484d',
  bone: '#f3ead6',
  fish: '#8ec9ef',
  fly: '#4a4458',
  honey: '#f0a830',
  gold: '#f2bd55',
  goldLight: '#fff0b8',
  goldInk: '#8a5a12'
}

const colourOf = (palette, tone) => {
  if (tone === 'pink') return palette.blush

  return FIXED_TONES[tone] ?? palette[tone]
}

// Joins neighbouring pixels of one colour in a row into one rectangle, so a sprite is a few
// dozen shapes instead of hundreds.
const runsOf = (pixels, palette) => {
  const last = new Map()

  pixels.forEach(([x, y, tone]) => last.set(`${ x },${ y }`, colourOf(palette, tone)))

  const cells = [...last.entries()].map(([key, colour]) => {
    const [x, y] = key.split(',').map(Number)

    return { x, y, colour }
  })

  const byPlace = (a, b) => a.y - b.y || a.x - b.x

  return cells.sort(byPlace).reduce((runs, cell) => {
    const run = runs.at(-1)
    const sameRow = run && run.y === cell.y && run.colour === cell.colour
    const joins = sameRow && run.x + run.width === cell.x

    if (joins) {
      run.width += 1

      return runs
    }

    return [...runs, { ...cell, width: 1 }]
  }, [])
}

const isUpper = ([, y]) => y < BOB_ROW

const isLower = ([, y]) => y >= BOB_ROW

const Runs = ({ pixels, palette }) => (
  <g>
    {runsOf(pixels, palette).map((run) => (
      <rect
        key={`${ run.x },${ run.y }`}
        x={run.x}
        y={run.y}
        width={run.width}
        height='1'
        fill={run.colour}
      />
    ))}
  </g>
)

/**
 * Option B: pixel sprite.
 * @param {Object} props
 * @param {Object} props.look From lookOf(subject, mood)
 * @param {number} props.size Pixels
 */
export const PixelPet = ({ look, size }) => {
  const { palette, mood } = look
  const sprite = spriteOf(look)
  const scale = Math.max(1, Math.floor(size / HEIGHT))
  const span = size / scale
  const left = (WIDTH - span) / 2
  const top = (HEIGHT - span) / 2

  return (
    <svg
      viewBox={`${ left } ${ top } ${ span } ${ span }`}
      width={size}
      height={size}
      shapeRendering='crispEdges'
      className={`lab-pixel lab-${ mood }`}
      role='img'
      aria-label={`${ look.name } is ${ mood }`}
    >
      <rect x='4' y='23' width='15' height='1' fill='#000000' opacity='0.12' />
      <Runs pixels={sprite.base.filter(isLower)} palette={palette} />
      <g className='lab-upper'>
        <Runs pixels={sprite.base.filter(isUpper)} palette={palette} />
        <g className={sprite.shut.length ? 'lab-open' : undefined}>
          <Runs pixels={sprite.eyes} palette={palette} />
        </g>
        {sprite.shut.length > 0 && (
          <g className='lab-shut' opacity='0'>
            <Runs pixels={sprite.shut} palette={palette} />
          </g>
        )}
      </g>
    </svg>
  )
}
