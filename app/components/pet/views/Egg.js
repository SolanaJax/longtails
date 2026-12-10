import { round } from '@/app/components/pet/lib/geometry'
import { BodyFill, BodyOutline } from '@/app/components/pet/parts/Body'
import { CollarBand, Tag } from '@/app/components/pet/parts/Collar'
import { Eyes } from '@/app/components/pet/parts/Eyes'
import { Brows, Cheeks, Sweat, Tears } from '@/app/components/pet/parts/Face'
import { HeadItems } from '@/app/components/pet/parts/Items'
import { Pivot } from '@/app/components/pet/parts/Pivot'
import { Tail } from '@/app/components/pet/parts/Tail'
import { Leash, Newspaper } from '@/app/components/pet/props/Things'

export const EGG_EYE_R = 7.2

// The egg's shell pattern comes from the same marking trait as the grown pet.

const Speckles = ({ body, colour }) => (
  <g fill={colour}>
    <circle cx={body.cx - 14} cy={body.cy + 4} r='2.2' />
    <circle cx={body.cx + 16} cy={body.cy + 12} r='1.8' />
    <circle cx={body.cx - 6} cy={body.cy + 24} r='2' />
    <circle cx={body.cx + 20} cy={body.cy - 20} r='1.6' />
    <circle cx={body.cx - 22} cy={body.cy - 16} r='1.8' />
  </g>
)

const Spots = ({ body, colour }) => (
  <g fill={colour}>
    <circle cx={body.cx - 18} cy={body.cy + 8} r='7' />
    <circle cx={body.cx + 20} cy={body.cy + 2} r='5' />
    <circle cx={body.cx + 10} cy={body.cy + 30} r='6' />
    <circle cx={body.cx - 22} cy={body.cy - 24} r='4' />
  </g>
)

const Zigzag = ({ body, colour }) => {
  const y = body.cy + 10
  const points = Array.from({ length: 11 }, (_, index) => {
    const x = body.cx - body.rx - 4 + index * (body.rx * 2 + 8) / 10

    return `${ round(x) } ${ index % 2 === 0 ? y - 5 : y + 5 }`
  })

  return (
    <path
      d={`M ${ points.join(' L ') }`}
      fill='none'
      stroke={colour}
      strokeWidth='7'
      strokeLinejoin='round'
    />
  )
}

const Blotch = ({ body, colour }) => (
  <path
    d={`M ${ body.cx + 4 } ${ body.cy + 6 } q 18 -10 24 6 q 4 16 -12 18 q -16 2 -12 -24 Z`}
    fill={colour}
  />
)

const TopCap = ({ body, colour }) => (
  <ellipse
    cx={body.cx}
    cy={body.cy - body.ry * 1.05}
    rx={body.rx * 1.2}
    ry={body.ry * 0.55}
    fill={colour}
  />
)

const BottomBand = ({ body, colour }) => (
  <rect
    x={body.cx - body.rx}
    y={body.cy + body.ry * 0.62}
    width={body.rx * 2}
    height={body.ry}
    fill={colour}
  />
)

const SHELLS = {
  none: Speckles,
  spots: Spots,
  stripes: Zigzag,
  patch: Blotch,
  cap: TopCap,
  socks: BottomBand
}

const Shell = ({ art }) => {
  const Pattern = SHELLS[art.genome.marking] || Speckles
  const colour = art.genome.marking === 'stripes' ? art.colours.accent : art.colours.body

  return <Pattern body={art.anatomy.body} colour={colour} />
}

const TEETH = 8
const CAP_LIFT = 19
const CAP_TILT = -13

// The shell breaks along a zigzag a third of the way down.
const crackOf = (body) => {
  const y = body.cy - body.ry * 0.3
  const left = body.cx - body.rx - 6
  const width = body.rx * 2 + 12

  const points = Array.from({ length: TEETH + 1 }, (_, index) => ({
    x: round(left + index * width / TEETH),
    y: round(index % 2 === 0 ? y - 4.5 : y + 4.5)
  }))

  return { y, points }
}

