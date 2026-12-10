import { Pet } from '@/app/components/pet/Pet'
import { DEMO_CARDS } from '@/app/lib/demo'

// "How it works", on the start page and under a friend's share card.

const sample = (key, changes = {}) => ({ ...DEMO_CARDS[key].state, ...changes })

const HUNGRY = { level: 'hungry', reason: '' }

// What the app is, in three: a title and one short line each. The pets show the rest. No
// advice: these say what you can do, not what to buy or sell.
const HOW_IT_WORKS = [
  {
    state: sample('moonToken'),
    title: 'Read your coins as pets',
    text: 'Its face is the price. A nap means no trading.'
  },
  {
    state: sample('newsToken', { conditions: [] }),
    title: 'Learn in a minute a day',
    text: 'Short lessons, with your own pets as the examples.'
  },
  {
    state: sample('nervousToken', { mood: 'happy', conditions: [], appetite: HUNGRY }),
    title: 'Feed on a plan',
    text: 'Small meals on a schedule. You sign each one.'
  }
]

// A row on a phone, a column on a wide screen.
const HOW_CLASS = [
  'toy-card flex items-center gap-3 p-3 text-left',
  'sm:flex-col sm:gap-1 sm:text-center'
].join(' ')

export const HowItWorks = () => (
  <section className='flex flex-col gap-4'>
    <h2 className='font-display text-2xl font-bold'>How it works</h2>
    <ul className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
      {HOW_IT_WORKS.map((item) => (
        <li key={item.title} className={HOW_CLASS}>
          <span className='shrink-0'>
            <Pet state={item.state} size={72} withStyles={false} />
          </span>
          <span className='flex flex-col gap-1'>
            <span className='font-display text-base font-bold leading-tight'>{item.title}</span>
            <span className='text-sm' style={{ color: 'var(--ink-soft)' }}>{item.text}</span>
          </span>
        </li>
      ))}
    </ul>
  </section>
)
