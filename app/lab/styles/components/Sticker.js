import { LogoDisc, RoundClip, ThoughtBubble, Zzz } from '@/app/lab/styles/components/bits'
import { Face, Pair } from '@/app/lab/styles/components/faces'

// Option C, bold sticker: flat shapes with one confident outline, a big head on a small body,
// cut out with a white border and lifted off the page by a soft shadow, like a sticker pack. The
// logo is the badge on its tummy.

const LINE = 3
const STICKER = 'lab-sticker'

// The white die-cut border and the shadow come from one filter on the whole pet: grow its shape
// by a few units, paint that white, and drop a blurred copy underneath.
const StickerCut = () => (
  <filter id={STICKER} x='-25%' y='-25%' width='150%' height='150%'>
    <feMorphology in='SourceAlpha' operator='dilate' radius='4.2' result='grown' />
    <feGaussianBlur in='grown' stdDeviation='2.4' result='blur' />
    <feOffset in='blur' dx='0.6' dy='2.6' result='drop' />
    <feFlood floodColor='#1b1424' floodOpacity='0.26' />
    <feComposite in2='drop' operator='in' result='shadow' />
    <feFlood floodColor='#ffffff' />
    <feComposite in2='grown' operator='in' result='border' />
    <feMerge>
      <feMergeNode in='shadow' />
      <feMergeNode in='border' />
      <feMergeNode in='SourceGraphic' />
    </feMerge>
  </filter>
)

const outlined = (palette, fill) => ({
  fill,
  stroke: palette.ink,
  strokeWidth: LINE,
  strokeLinejoin: 'round'
})

const HEADS = {
  round: { cx: 50, cy: 43, rx: 31, ry: 26 },
  wide: { cx: 50, cy: 47, rx: 34, ry: 22 }
}

const FACES = {
  round: { eyeY: 46, gap: 12.5, mouthY: 55, blushY: 53, blushGap: 21, eye: 0.95, sweat: [79, 32] },
  muzzle: { eyeY: 43, gap: 13, mouthY: 58.5, blushY: 51, blushGap: 22, eye: 0.95, sweat: [79, 32] },
  frog: { eyeY: 27, gap: 17, mouthY: 52, blushY: 50, blushGap: 25, eye: 0.95, sweat: [83, 40] }
}

const DOG_EAR = 'M 30 22 C 17 18 9 32 12 46 C 13 54 22 55 25 48 C 28 40 32 30 30 22 Z'
const CAT_EAR = 'M 22 32 L 25 8 Q 26 5 29 7 L 44 20 Z'

const SPECIES = {
  dog: {
    face: 'muzzle',
    Front: ({ palette }) => (
      <g>
        <Pair><path d={DOG_EAR} {...outlined(palette, palette.shade)} /></Pair>
        <ellipse cx='50' cy='56' rx='9.5' ry='6.5' fill={palette.light} />
        <ellipse cx='50' cy='51.5' rx='3.6' ry='2.6' fill={palette.ink} />
      </g>
    )
  },
  cat: {
    face: 'round',
    mouth: 'cat',
    Back: ({ palette }) => (
      <Pair>
        <path d={CAT_EAR} {...outlined(palette, palette.body)} />
        <path d='M 26 27 L 27.5 14 L 37 22 Z' fill={palette.blush} opacity='0.7' />
      </Pair>
    )
  },
  frog: {
    face: 'frog',
    head: 'wide',
    mouth: 'wide',
    Back: ({ palette }) => (
      <Pair><circle cx='33' cy='28' r='12' {...outlined(palette, palette.body)} /></Pair>
    )
  },
  bear: {
    face: 'muzzle',
    Back: ({ palette }) => (
      <Pair>
        <circle cx='26' cy='22' r='9' {...outlined(palette, palette.body)} />
        <circle cx='26' cy='22' r='4.5' fill={palette.shade} />
      </Pair>
    ),
    Front: ({ palette }) => (
      <g>
        <ellipse cx='50' cy='56' rx='10.5' ry='7.5' fill={palette.light} />
        <ellipse cx='50' cy='52' rx='4' ry='2.8' fill={palette.ink} />
      </g>
    )
  },
  plain: {
    face: 'round',
    Back: ({ palette }) => (
      <g>
        <path d='M 50 18 V 8' stroke={palette.ink} strokeWidth={LINE} strokeLinecap='round' />
        <circle cx='50' cy='7' r='4.5' {...outlined(palette, palette.light)} />
      </g>
    )
  }
}

const BODY = 'M 33 62 C 30 78 33 89 41 89 L 59 89 C 67 89 70 78 67 62 Z'

/**
 * Option C: bold sticker.
 * @param {Object} props
 * @param {Object} props.look From lookOf(subject, mood)
 * @param {number} props.size Pixels
 */
export const StickerPet = ({ look, size }) => {
  const { palette, mood } = look
  const species = SPECIES[look.species] ?? SPECIES.plain
  const head = HEADS[species.head ?? 'round']
  const face = FACES[species.face]
  const { Back, Front } = species

  return (
    <svg
      viewBox='0 0 100 100'
      width={size}
      height={size}
      className={`lab-sticker lab-${ mood }`}
      role='img'
      aria-label={`${ look.name } is ${ mood }`}
    >
      <defs>
        <RoundClip />
        <StickerCut />
      </defs>
      <g className='lab-bob'>
        <g filter={`url(#${ STICKER })`}>
          <Pair>
            <ellipse cx='41' cy='89' rx='6.5' ry='4' {...outlined(palette, palette.shade)} />
            <ellipse
              cx='32'
              cy='74'
              rx='4.5'
              ry='6.5'
              {...outlined(palette, palette.body)}
              transform='rotate(20 32 74)'
            />
          </Pair>
          <path d={BODY} {...outlined(palette, palette.body)} />
          <ellipse cx='50' cy='78' rx='11' ry='9' fill={palette.light} />
          {Back && <Back palette={palette} />}
          <ellipse {...head} {...outlined(palette, palette.body)} />
          <ellipse
            cx={head.cx - 13}
            cy={head.cy - head.ry * 0.55}
            rx='7'
            ry='3.5'
            fill={palette.light}
            opacity='0.8'
            transform={`rotate(-24 ${ head.cx - 13 } ${ head.cy - head.ry * 0.55 })`}
          />
          {Front && <Front palette={palette} />}
          <Face look={look} mouth={species.mouth} face={face} />
          <LogoDisc
            x={50}
            y={78}
            r={6.2}
            href={look.imageUrl}
            ring='#ffffff'
            ringWidth={1.6}
            edge={palette.ink}
            edgeWidth={2}
          />
        </g>
      </g>
      {mood === 'asleep' && <Zzz colour={palette.line} x={76} y={20} />}
      {mood === 'hungry' && <ThoughtBubble species={look.species} line={palette.ink} width={2.2} x={82} y={16} />}
    </svg>
  )
}
