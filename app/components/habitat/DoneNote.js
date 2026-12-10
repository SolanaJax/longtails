'use client'

import { solscanTx } from '@/app/components/flows/post'

// Shown on the habitat after a sale or a burn, so the result stays on screen even when the
// sheet was closed while the network was still confirming it. Words match the flows' own.
const NOTES = {
  sold: {
    words: 'Your sale went through. Fresh numbers for the pets are on the way.',
    tone: 'good'
  },
  rested: {
    words: 'Burned and closed. The small SOL deposits came back to the wallet.',
    tone: 'good'
  },
  restedSome: {
    words: 'Some ghosts were burned and closed, and their SOL deposits came back. Not all of ' +
      'them, so check the graveyard before you try again.',
    tone: 'watch'
  },
  waiting: {
    words: 'Still waiting to hear back from the network, so we cannot say yet if it went ' +
      'through. Check before you try again.',
    tone: 'watch'
  },
  soldFailed: {
    words: 'The network turned this sale down, so nothing was sold. Only the small network ' +
      'fee was paid. You can try again.',
    tone: 'bad'
  },
  restedFailed: {
    words: 'The network turned the burn down, so nothing was burned. Only the small network ' +
      'fee was paid. You can try again.',
    tone: 'bad'
  },
  expired: {
    words: 'It most likely did not go through. Check Solscan before you try again.',
    tone: 'watch'
  }
}

export const DoneNote = ({ note, onClose }) => {
  if (!note) return null

  const { words, tone } = NOTES[note.kind]

  return (
    <div
      role='status'
      className='flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3'
      style={{ borderColor: `var(--${ tone })`, background: `var(--${ tone }-soft)` }}
    >
      <p className='text-sm font-bold'>
        {words}
        {note.signature && (
          <>
            {' '}
            <a
              className='underline'
              href={solscanTx(note.signature)}
              target='_blank'
              rel='noreferrer'
            >
              See it on Solscan
            </a>
          </>
        )}
      </p>
      <button type='button' className='toy-button shrink-0 !min-h-9' onClick={onClose}>
        OK
      </button>
    </div>
  )
}
