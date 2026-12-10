import { LogoDisc, RoundClip, ThoughtBubble, Zzz } from '@/app/lab/styles/components/bits'
import { Face, Pair } from '@/app/lab/styles/components/faces'

// Option A, soft and simple: one rounded mochi shape that is mostly head, tiny feet, a thin
// outline in a darker tint of the body, dark oval eyes with one highlight and a tiny mouth.
// One shade tone at the bottom, one soft highlight at the top. The logo is a small tag.

const LINE = 2

const BODIES = {
  round: 'M 50 25 C 73 25 87 41 87 63 C 87 81 71 90 50 90 C 29 90 13 81 13 63 C 13 41 27 25 50 25 Z',
  wide: 'M 50 36 C 77 36 89 50 89 67 C 89 83 72 90 50 90 C 28 90 11 83 11 67 C 11 50 23 36 50 36 Z'
}

// Where the face sits for each kind of head.
const FACES = {
  round: { eyeY: 60, gap: 13.5, mouthY: 69, blushY: 68, blushGap: 23 },
  muzzle: { eyeY: 57, gap: 14, mouthY: 72, blushY: 66, blushGap: 24 },
  frog: { eyeY: 38, gap: 19, mouthY: 64, blushY: 63, blushGap: 26 },
  plain: { eyeY: 56, gap: 13.5, mouthY: 64.5, blushY: 63, blushGap: 23 }
}

const DOG_EAR = 'M 30 31 C 18 27 9 40 11 54 C 12 63 21 64 24 57 C 27 49 31 40 30 31 Z'
const CAT_EAR = 'M 21 44 L 23 15 Q 24 11 28 13 L 46 28 Z'
const CAT_EAR_INSIDE = 'M 25 36 L 26 20 L 38 30 Z'

const ink = (palette) => ({ fill: palette.shade, stroke: palette.line, strokeWidth: LINE })

// Parts behind the head (cat and bear ears) and in front of it (dog ears, muzzles).
const SPECIES = {
  dog: {
    body: 'round',
    face: 'muzzle',
    Front: ({ palette, sad }) => (
      <g>
        <Pair>
          <path d={DOG_EAR} {...ink(palette)} transform={sad ? 'rotate(-10 30 31)' : undefined} />
        </Pair>
        <ellipse cx='50' cy='69' rx='10.5' ry='7.5' fill={palette.light} />
        <ellipse cx='50' cy='65' rx='3.6' ry='2.6' fill={palette.ink} />
      </g>
    )
  },
  cat: {
    body: 'round',
    face: 'round',
    Back: ({ palette, sad }) => (
      <Pair>
        <g transform={sad ? 'rotate(-14 32 32)' : undefined}>
          <path d={CAT_EAR} {...ink(palette)} fill={palette.body} strokeLinejoin='round' />
          <path d={CAT_EAR_INSIDE} fill={palette.blush} opacity='0.55' />
        </g>
      </Pair>
    ),
    Front: ({ palette }) => (
      <Pair>
        <path
          d='M 22 66 h -8 M 23 70 l -7 2'
          stroke={palette.line}
          strokeWidth='1.3'
          opacity='0.55'
          strokeLinecap='round'
        />
      </Pair>
    ),
    mouth: 'cat'
  },
  frog: {
    body: 'wide',
    face: 'frog',
    Back: ({ palette }) => (
      <Pair>
        <circle
          cx='31'
          cy='38'
          r='14'
          fill={palette.body}
          stroke={palette.line}
          strokeWidth={LINE}
        />
      </Pair>
    ),
    mouth: 'wide'
  },
  bear: {
    body: 'round',
    face: 'muzzle',
    Back: ({ palette }) => (
      <Pair>
        <circle
          cx='27'
          cy='32'
          r='9.5'
          fill={palette.body}
          stroke={palette.line}
          strokeWidth={LINE}
        />
        <circle cx='27' cy='32' r='5' fill={palette.shade} />
      </Pair>
    ),
    Front: ({ palette }) => (
      <g>
        <ellipse cx='50' cy='69.5' rx='11.5' ry='8.5' fill={palette.light} />
        <ellipse cx='50' cy='65.5' rx='4.2' ry='3' fill={palette.ink} />
      </g>
    )
  },
  plain: {
    body: 'round',
    face: 'plain',
    Back: ({ palette }) => (
      <path
        d='M 50 26 C 47 17 54 11 59 15'
        fill='none'
        stroke={palette.line}
        strokeWidth='2.6'
        strokeLinecap='round'
      />
    ),
    logo: 'belly'
  }
}

// A plain pet wears its logo big on its tummy; an animal wears a small tag.
const LOGO_SPOTS = {
  belly: { x: 50, y: 79, r: 6.8, ringWidth: 1.8, edgeWidth: 1.4 },
  tag: { x: 73, y: 79, r: 4.6, ringWidth: 1.3, edgeWidth: 1.2 }
}

const Logo = ({ look, belly }) => (
  <LogoDisc
    {...LOGO_SPOTS[belly ? 'belly' : 'tag']}
    href={look.imageUrl}
    ring='#ffffff'
    edge={look.palette.line}
  />
)

/**
 * Option A: soft and simple.
 * @param {Object} props
 * @param {Object} props.look From lookOf(subject, mood)
 * @param {number} props.size Pixels
 */
export const SoftPet = ({ look, size }) => {
  const { palette, mood } = look
  const species = SPECIES[look.species] ?? SPECIES.plain
  const face = FACES[species.face]
  const body = BODIES[species.body]
  const clip = `soft-${ species.body }`
  const sad = mood === 'sad'
  const { Back, Front } = species

  return (
    <svg
      viewBox='0 0 100 100'
      width={size}
      height={size}
      className={`lab-soft lab-${ mood }`}
      role='img'
      aria-label={`${ look.name } is ${ mood }`}
    >
      <defs>
        <RoundClip />
        <clipPath id={clip}><path d={body} /></clipPath>
      </defs>
      <ellipse
        cx='50'
        cy='92'
        rx='30'
        ry='3.2'
        fill='#000000'
        opacity='0.1'
        className='lab-shadow'
      />
      <g className='lab-bob'>
        <Pair>
          <ellipse
            cx='37'
            cy='89'
            rx='7'
            ry='4.2'
            fill={palette.shade}
            stroke={palette.line}
            strokeWidth={LINE}
          />
        </Pair>
        {Back && <Back palette={palette} sad={sad} />}
        <path d={body} fill={palette.body} />
        <g clipPath={`url(#${ clip })`}>
          <ellipse cx='50' cy='98' rx='46' ry='21' fill={palette.shade} opacity='0.8' />
          <ellipse
            cx='34'
            cy='36'
            rx='8'
            ry='4'
            fill={palette.light}
            opacity='0.6'
            transform='rotate(-30 34 36)'
          />
        </g>
        <path d={body} fill='none' stroke={palette.line} strokeWidth={LINE} />
        {Front && <Front palette={palette} sad={sad} />}
        <Face look={look} mouth={species.mouth} face={face} />
        <Logo look={look} belly={species.logo === 'belly'} />
      </g>
      {mood === 'asleep' && <Zzz colour={palette.line} />}
      {mood === 'hungry' && <ThoughtBubble species={look.species} line={palette.line} />}
    </svg>
  )
}
