import { plainCreatureOf, plainPartsOf } from '@/app/components/pet/hero/coin'
import { DOG } from '@/app/components/pet/hero/dog'
import { FIXED, heroColourOf, heroColoursOf, rampOf } from '@/app/components/pet/hero/ramp'
import { heroSceneOf } from '@/app/components/pet/hero/scene'
import { BRAND_HATS } from '@/app/components/pet/hero/things'
import { paletteFor } from '@/app/components/pet/lib/genome'
import { tempoOf } from '@/app/components/pet/lib/looks'
import { hashString } from '@/app/components/pet/lib/random'
import { poseOf } from '@/app/components/pet/lib/pose'
import { eggSceneOf } from '@/app/components/pet/pixel/egg'
import { outlined, pathsOf } from '@/app/components/pet/pixel/grid'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { classicFrameOf, frameOf } from '@/app/components/pet/pixel/scale'
import { accentTonesOf, sceneOf, tonesOf } from '@/app/components/pet/pixel/scene'
import { GHOST_TONES, paletteOf, SHARED } from '@/app/components/pet/pixel/tone'
import { Stride } from '@/app/components/pet/Stride'
import { PET_CSS } from '@/app/components/pet/styles'
import { wornLook } from '@/app/components/pet/wear'

// The longtail as pixel art. One grid pixel is always a whole number of screen pixels, so the
// art stays crisp: the picture is drawn at the biggest whole scale that fits and the rest of the
// box is air around it.

const SHADOW_OPACITY = 0.14
const GHOST_OPACITY = 0.9

// Off its food or unwell, the body goes duller and paler but keeps its own colour (see tone.js).
const FULL_SICKNESS = 0.55
const QUEASY = 0.6

const sicknessOf = (pose) => {
  const sickness = Math.min(1, pose.health.sickness / FULL_SICKNESS)

  return pose.face.green
    ? Math.max(sickness, QUEASY)
    : sickness
}

// An old pet goes grey. A well-known coin only a little, so its brand colour still says which
// coin it is; its grey brows, beard and ear tips still say it is old (famous.js).
const ELDER_GREY = { famous: 0.3, other: 1 }

const isFamousLook = (look) => Object.keys(look.famous ?? {}).length > 0

const greyOf = (pose, look) => {
  if (pose.stage !== 'elder') return 0

  return isFamousLook(look)
    ? ELDER_GREY.famous
    : ELDER_GREY.other
}

const bodyTonesOf = (pose, look) => {
  if (pose.ghost) return GHOST_TONES

  return paletteOf(look.base, {
    sick: sicknessOf(pose),
    pale: pose.has('thin') ? 1 : 0,
    grey: greyOf(pose, look),
    ...look.look.body
  })
}

// A well-known coin may want its fins in its own body colour, like an orca's (famous.js).
const finTonesOf = (bodyTones) => ({
  accentLight: bodyTones.body,
  accent: bodyTones.shade,
  accentShade: bodyTones.deep
})

const coloursFor = (pose, look) => {
  const bodyTones = bodyTonesOf(pose, look)

  const accentTones = look.famous?.fins === 'body' && !pose.ghost
    ? finTonesOf(bodyTones)
    : accentTonesOf(paletteOf, look.accent)

  return tonesOf({ bodyTones, shared: SHARED, accentTones })
}

// A well-known coin's own hat in place of the plain one (famous.js). Made once per hat.
const hatted = new Map()

const withHat = (creature, hat) => {
  if (!BRAND_HATS[hat]) return creature
  if (!hatted.has(hat)) {
    hatted.set(hat, { ...creature, headThings: { ...creature.headThings, hat: BRAND_HATS[hat] } })
  }

  return hatted.get(hat)
}

// The plain pet's ears, tail and marking come from the token's seed, unless it is a well-known
// coin with parts of its own.
const partsOf = (pet, look) => ({
  ...plainPartsOf(pet.seed ?? pet.address ?? 0),
  ...look.famous?.parts
})

