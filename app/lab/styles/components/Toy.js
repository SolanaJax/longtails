import { LogoDisc, RoundClip, ThoughtBubble, Zzz } from '@/app/lab/styles/components/bits'
import { Face, Pair } from '@/app/lab/styles/components/faces'

// Option D, vinyl toy: no outlines, soft light from the top left like a small 3D figure, a glossy
// highlight, and the pet hugs its own coin, with the logo on the coin. The coin says "token pet"
// at any size, for every species.

const BODIES = {
  round: 'M 50 20 C 75 20 88 41 88 62 C 88 82 72 91 50 91 C 28 91 12 82 12 62 C 12 41 25 20 50 20 Z',
  wide: 'M 50 32 C 78 32 90 47 90 66 C 90 83 72 91 50 91 C 28 91 10 83 10 66 C 10 47 22 32 50 32 Z'
}

const FACES = {
  round: { eyeY: 49, gap: 14, mouthY: 58, blushY: 57, blushGap: 24, eye: 1.1, sweat: [81, 36] },
  muzzle: { eyeY: 46, gap: 14.5, mouthY: 60, blushY: 55, blushGap: 25, eye: 1.1, sweat: [81, 36] },
  frog: { eyeY: 33, gap: 19, mouthY: 54, blushY: 53, blushGap: 27, eye: 1.1, sweat: [84, 44] }
}

const DOG_EAR = 'M 31 26 C 18 22 9 36 11 50 C 12 59 21 60 24 53 C 27 45 32 35 31 26 Z'
const CAT_EAR = 'M 20 40 L 22 11 Q 23 7 27 9 L 45 24 Z'

const SPECIES = {
  dog: {
    face: 'muzzle',
    Front: ({ fill, palette }) => (
      <g>
        <Pair><path d={DOG_EAR} fill={fill.ear} /></Pair>
        <ellipse cx='50' cy='57' rx='9.5' ry='6.5' fill={palette.light} />
        <ellipse cx='50' cy='53' rx='3.8' ry='2.7' fill={palette.ink} />
      </g>
    )
  },
  cat: {
    face: 'round',
    mouth: 'cat',
    Back: ({ fill, palette }) => (
      <Pair>
        <path d={CAT_EAR} fill={fill.body} />
        <path d='M 25 33 L 26 17 L 38 27 Z' fill={palette.blush} opacity='0.6' />
      </Pair>
    )
  },
  frog: {
    face: 'frog',
    body: 'wide',
    mouth: 'wide',
    Back: ({ fill }) => <Pair><circle cx='31' cy='33' r='14' fill={fill.body} /></Pair>
  },
  bear: {
    face: 'muzzle',
    Back: ({ fill, palette }) => (
      <Pair>
        <circle cx='26' cy='28' r='10' fill={fill.body} />
        <circle cx='26' cy='28' r='5' fill={palette.shade} />
      </Pair>
    ),
    Front: ({ palette }) => (
      <g>
        <ellipse cx='50' cy='57.5' rx='10.5' ry='7.5' fill={palette.light} />
        <ellipse cx='50' cy='53.5' rx='4.2' ry='3' fill={palette.ink} />
      </g>
    )
  },
  plain: {
    face: 'round',
    Back: ({ fill }) => (
      <g>
        <path
          d='M 50 22 C 49 14 53 10 57 12'
          fill='none'
          stroke={fill.shade}
          strokeWidth='3'
          strokeLinecap='round'
        />
        <circle cx='58' cy='12' r='4' fill={fill.body} />
      </g>
    )
  }
}

const gradientIdOf = (palette, name) => `toy-${ name }-${ palette.body.slice(1) }`

