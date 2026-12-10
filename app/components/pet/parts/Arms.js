import { fixed, round } from '@/app/components/pet/lib/geometry'
import { Pivot } from '@/app/components/pet/parts/Pivot'

const SIDES = { left: 1, right: -1 }

// Where the hand ends up, so props like the newspaper can sit in it.
export const handOf = (anatomy, side, outward) => {
  const shoulder = anatomy.shoulders[side]
  const angle = SIDES[side] * outward * Math.PI / 180

  return {
    x: fixed(shoulder.x - Math.sin(angle) * anatomy.armLength),
    y: fixed(shoulder.y + Math.cos(angle) * anatomy.armLength)
  }
}

const Arm = ({ art, side, outward, fill }) => {
  const { anatomy, colours, stroke } = art
  const shoulder = anatomy.shoulders[side]
  const width = anatomy.armWidth
  const length = anatomy.armLength

  const placement = [
    `translate(${ round(shoulder.x) } ${ round(shoulder.y) })`,
    `rotate(${ round(SIDES[side] * outward) })`
  ].join(' ')

  return (
    <Pivot x={shoulder.x} y={shoulder.y} className={`lt-arm lt-arm-${ side }`}>
      <g transform={placement}>
        <rect
          x={round(-width / 2)}
          y={round(-width / 2)}
          width={round(width)}
          height={round(length + width / 2)}
          rx={round(width / 2)}
          fill={fill || colours.body}
          stroke={colours.outline}
          strokeWidth={stroke}
        />
      </g>
    </Pivot>
  )
}

export const Arms = ({ art, pose, fill }) => (
  <g>
    <Arm art={art} side='left' outward={pose.left} fill={fill} />
    <Arm art={art} side='right' outward={pose.right} fill={fill} />
  </g>
)
