import {
  BookIcon,
  FlameIcon,
  GiftIcon,
  JarIcon,
  LESSON_ICON_KEYS,
  LessonIcon,
  PlanIcon,
  ShopIcon,
  STAMP_KEYS,
  StampIcon,
  TreatIcon
} from '@/app/components/pet/Icons'
import { HabitatThing } from '@/app/components/pet/HabitatThing'
import { HABITAT_THING_KEYS, HABITAT_THINGS } from '@/app/components/pet/habitatThings'
import { PetArt } from '@/app/components/pet/PetArt'
import { PIXEL_SPECIES } from '@/app/components/pet/pixel/species'
import { CRUMB, pixelsOf, THORN } from '@/app/components/pet/sprites'
import { PLAN_WEARS, SCHOOL_WEARS, SHARE_WEARS, WEARS } from '@/app/components/pet/wear'
import { LOGO_PIXELS } from '@/app/lab/pixel/logos'
import { dog } from '@/app/lab/hero/states'
import { samplePet } from '@/app/lab/samples'

// Every look on every body we draw: the hand-drawn dog, four plain pets with the ears a look is
// most likely to bump into, and every classic animal. Then the poses where a look has to move
// or hide, a treat being eaten, and the small icons.

// The bond looks in unlock order, then the school looks, the plan look and the scarf, then the
// scarf worn with a hat.
const LOOKS = [
  'none',
  ...WEARS,
  ...SCHOOL_WEARS,
  ...PLAN_WEARS,
  ...SHARE_WEARS,
  ['beanie', 'scarf'],
  ['wizardHat', 'scarf']
]

const lookKeyOf = (wear) => [wear].flat().join(' + ')

const SIZE = 128

const GREEN = { background: 'var(--grass)', color: '#1f2a14' }

// Seeds that give the plain pet long ears, antennae, pointed ears and floppy ears.
const PLAINS = [
  { name: 'plain, long ears', seed: 's2', palette: ['#2775ca', '#ffffff'], logo: 'usdc' },
  { name: 'plain, antennae', seed: 's0', palette: ['#7142cf', '#e6dafe'], logo: 'pyth' },
  { name: 'plain, pointed ears', seed: 's3', palette: ['#14f195', '#101010'], logo: 'jup' },
  { name: 'plain, floppy ears', seed: 's6', palette: ['#f19002', '#fbe3b0'], logo: 'sol' }
]

const plainMaker = ({ seed, palette, logo }) => (options = {}) => ({
  ...samplePet({ seed: 5, palette: 'bonk', ...options }),
  seed,
  palette,
  logoPixels: LOGO_PIXELS[logo],
  imageUrl: null,
  kind: { species: null, items: [] }
})

const classicMaker = (species) => (options = {}) => ({
  ...samplePet({ seed: 11, palette: 'violet', ...options }),
  kind: { species, items: [] }
})

const CLASSICS = Object.keys(PIXEL_SPECIES).filter((species) => {
  return !['dog', 'plain'].includes(species)
})

const BODIES = [
  { name: 'dog', make: dog },
  ...PLAINS.map((plain) => ({ name: plain.name, make: plainMaker(plain) })),
  ...CLASSICS.map((species) => ({ name: species, make: classicMaker(species) }))
]

const appetite = (level) => ({ level, reason: '' })

const POSES = [
  { name: 'asleep', options: { conditions: ['asleep'] } },
  { name: 'eating', options: { appetite: appetite('peckish') }, props: { meal: 'snack' } },
  { name: 'petted', options: { mood: 'happy' }, props: { reacting: true } },
  { name: 'sulking', options: { mood: 'sad' }, props: { sulking: true } },
  { name: 'sick', options: { mood: 'sad', appetite: appetite('sick') } },
  { name: 'kid', options: { stage: 'kid', mood: 'happy' } },
  { name: 'baby', options: { stage: 'baby', mood: 'happy' } },
  { name: 'baby asleep', options: { stage: 'baby', conditions: ['asleep'] } }
]

