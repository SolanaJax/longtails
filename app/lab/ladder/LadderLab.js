'use client'

import { LadderBlock } from '@/app/components/school/Ladder'
import { ladderRowsOf } from '@/app/lib/plan/ladder'

// The month ladder block in three made-up books: before it starts, on its third day with one
// month cleared and one played, and with all six cleared.

const DAY = 20800

const BEST = { edge: 0.021, paid: 1, planPaid: 1.021 }

const CLEARED = { plays: 1, cleared: true, best: BEST }

const BOOKS = [
  { name: 'Not started', ladder: null },
  {
    name: 'Day 3',
    ladder: {
      from: DAY - 2,
      months: { climb: CLEARED, crash: { plays: 1, cleared: false, best: null } }
    }
  },
  {
    name: 'All cleared',
    ladder: {
      from: DAY - 9,
      months: {
        climb: CLEARED,
        crash: CLEARED,
        roundTrip: CLEARED,
        spike: CLEARED,
        flat: CLEARED,
        nearZero: CLEARED
      }
    }
  }
]

export const LadderLab = () => (
  <div className='flex w-full max-w-xl flex-col gap-8'>
    {BOOKS.map((book) => (
      <section key={book.name} className='flex flex-col gap-1'>
        <h2 className='text-xs font-black uppercase' style={{ color: 'var(--ink-soft)' }}>
          {book.name}
        </h2>
        <LadderBlock
          ladder={{ rows: ladderRowsOf(book.ladder, DAY), started: book.ladder !== null }}
          onMonth={() => {}}
        />
      </section>
    ))}
  </div>
)