// The body is lit from the top left: light, then the body colour, then shade at the far edge.
const Gradients = ({ palette }) => (
  <g>
    <radialGradient id={gradientIdOf(palette, 'body')} cx='0.36' cy='0.3' r='0.78'>
      <stop offset='0' stopColor={palette.light} />
      <stop offset='0.42' stopColor={palette.body} />
      <stop offset='1' stopColor={palette.shade} />
    </radialGradient>
    <radialGradient id={gradientIdOf(palette, 'shade')} cx='0.35' cy='0.3' r='0.9'>
      <stop offset='0' stopColor={palette.body} />
      <stop offset='1' stopColor={palette.shade} />
    </radialGradient>
    <radialGradient id={gradientIdOf(palette, 'ear')} cx='0.4' cy='0.2' r='0.9'>
      <stop offset='0' stopColor={palette.shade} />
      <stop offset='1' stopColor={palette.deep} />
    </radialGradient>
    <radialGradient id='toy-coin' cx='0.35' cy='0.3' r='0.8'>
      <stop offset='0' stopColor='#fff6cf' />
      <stop offset='0.5' stopColor='#f4c552' />
      <stop offset='1' stopColor='#c98d1a' />
    </radialGradient>
    <radialGradient id='toy-floor' cx='0.5' cy='0.5' r='0.5'>
      <stop offset='0' stopColor='#000000' stopOpacity='0.22' />
      <stop offset='1' stopColor='#000000' stopOpacity='0' />
    </radialGradient>
  </g>
)

// The coin it hugs, with its paws round the sides.
const Coin = ({ look, fill }) => (
  <g>
    <circle cx='50' cy='76' r='11.5' fill='url(#toy-coin)' />
    <LogoDisc x={50} y={76} r={8.3} href={look.imageUrl} ring='#b67f14' ringWidth={0.8} />
    <ellipse
      cx='45'
      cy='70'
      rx='3'
      ry='1.4'
      fill='#ffffff'
      opacity='0.5'
      transform='rotate(-30 45 70)'
    />
    <Pair>
      <ellipse
        cx='38.5'
        cy='77'
        rx='5.6'
        ry='4.6'
        fill={fill.body}
        transform='rotate(-20 38.5 77)'
      />
    </Pair>
  </g>
)

/**
 * Option D: vinyl toy.
 * @param {Object} props
 * @param {Object} props.look From lookOf(subject, mood)
 * @param {number} props.size Pixels
 */
export const ToyPet = ({ look, size }) => {
  const { palette, mood } = look
  const species = SPECIES[look.species] ?? SPECIES.plain
  const body = BODIES[species.body ?? 'round']
  const face = FACES[species.face]
  const { Back, Front } = species

  const fill = {
    body: `url(#${ gradientIdOf(palette, 'body') })`,
    shade: `url(#${ gradientIdOf(palette, 'shade') })`,
    ear: `url(#${ gradientIdOf(palette, 'ear') })`
  }

  return (
    <svg
      viewBox='0 0 100 100'
      width={size}
      height={size}
      className={`lab-toy lab-${ mood }`}
      role='img'
      aria-label={`${ look.name } is ${ mood }`}
    >
      <defs>
        <RoundClip />
        <Gradients palette={palette} />
      </defs>
      <ellipse cx='50' cy='92' rx='34' ry='5' fill='url(#toy-floor)' className='lab-shadow' />
      <g className='lab-bob'>
        <Pair><ellipse cx='37' cy='89' rx='7.5' ry='4.2' fill={fill.shade} /></Pair>
        {Back && <Back fill={fill} palette={palette} />}
        <path d={body} fill={fill.body} />
        <ellipse
          cx='33'
          cy='33'
          rx='7.5'
          ry='4.2'
          fill='#ffffff'
          opacity='0.7'
          transform='rotate(-32 33 33)'
        />
        <circle cx='42.5' cy='27.5' r='1.6' fill='#ffffff' opacity='0.7' />
        {Front && <Front fill={fill} palette={palette} />}
        <Face look={look} mouth={species.mouth} face={face} />
        <Coin look={look} fill={fill} />
      </g>
      {mood === 'asleep' && <Zzz colour={palette.line} x={76} y={22} />}
      {mood === 'hungry' && <ThoughtBubble species={look.species} line={palette.line} x={82} y={16} />}
    </svg>
  )
}