const POSED_BODIES = BODIES.filter(({ name }) => {
  return ['dog', 'plain, antennae', 'cat', 'frog'].includes(name)
})

const Worn = ({ pet, props = {}, wear }) => {
  const { meal, ...rest } = props

  return (
    <PetArt
      state={pet}
      size={SIZE}
      wear={wear}
      meal={meal ? { size: meal, key: 1 } : null}
      withStyles={false}
      {...rest}
    />
  )
}

const HeadRow = () => (
  <tr>
    <th />
    {LOOKS.map((wear) => (
      <th key={lookKeyOf(wear)} className='px-1 text-left text-xs font-semibold'>
        {lookKeyOf(wear)}
      </th>
    ))}
  </tr>
)

const Row = ({ name, pet, props }) => (
  <tr>
    <th className='pr-2 text-left text-xs font-semibold'>{name}</th>
    {LOOKS.map((wear) => (
      <td key={lookKeyOf(wear)} className='p-0.5'>
        <Worn pet={pet} props={props} wear={wear} />
      </td>
    ))}
  </tr>
)

const Table = ({ children }) => (
  <div className='overflow-x-auto'>
    <table className='border-separate border-spacing-0'>
      <thead>
        <HeadRow />
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
)

export const SittingSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={GREEN}>
    <h2 className='text-lg font-bold'>Every look, grown up and sitting ({SIZE} px)</h2>
    <Table>
      {BODIES.map(({ name, make }) => (
        <Row key={name} name={name} pet={make({ mood: 'happy' })} />
      ))}
    </Table>
  </section>
)

export const PoseSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={GREEN}>
    <h2 className='text-lg font-bold'>The awkward poses</h2>
    <p className='text-sm'>
      Shades hide on the back view (sulking) and headphones on a baby, for the dog and the plain
      pet. Every look but the shades takes the ice pack&apos;s place. Ghosts and eggs wear
      nothing.
    </p>
    {POSED_BODIES.map(({ name, make }) => (
      <Table key={name}>
        {POSES.map((pose) => (
          <Row
            key={pose.name}
            name={`${ name }, ${ pose.name }`}
            pet={make(pose.options)}
            props={pose.props}
          />
        ))}
      </Table>
    ))}
  </section>
)

const TREAT_BODIES = BODIES.filter(({ name }) => {
  return ['dog', 'plain, antennae', 'cat', 'frog', 'panda'].includes(name)
})

const FEEDS = ['treat', 'snack']

export const TreatSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={GREEN}>
    <h2 className='text-lg font-bold'>A treat next to a paid snack</h2>
    <p className='text-sm'>
      The treat is the same star biscuit on every body. It plays once: reload to see it
      again.
    </p>
    <div className='flex flex-wrap gap-4'>
      {TREAT_BODIES.flatMap(({ name, make }) => FEEDS.map((size) => (
        <figure key={`${ name }-${ size }`} className='flex flex-col items-center gap-1'>
          <PetArt
            state={make({ appetite: appetite('peckish') })}
            size={SIZE}
            meal={{ size, key: 1 }}
            withStyles={false}
          />
          <figcaption className='text-xs'>{name}, {size}</figcaption>
        </figure>
      )))}
    </div>
  </section>
)

// The walk's sprites, drawn the way the walk can: one square per pixel from pixelsOf.
const Sprite = ({ rows, size }) => (
  <svg
    width={(size * rows[0].length) / rows.length}
    height={size}
    viewBox={`0 0 ${ rows[0].length } ${ rows.length }`}
    shapeRendering='crispEdges'
    aria-hidden
  >
    {pixelsOf(rows).map(([x, y, fill]) => (
      <rect key={`${ x },${ y }`} x={x} y={y} width={1} height={1} fill={fill} />
    ))}
  </svg>
)