// The pets drawn by hand so far (pet/hero): the dog, and the plain pet for a token with no
// animal. Every other pet is drawn by the pixel scene.
const HERO_CREATURES = new Map([
  ['dog', (pet, look) => withHat(DOG, look.famous?.hat)],
  [null, (pet, look) => plainCreatureOf(partsOf(pet, look))]
])

const creatureOf = (look, pet) => HERO_CREATURES.get(look.species)?.(pet, look) ?? null

// A second brand colour on the plain pet's ears and marking: a ramp of its own, or cream.
const CREAM_EARS = { ear: FIXED.cream, earShade: FIXED.creamShade }

const earsOf = (ears, change) => {
  if (ears === 'cream') return CREAM_EARS

  const ramp = rampOf(ears, change)

  return { ear: ramp.body, earShade: ramp.shade }
}

const heroColoursFor = (pose, pet, look) => {
  const change = {
    sick: sicknessOf(pose),
    pale: pose.has('thin') ? 1 : 0,
    grey: greyOf(pose, look)
  }

  const colours = heroColoursOf({
    hex: heroColourOf(paletteFor(pet), look.base),
    ghost: pose.ghost,
    change
  })

  const ears = look.famous?.ears

  return ears && !pose.ghost
    ? { ...colours, ...earsOf(ears, change) }
    : colours
}

const classesFor = (pose, size, creature) => [
  creature && 'lt-hero',
  'lt-pet',
  `lt-${ pose.stage }`,
  `lt-mood-${ pose.mood }`,
  ...pose.conditions.map((condition) => `lt-is-${ condition }`),
  pose.sulking && 'lt-sulking',
  pose.reacting && 'lt-reacting',
  pose.appetite !== 'none' && `lt-appetite-${ pose.appetite }`,
  pose.eating && `lt-eating lt-meal-${ pose.eating.size }`,
  size < 100 && 'lt-small'
].filter(Boolean).join(' ')

const labelFor = (pet, pose) => {
  const name = pet.name || pet.symbol || 'This pet'

  if (pose.ghost) return `${ name } is a ghost`

  return `${ name } is ${ pose.mood }`
}

