import { PetArt } from '@/app/components/pet/PetArt'
import { BadgeArt } from '@/app/components/share/BadgeArt'
import { badgeArtOf } from '@/app/lib/share/badge'

// A share card as the share page shows it: the pet under its sky, the headline, the big number
// and one line. No hooks, so it renders on the server.

const PET_SIZE = 192

// A habitat card's other pets stand smaller around its main one: up to 3 in a back row, the
// rest beside it in front, so the group fits a phone.
const GROUP = { main: 128, other: 64, back: 3 }

// A result's big words in its own colour, so a win, a loss and a tie look different.
const TONE_COLOURS = {
  won: 'var(--accent)',
  lost: 'var(--bad)',
  tie: 'var(--ink)'
}

const BIG_BADGE_SIZE = 144

// Hard bands, like the habitat's pixel sky.
const SKY = {
  sunny: [
    'linear-gradient(var(--sky-sunny-top) 0 40%,',
    'color-mix(in srgb, var(--sky-sunny-top) 50%, var(--sky-sunny-bottom)) 40% 70%,',
    'var(--sky-sunny-bottom) 70%)'
  ].join(' '),
  grave: [
    'linear-gradient(var(--sky-cloudy-top) 0 40%,',
    'color-mix(in srgb, var(--sky-cloudy-top) 50%, var(--sky-cloudy-bottom)) 40% 70%,',
    'var(--sky-cloudy-bottom) 70%)'
  ].join(' ')
}

const GROUND = {
  sunny: { background: 'var(--grass)', borderColor: 'var(--grass-edge)' },
  grave: { background: 'var(--grave)', borderColor: 'var(--grave-deep)' }
}

const BADGE_MOST = 56

const Badge = ({ badge }) => {
  const art = badgeArtOf(badge)
  if (!art) return null

  const scale = Math.floor(BADGE_MOST / Math.max(art.width, art.height))

  return (
    <svg
      width={art.width * scale}
      height={art.height * scale}
      viewBox={`0 0 ${ art.width } ${ art.height }`}
      shapeRendering='crispEdges'
      aria-hidden='true'
      className='shrink-0'
    >
      {art.paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}

const Others = ({ others }) => others.map(({ pet, wear }, index) => (
  <PetArt key={index} state={pet} wear={wear} size={GROUP.other} withStyles={false} />
))

const Group = ({ view }) => {
  const back = view.others.slice(0, GROUP.back)
  const [left, right] = view.others.slice(GROUP.back)

  return (
    <div className='flex flex-col items-center'>
      <div className='-mb-6 flex items-end justify-center'>
        <Others others={back} />
      </div>
      <div className='flex items-end justify-center'>
        {left && <Others others={[left]} />}
        <PetArt state={view.pet} wear={view.wear} size={GROUP.main} withStyles={false} />
        {right && <Others others={[right]} />}
      </div>
    </div>
  )
}

// A badge card shows its badge where the pet would stand, a habitat its pets together.
const Hero = ({ view }) => {
  if (view.bigBadge) {
    return (
      <div className='pb-4'>
        <BadgeArt badge={view.bigBadge.badge} size={BIG_BADGE_SIZE} />
      </div>
    )
  }

  if (view.others.length > 0) return <Group view={view} />

  return <PetArt state={view.pet} wear={view.wear} size={PET_SIZE} withStyles={false} />
}

const Scene = ({ view }) => {
  const look = view.pet?.stage === 'ghost' ? 'grave' : 'sunny'

  return (
    <div className='flex flex-col justify-end' style={{ background: SKY[look] }}>
      <div className='flex justify-center pt-6'>
        <Hero view={view} />
      </div>
      <div className='h-6 border-t-[6px]' style={GROUND[look]} />
    </div>
  )
}

const Chips = ({ chips }) => {
  if (chips.length === 0) return null

  return (
    <p className='flex flex-wrap gap-2'>
      {chips.map((chip) => (
        <span
          key={chip}
          className='chip border-2'
          style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
        >
          {chip}
        </span>
      ))}
    </p>
  )
}

// A daily month's 30 days, green on a day the player bought. Says when, never at what price.
// The squares share the row, so it fits any width.
const Squares = ({ squares }) => {
  if (!squares) return null

  return (
    <p
      className='grid w-full max-w-[22rem] gap-[2px]'
      style={{ gridTemplateColumns: `repeat(${ squares.length }, minmax(0, 1fr))` }}
      aria-label={`Bought on ${ squares.filter(Boolean).length } days`}
    >
      {squares.map((bought, day) => (
        <span
          key={day}
          className='h-6 min-w-0 rounded-sm'
          style={{ background: bought ? 'var(--good)' : 'var(--line)' }}
        />
      ))}
    </p>
  )
}

// A habitat card's points: what the game has, one row each behind a small square.
const Points = ({ points = [] }) => {
  if (points.length === 0) return null

  return (
    <ul className='flex flex-col gap-1.5 font-bold'>
      {points.map((point) => (
        <li key={point} className='flex items-baseline gap-2'>
          <span
            aria-hidden='true'
            className='size-2.5 shrink-0 rounded-sm'
            style={{ background: 'var(--accent)' }}
          />
          {point}
        </li>
      ))}
    </ul>
  )
}

const Rows = ({ rows }) => {
  if (rows.length === 0) return null

  return (
    <ul className='flex flex-col gap-1 text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      {rows.map((row) => <li key={row}>{row}</li>)}
    </ul>
  )
}

/**
 * @param {{ view: Object }} props A card view (lib/share/view.js cardViewOf) that is ok
 */
export const ShareCard = ({ view }) => (
  <article
    className='toy-card grid grid-cols-1 overflow-hidden sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'
  >
    <Scene view={view} />
    <div className='flex min-w-0 flex-col gap-3 p-5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex flex-col gap-1'>
          <p className='text-xs font-extrabold tracking-widest' style={{ color: 'var(--accent)' }}>
            LONGTAILS
          </p>
          <h1 className='font-display text-2xl font-bold leading-tight sm:text-3xl'>
            {view.title}
          </h1>
        </div>
        <Badge badge={view.badge} />
      </div>
      <p
        className='font-display text-5xl font-bold leading-none tabular-nums'
        style={{ color: TONE_COLOURS[view.tone] ?? 'var(--accent)' }}
      >
        {view.stat}
      </p>
      <Squares squares={view.squares} />
      <Chips chips={view.chips} />
      {view.line && <p className='font-bold'>{view.line}</p>}
      <Points points={view.points} />
      <Rows rows={view.rows} />
    </div>
  </article>
)