const ICONS = [
  { name: 'treat', sizes: [18, 27, 36], draw: (size) => <TreatIcon size={size} /> },
  { name: 'gift', sizes: [18, 27, 36], draw: (size) => <GiftIcon size={size} /> },
  { name: 'book', sizes: [16, 24, 32], draw: (size) => <BookIcon size={size} /> },
  { name: 'flame lit', sizes: [16, 24, 32], draw: (size) => <FlameIcon size={size} /> },
  {
    name: 'flame resting',
    sizes: [16, 24, 32],
    draw: (size) => <FlameIcon state='resting' size={size} />
  },
  { name: 'plan', sizes: [24, 36], draw: (size) => <PlanIcon size={size} /> },
  { name: 'walk crumb', sizes: [10, 15, 20], draw: (size) => <Sprite rows={CRUMB} size={size} /> },
  { name: 'walk thorn', sizes: [12, 18, 24], draw: (size) => <Sprite rows={THORN} size={size} /> },
  ...['open', 'sealed', 'ready'].map((state) => ({
    name: `jar ${ state }`,
    sizes: [24, 36],
    draw: (size) => <JarIcon state={state} size={size} />
  }))
]

export const IconSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={{ background: '#ffffff' }}>
    <h2 className='text-lg font-bold'>Icons</h2>
    <div className='flex flex-wrap items-end gap-8'>
      {ICONS.map(({ name, sizes, draw }) => (
        <figure key={name} className='flex flex-col items-center gap-1'>
          <div className='flex items-end gap-3'>
            {sizes.map((size) => <span key={size}>{draw(size)}</span>)}
          </div>
          <figcaption className='text-xs'>{name}, {sizes.join(', ')} px</figcaption>
        </figure>
      ))}
    </div>
  </section>
)

// The lesson icons as the school path shows them: on light, on dark, and greyed out when locked.
const LESSON_BANDS = [
  { name: 'light', style: { background: '#fbf3e4', color: '#2b1a1f' } },
  { name: 'dark', style: { background: '#1f1a24', color: '#f4ecff' } },
  { name: 'locked', style: { background: '#fbf3e4', color: '#2b1a1f' }, opacity: 0.4 }
]

const LESSON_SIZES = [24, 36, 48]

export const LessonSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={{ background: '#ffffff' }}>
    <h2 className='text-lg font-bold'>Lesson icons</h2>
    <p className='text-sm'>
      One per school lesson, 12 pixels square, sharp at {LESSON_SIZES.join(', ')} px. Locked is
      the same icon at 40% opacity.
    </p>
    {LESSON_BANDS.map(({ name, style, opacity = 1 }) => (
      <div key={name} className='flex flex-wrap gap-5 rounded-xl p-3' style={style}>
        {LESSON_ICON_KEYS.map((lesson) => (
          <figure key={lesson} className='flex flex-col items-center gap-1'>
            <span style={{ opacity }}><LessonIcon lesson={lesson} size={36} /></span>
            <figcaption className='text-xs'>{lesson}</figcaption>
          </figure>
        ))}
      </div>
    ))}
    <div className='flex flex-wrap items-end gap-8'>
      {LESSON_ICON_KEYS.map((lesson) => (
        <div key={lesson} className='flex items-end gap-2'>
          {LESSON_SIZES.map((size) => <LessonIcon key={size} lesson={lesson} size={size} />)}
        </div>
      ))}
      <figure className='flex flex-col items-center gap-1'>
        <LessonIcon lesson='unknown' size={24} />
        <figcaption className='text-xs'>unknown key: the book</figcaption>
      </figure>
    </div>
  </section>
)

// The month ladder stamps, cleared and not yet, on light and dark, at the sizes the ladder uses.
const STAMP_BANDS = [
  { name: 'light', style: { background: '#fbf3e4', color: '#2b1a1f' } },
  { name: 'dark', style: { background: '#1f1a24', color: '#f4ecff' } }
]

const STAMP_SIZES = [24, 40]