// One layer of grid cells: one path per colour.
const Layer = ({ layer, colourOf, opacity }) => {
  if (!layer) return null

  return (
    <g
      className={layer.className ?? undefined}
      opacity={layer.hidden ? 0 : opacity}
      style={layer.style}
    >
      {pathsOf(layer.cells, colourOf).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </g>
  )
}

const Layers = ({ layers, colourOf }) => layers.map((layer) => (
  <Layer key={layer.key} layer={layer} colourOf={colourOf} />
))

const EggView = ({ pose, look, colourOf }) => {
  const scene = eggSceneOf({ pose, look })

  return (
    <>
      <Layer layer={scene.shadow} colourOf={colourOf} opacity={SHADOW_OPACITY} />
      <g className='lt-jitter'>
        <g className='lt-wobble'>
          <Layers layers={scene.egg} colourOf={colourOf} />
        </g>
        <Layers layers={scene.front} colourOf={colourOf} />
      </g>
    </>
  )
}

// The 32-column hero face must fit the front 25 columns in a turn. Sample gaps
// between features so the eyes, nose and mouth keep their original pixel widths.
const CHEEK_GAPS = new Set([3, 7, 12, 19, 23, 26, 28])
const HERO_COLUMNS = Array.from({ length: 32 }, (_, x) => x).filter((x) => !CHEEK_GAPS.has(x))

const turnHeroPixel = ([x, y, tone]) => {
  const column = HERO_COLUMNS.indexOf(x)

  return column < 0 ? [] : [[column + 7, y, tone]]
}

const roundChin = (cells, body, chin) => {
  const inside = ([x, y]) => {
    const row = chin - y
    if (row > 2) return true

    const inset = [4, 2, 1][row] ?? body.width

    return Math.abs(x - body.middle) <= Math.floor(body.width / 2) - inset
  }

  const cheeks = cells.filter(inside)
  const skin = cheeks.filter(([, , tone]) => tone !== 'line')
  const cap = outlined(skin).filter(([, y]) => y >= chin - 2)

  return [...cheeks.filter(([, y]) => y < chin - 2), ...cap]
}

const turnedCells = ({ key, cells }, body) => {
  if (!body) return cells.flatMap(turnHeroPixel)

  const chin = body.bottom - 3
  const pixels = key === 'upper' ? roundChin(cells, body, chin) : cells

  return pixels.map(([x, y, tone]) => [x + 20 - body.middle, y + 18 - chin, tone])
}

const TurnedHead = ({ scene, colourOf }) => {
  const head = scene.body ? scene.upper : headLayersOf(scene)

  return head.map((layer) => {
    if (layer.key.startsWith('paw') || layer.hidden) return null

    const className = layer.key === 'ears' ? 'lt-flap' : undefined
    const view = { className, cells: turnedCells(layer, scene.body) }

    return <Layer key={layer.key} layer={view} colourOf={colourOf} />
  })
}

const PetView = ({ pose, look, colourOf, reactionKey, travel }) => {
  const scene = sceneOf({ pose, look, reactionKey })

  return (
    <>
      <Layer layer={scene.shadow} colourOf={colourOf} opacity={SHADOW_OPACITY} />
      <Layers layers={scene.back} colourOf={colourOf} />
      <g className='lt-jitter'>
        <g
          key={pose.eating?.key ?? (pose.reacting ? reactionKey : 'still')}
          className='lt-root'
          opacity={pose.ghost ? GHOST_OPACITY : undefined}
        >
          <Layers layers={scene.tail} colourOf={colourOf} />
          <Layer layer={scene.lower} colourOf={colourOf} />
          <g className='lt-upper'>
            <Layers layers={scene.upper} colourOf={colourOf} />
          </g>
          <Layers layers={scene.eating} colourOf={colourOf} />
        </g>
        {travel && (
          <Stride
            pose={pose}
            look={look}
            body={scene.body}
            colourOf={colourOf}
            head={<TurnedHead scene={scene} colourOf={colourOf} />}
          />
        )}
        <Layers layers={scene.front} colourOf={colourOf} />
      </g>
      <g className='lt-floor'>
        <Layers layers={scene.floor} colourOf={colourOf} />
      </g>
      <Layers layers={scene.hearts} colourOf={colourOf} />
    </>
  )
}

const isPicture = (url) => typeof url === 'string' && /^(https:|data:image\/)/.test(url)

// Whatever shows on the coin is trimmed to the coin's pixel shape. The id comes from the pet
// and the shape, so the same pet drawn twice on a page shares one working clip.
const CoinWindow = ({ coin, pet, children, side }) => {
  const [{ d }] = pathsOf(coin.cells, () => 'coin')
  const face = side ? 'profile' : 'coin'
  const id = `lt-${ face }-${ hashString(`${ pet.address }:${ pet.seed }:${ d }`) }`

  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <g clipPath={`url(#${ id })`}>{children}</g>
    </>
  )
}

const sameColour = (hex) => hex