const zigzagOf = (points) => points.map((p) => `${ p.x } ${ p.y }`).join(' L ')

const halfOf = (crack, edgeY) => {
  const first = crack.points[0]
  const last = crack.points[crack.points.length - 1]

  return `M ${ zigzagOf(crack.points) } L ${ last.x } ${ edgeY } L ${ first.x } ${ edgeY } Z`
}

const ShellPiece = ({ art, clipId }) => {
  const { colours, ids, stroke, path } = art

  return (
    <g clipPath={`url(#${ clipId })`}>
      <BodyFill path={path} colour={colours.belly} />
      <g clipPath={`url(#${ ids.body })`}>
        <Shell art={art} />
      </g>
      <BodyOutline path={path} colour={colours.outline} width={stroke} />
    </g>
  )
}

const CrackEdge = ({ art, crack }) => (
  <path
    d={`M ${ zigzagOf(crack.points) }`}
    fill='none'
    stroke={art.colours.outline}
    strokeWidth={art.stroke}
    strokeLinejoin='round'
    clipPath={`url(#${ art.ids.body })`}
  />
)

// The hatchling's head, peeking out over the broken shell.
const Hatchling = ({ art, crack, look, sulking }) => {
  const { anatomy, colours, stroke } = art
  const { body } = anatomy
  const eyeY = crack.y - 9

  const peeking = {
    ...art,
    anatomy: {
      ...anatomy,
      eyeR: EGG_EYE_R,
      eyeGap: 11.5,
      eyeY,
      collarY: crack.y + 22,
      mouthY: crack.y + 4
    }
  }

  return (
    <g>
      <ellipse
        cx={body.cx}
        cy={crack.y + 2}
        rx={round(body.rx * 0.74)}
        ry={24}
        fill={colours.body}
        stroke={colours.outline}
        strokeWidth={stroke}
      />
      {!sulking && (
        <g>
          {look.blush && <Cheeks art={peeking} sick={false} />}
          <Eyes art={peeking} look={{ ...look, bags: false }} clipId={art.ids.eggEye} />
          {look.brows && <Brows art={peeking} kind={look.brows} />}
          <Tears art={peeking} kind={look.tears} />
        </g>
      )}
    </g>
  )
}

const Cap = ({ art, crack, clipId }) => {
  const pivot = crack.points[1]

  return (
    <g transform={`translate(0 ${ -CAP_LIFT }) rotate(${ CAP_TILT } ${ pivot.x } ${ pivot.y })`}>
      <ShellPiece art={art} clipId={clipId} />
      <CrackEdge art={art} crack={crack} />
      <HeadItems art={art} top={art.anatomy.body.cy - art.anatomy.body.ry} />
    </g>
  )
}

export const Egg = ({ art, pose, pet }) => {
  const { anatomy, ids } = art
  const { body, ground } = anatomy
  const crack = crackOf(body)
  const lowerId = `${ ids.body }-lower`
  const upperId = `${ ids.body }-upper`

  return (
    <Pivot x={body.cx} y={ground} className='lt-wobble'>
      <defs>
        <clipPath id={lowerId}>
          <path d={halfOf(crack, 200)} />
        </clipPath>
        <clipPath id={upperId}>
          <path d={halfOf(crack, 0)} />
        </clipPath>
      </defs>
      <Tail art={art} />
      <Hatchling art={art} crack={crack} look={pose.face} sulking={pose.sulking} />
      <ShellPiece art={art} clipId={lowerId} />
      {pose.has('leash') && (
        <g clipPath={`url(#${ ids.body })`}>
          <CollarBand art={art} />
        </g>
      )}
      <CrackEdge art={art} crack={crack} />
      <Cap art={art} crack={crack} clipId={upperId} />
      <Tag
        art={art}
        clipId={ids.tag}
        imageUrl={pet.imageUrl}
        symbol={pet.symbol}
        loop={pose.has('leash')}
      />
      {pose.has('nervous') && <Sweat art={art} />}
      {pose.has('news') && <Newspaper art={art} egg />}
      {pose.has('leash') && <Leash art={art} />}
    </Pivot>
  )
}