const StampRow = ({ cleared }) => (
  <div className='flex flex-wrap gap-5'>
    {STAMP_KEYS.map((month) => (
      <figure key={month} className='flex flex-col items-center gap-1'>
        <span className='flex items-end gap-2'>
          {STAMP_SIZES.map((size) => (
            <StampIcon key={size} month={month} cleared={cleared} size={size} />
          ))}
        </span>
        <figcaption className='text-xs'>{month}</figcaption>
      </figure>
    ))}
  </div>
)

export const StampSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={{ background: '#ffffff' }}>
    <h2 className='text-lg font-bold'>Month ladder stamps</h2>
    <p className='text-sm'>
      One per ladder month, 12 pixels square, at {STAMP_SIZES.join(' and ')} px. Not cleared yet
      is the same stamp in greys.
    </p>
    {STAMP_BANDS.map(({ name, style }) => (
      <div key={name} className='flex flex-col gap-4 rounded-xl p-3' style={style}>
        <StampRow cleared />
        <StampRow cleared={false} />
      </div>
    ))}
  </section>
)

// The habitat things on the sky and grass of both themes (app/globals.css), a pet beside them
// for scale, at the pets' scale of 3 screen pixels a grid pixel.
const THING_SCALE = 3

const THING_BANDS = [
  { name: 'light', sky: '#a9dcff', grass: '#a9d774', ink: '#1f2a14' },
  { name: 'dark', sky: '#1f2d55', grass: '#3f6a3a', ink: '#eef6e4' }
]

const GROUND_THINGS = HABITAT_THING_KEYS.filter((key) => HABITAT_THINGS[key].place === 'ground')

const SKY_THINGS = HABITAT_THING_KEYS.filter((key) => HABITAT_THINGS[key].place === 'sky')

const Labelled = ({ name, children }) => (
  <figure className='flex flex-col items-center gap-1'>
    {children}
    <figcaption className='text-xs'>{name}</figcaption>
  </figure>
)

export const ThingSheet = () => (
  <section className='flex flex-col gap-3 rounded-2xl p-4' style={{ background: '#ffffff' }}>
    <h2 className='text-lg font-bold'>Habitat things</h2>
    <p className='text-sm'>
      Bought with treats and kept for good, in price order, then the sundial won on the second
      month ladder and the mailbox won with ten postcards, next to a pet for scale. The campfire
      and the fountain move unless reduced motion is on.
    </p>
    {THING_BANDS.map(({ name, sky, grass, ink }) => (
      <div key={name} className='flex flex-col overflow-hidden rounded-xl' style={{ color: ink }}>
        <div className='flex flex-wrap items-end gap-6 p-3' style={{ background: sky }}>
          {SKY_THINGS.map((thing) => (
            <Labelled key={thing} name={thing}>
              <HabitatThing thing={thing} scale={THING_SCALE} />
            </Labelled>
          ))}
        </div>
        <div className='flex flex-wrap items-end gap-6 p-3' style={{ background: grass }}>
          <Labelled name='a pet'>
            <PetArt state={dog({ mood: 'happy' })} size={32 * THING_SCALE} withStyles={false} />
          </Labelled>
          {GROUND_THINGS.map((thing) => (
            <Labelled key={thing} name={thing}>
              <HabitatThing thing={thing} scale={THING_SCALE} />
            </Labelled>
          ))}
        </div>
      </div>
    ))}
    <h3 className='text-sm font-bold'>In the shop list, fitted into 36 px, and the shop icon</h3>
    <div className='flex flex-wrap items-end gap-4'>
      {HABITAT_THING_KEYS.map((thing) => (
        <Labelled key={thing} name={thing}>
          <HabitatThing thing={thing} size={36} />
        </Labelled>
      ))}
      <Labelled name='shop, 24, 36, 48 px'>
        <span className='flex items-end gap-2'>
          {[24, 36, 48].map((size) => <ShopIcon key={size} size={size} />)}
        </span>
      </Labelled>
    </div>
  </section>
)