// The token's logo in pixels smaller than the pet's own: the pet's pixels are too few to show a
// logo, and these still read as pixel art.
const CoinLogo = ({ coin }) => {
  const { step, cells } = coin.logo

  return (
    <g transform={`translate(${ coin.x } ${ coin.y }) scale(${ step })`}>
      {pathsOf(cells, sameColour).map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </g>
  )
}

// The real picture, smooth. Only for a token whose logo has not been turned into pixels.
const CoinPicture = ({ coin, picture, ghost }) => (
  <image
    href={picture}
    x={coin.x}
    y={coin.y}
    width={coin.size}
    height={coin.size}
    preserveAspectRatio='xMidYMid slice'
    style={ghost ? { filter: 'grayscale(1)' } : undefined}
  />
)

const CoinFace = ({ coin, picture, pet, ghost, side }) => {
  const hasCoin = Boolean(coin) && coin.cells.length > 0
  if (!hasCoin) return null
  if (!coin.logo && !picture) return null

  return (
    <CoinWindow coin={coin} pet={pet} side={side}>
      {coin.logo
        ? <CoinLogo coin={coin} />
        : <CoinPicture coin={coin} picture={picture} ghost={ghost} />}
    </CoinWindow>
  )
}

// Keep the still drawing intact. Only the six outer columns are clear of the face.
const headLayersOf = ({ form, upper }) => {
  if (form !== 'sitting' && form !== 'kid') return upper

  const [head, ...rest] = upper
  const side = ([x]) => x < 6 || x > 25
  const ears = head.cells.filter(side)

  return [
    { ...head, cells: head.cells.filter((cell) => !side(cell)) },
    { key: 'ears', className: 'lt-ears', cells: ears },
    ...rest
  ]
}

const Highlights = ({ pose, scene, drop }) => {
  if (['egg', 'ghost', 'back'].includes(scene.form)) return null

  const pleased = scene.face === 'ecstatic' && !pose.asleep
  if (pose.eating || pleased) {
    return (
      <g className={pose.eating ? 'lt-yum' : 'lt-twinkle'}>
        <path fill='#995128' d='M3 16h1v2h2v1H4v2H3v-2H1v-1h2zM26 3h1v1h1v1h-1v1h-1V5h-1V4h1z' />
        <path fill='#ffe46b' d='M3 15h1v2h2v1H4v2H3v-2H1v-1h2zM26 2h1v1h1v1h-1v1h-1V4h-1V3h1z' />
      </g>
    )
  }
  if (scene.face !== 'sad' || pose.asleep || pose.stage === 'baby') return null

  return (
    <path
      className='lt-tear'
      fill='#49bff9'
      d={scene.form === 'kid' && drop ? 'M10 19h1v2H9v-1h1z' : 'M10 16h1v2H9v-1h1z'}
    />
  )
}

const Badge = ({ coin, pet, picture, logo }) => {
  if (!coin?.cells.length) return null

  const cells = coin.cells.map(([x, y]) => {
    const digit = logo?.size === coin.size ? logo.rows[y - coin.y]?.[x - coin.x] : null

    return [x, y, logo?.colours[digit] ?? SHARED.cream]
  })

  return (
    <g className='lt-badge'>
      <path fill={SHARED.ink} d='M9 12h6v2h2v7h-2v2H8v-2H6v-7h3z' />
      <g transform={`translate(${ 7 - coin.x } ${ 13 - coin.y })`}>
        <Layer layer={{ cells }} colourOf={sameColour} />
        <CoinFace coin={coin} picture={picture} pet={pet} side />
      </g>
    </g>
  )
}

const HeroView = ({ creature, pose, pet, look, colourOf, reactionKey, travel }) => {
  const picture = !look.logo && isPicture(pet.imageUrl) ? pet.imageUrl : null

  const scene = heroSceneOf({
    pose,
    items: look.items,
    reactionKey,
    creature,
    logo: look.logo,
    wear: look.wear,
    neck: look.neck
  })

  const body = (
    <>
      <Layer layer={scene.lower} colourOf={colourOf} />
      <CoinFace coin={scene.coin} picture={picture} pet={pet} ghost={pose.ghost} />
      <g className={scene.tail.length === 1 ? 'lt-rest-tail' : undefined}>
        <Layers layers={scene.tail} colourOf={colourOf} />
      </g>
      <g className='lt-upper'>
        <Layers layers={headLayersOf(scene)} colourOf={colourOf} />
      </g>
      <Layers layers={scene.eating} colourOf={colourOf} />
      <Highlights pose={pose} scene={scene} drop={creature.kidDrop} />
    </>
  )

  const moving = scene.form === 'egg'
    ? <g className='lt-wobble'>{body}</g>
    : (
      <g
        key={pose.eating?.key ?? (pose.reacting ? reactionKey : 'still')}
        className='lt-root'
        opacity={pose.ghost ? GHOST_OPACITY : undefined}
      >
        {body}
      </g>
    )

  return (
    <>
      <Layer layer={scene.shadow} colourOf={colourOf} opacity={SHADOW_OPACITY} />
      <g className='lt-jitter'>
        {moving}
        {travel && (
          <Stride
            pose={pose}
            look={look}
            colourOf={colourOf}
            head={<TurnedHead scene={scene} colourOf={colourOf} />}
            parts={look.species ? null : partsOf(pet, look)}
          >
            <Badge coin={scene.coin} picture={picture} pet={pet} logo={look.logo} />
          </Stride>
        )}
      </g>
      <g className='lt-floor'>
        <Layers layers={scene.floor} colourOf={colourOf} />
      </g>
      <Layers layers={scene.hearts} colourOf={colourOf} />
    </>
  )
}

const ViewOf = ({ creature, pose, ...props }) => {
  if (creature) return <HeroView creature={creature} pose={pose} {...props} />
  if (pose.stage === 'egg') return <EggView pose={pose} {...props} />

  return <PetView pose={pose} {...props} />
}

/**
 * The pet as a plain SVG. A pure function of its props: no state, no effects, no randomness
 * beyond the seed, so it can be rendered on the server or to a still image.
 * @param {Object} props
 * @param {import('@/app/lib/pet/contract').PetState} props.state
 * @param {number} [props.size] Pixels, 56 to 320
 * @param {boolean} [props.sulking]
 * @param {boolean} [props.reacting] Showing the happy reaction to being petted
 * @param {number} [props.reactionKey] Changes on every pat, to restart the hearts
 * @param {{ size: 'crumb'|'snack'|'meal', key: number|string }|null} [props.meal] Plays the
 *   eating animation once, bigger for a bigger meal (crumb $1, snack $5, meal $20). A new key
 *   plays it again. While set, the pet keeps the "just ate" face, which is also what a still
 *   image or reduced motion shows. Ghosts and eggs ignore it
 * @param {boolean} [props.gift] A wrapped present on the floor next to it (time to take some
 *   profit). Ghosts never have one
 * @param {string|string[]|null} [props.wear] A look it wears (WEARS in pet/wear.js) in place
 *   of its kind's hat, crown or glasses; 'none' for bare; null or left out for what its kind
 *   wears. The scarf goes on the neck and keeps them, and a list wears a hat and a scarf at
 *   once, like ['beanie', 'scarf']. Ghosts and eggs wear nothing
 * @param {boolean} [props.travel] Include the side view for walking and running
 * @param {boolean} [props.withStyles] Leave the style block out when the page adds PET_CSS once
 */
export const PetArt = ({
  state,
  size = 160,
  sulking = false,
  reacting = false,
  reactionKey = 0,
  meal = null,
  gift = false,
  wear = null,
  travel = false,
  withStyles = true
}) => {
  const pet = state || {}
  const pose = poseOf({ state: pet, sulking, reacting, meal, gift })
  const look = wornLook(pixelLookOf(pet), wear)
  const creature = creatureOf(look, pet)

  const colours = creature
    ? heroColoursFor(pose, pet, look)
    : coloursFor(pose, look)

  const colourOf = (tone) => colours[tone] ?? (tone?.startsWith('#') ? tone : null)
  const { tempo } = tempoOf(pet.energy)

  const style = {
    '--lt-tempo': `${ tempo }s`,
    '--lt-delay': `-${ look.delay }s`
  }

  return (
    <svg
      viewBox={creature ? frameOf(size) : classicFrameOf(size)}
      width={size}
      height={size}
      className={classesFor(pose, size, creature)}
      style={style}
      shapeRendering='crispEdges'
      role='img'
      aria-label={labelFor(pet, pose)}
    >
      {withStyles && <style>{PET_CSS}</style>}
      <ViewOf
        travel={travel}
        pet={pet}
        creature={creature}
        pose={pose}
        look={look}
        colourOf={colourOf}
        reactionKey={reactionKey}
      />
    </svg>
  )
}
