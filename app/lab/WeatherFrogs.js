import { FrogBadge, WeatherFrog, moodOf } from '@/app/components/mood/WeatherFrog'
import { Cell } from '@/app/lab/parts'

// The weather frog for every mood and a few values inside each, at 160 and 40 px, in the light
// and at night. Null is "not known yet".
const VALUES = [null, 0, 14, 28, 31, 38, 45, 46, 50, 55, 56, 63, 70, 71, 85, 100]

const captionOf = (value) => (value === null ? 'not known' : `${ value }, ${ moodOf(value) }`)

const Frogs = ({ night }) => (
  <div className='flex flex-wrap items-end gap-4'>
    {VALUES.map((value) => (
      <Cell key={String(value)} caption={captionOf(value)} night={night}>
        <div className='flex items-end gap-2'>
          <WeatherFrog value={value} />
          <FrogBadge value={value} />
        </div>
      </Cell>
    ))}
  </div>
)

export const WeatherFrogSheet = () => (
  <>
    <section
      data-shot='weather-frog'
      className='flex flex-col gap-3 rounded-3xl p-6'
      style={{ background: 'var(--lab-card)', border: '1px solid var(--lab-line)' }}
    >
      <h2 className='text-lg font-bold'>Weather frog: Fear and Greed, 160 and 40 px</h2>
      <Frogs night={false} />
    </section>
    <section
      data-shot='weather-frog-night'
      className='flex flex-col gap-3 rounded-3xl p-6'
      style={{ background: 'var(--lab-night)', color: 'var(--lab-night-ink)' }}
    >
      <h2 className='text-lg font-bold'>Weather frog at night</h2>
      <Frogs night />
    </section>
  </>
)
