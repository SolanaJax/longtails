import { GroundScenery } from '@/app/components/habitat/FieldScenery'
import { BackScenery, PondCell } from '@/app/components/habitat/Scenery'
import { sceneOf } from '@/app/components/habitat/sceneryLayout'
import { Ground } from '@/app/components/habitat/Ground'
import { skyBackground } from '@/app/components/habitat/Sky'
import { Pet } from '@/app/components/pet/Pet'
import { PixelFrame } from '@/app/components/world/PixelFrame'
import { DEMO_CARDS } from '@/app/lib/demo'
import { Section } from '@/app/lab/parts'

// The habitat's scenery around a few pets: a phone with the barn and a desktop with both
// landmarks, each with the pond in the free cells. The theme follows the browser, so dark mode
// shows the night.
const PETS = ['happyToken', 'sleepyToken', 'newsToken', 'moonToken'].map((key) => {
  return DEMO_CARDS[key].state
})

const SAMPLES = [
  {
    caption: 'phone, barn',
    landmark: 'barn',
    px: 3,
    rows: 26,
    size: 100,
    wide: false,
    columns: 3,
    width: 'max-w-[366px]'
  },
  {
    caption: 'desktop, both landmarks',
    landmark: 'windmill',
    px: 4,
    rows: 24,
    size: 128,
    wide: true,
    columns: 5,
    width: 'w-full'
  }
]

const GRID = { 3: 'grid-cols-3', 5: 'grid-cols-5' }

const Sample = ({ landmark, px, rows, size, wide, columns }) => {
  const scene = { ...sceneOf(`lab-${ landmark }`), landmark }
  const free = (columns - (PETS.length % columns)) % columns

  return (
    <PixelFrame px={px} innerStyle={{ background: skyBackground('sunny') }}>
      <div className='relative' style={{ height: px * rows }}>
        <BackScenery scene={scene} kind='sunny' px={px} rows={rows} wide={wide} />
      </div>
      <Ground px={px} className='pb-6 pt-1'>
        <GroundScenery scene={scene} px={px} wide={wide} />
        <ul className={`grid gap-x-1 gap-y-2 px-1 ${ GRID[columns] }`}>
          {PETS.map((state) => (
            <li key={state.address} className='flex justify-center'>
              <span className='pet-spot flex flex-col items-center px-1 pb-2'>
                <span className='h-11' />
                <span className='pet-art block'>
                  <Pet state={state} size={size} withStyles={false} />
                </span>
                <span className='pet-tag pixel-box px-2 text-xs font-extrabold'>
                  {state.symbol}
                </span>
              </span>
            </li>
          ))}
          {free > 0 && <PondCell free={free} scene={scene} px={px} />}
        </ul>
      </Ground>
    </PixelFrame>
  )
}

export const ScenerySheet = () => (
  <Section id='scenery' title='Habitat scenery' note='A phone with the barn, a desktop with both.'>
    <div className='flex flex-col gap-4'>
      {SAMPLES.map((sample) => (
        <figure key={sample.caption} className={`flex flex-col gap-1 ${ sample.width }`}>
          <Sample {...sample} />
          <figcaption className='text-xs' style={{ color: 'var(--lab-muted)' }}>
            {sample.caption}
          </figcaption>
        </figure>
      ))}
    </div>
  </Section>
)
