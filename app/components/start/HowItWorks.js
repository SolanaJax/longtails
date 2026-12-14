import { Pet } from '@/app/components/pet/Pet'
import { DEMO_CARDS } from '@/app/lib/demo'

// "How it works", on the start page and under a friend's share card.

const sample = (key, changes = {}) => ({ ...DEMO_CARDS[key].state, ...changes })

// What the app is, in three: a title and one short line each. The pets show the rest. No
// advice: these say what you can do, not what to buy or sell.
const HOW_IT_WORKS = [
  {
    state: sample('moonToken'),
    title: 'Read their faces',
    text: 'A face shows the day’s move. A nap means little or no trading.'
  },
  {
    state: sample('newsToken', { conditions: [] }),
    title: 'Learn with your pets',
    text: 'Answer a question about your coins to earn treats.'
  },
  {
    state: sample('nervousToken', { mood: 'happy', conditions: [] }),
    title: 'Play a past month',
    text: 'Pick days to spend ten pretend dollars. See what happened.'
  }
]

// A row on a phone, a column on a wide screen.
const HOW_CLASS = [
  'guide-card flex items-center gap-3 p-3 text-left',
  'sm:flex-col sm:text-center lg:flex-row lg:text-left'
].join(' ')

export const HowItWorks = () => (
  <section className='flex flex-col gap-4'>
    <h2 className='chapter font-display text-2xl font-bold'>How it works</h2>
    <ul className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
      {HOW_IT_WORKS.map((item) => (
        <li key={item.title} className={HOW_CLASS}>
          <span className='guide-portrait shrink-0'>
            <Pet state={item.state} size={72} />
          </span>
          <span className='flex flex-col gap-1'>
            <span className='font-display text-lg font-bold leading-tight'>{item.title}</span>
            <span className='text-sm' style={{ color: 'var(--ink-soft)' }}>{item.text}</span>
          </span>
        </li>
      ))}
    </ul>
  </section>
)
