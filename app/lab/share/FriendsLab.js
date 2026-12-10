'use client'

import { useState, useSyncExternalStore } from 'react'
import { ShareSheet } from '@/app/components/share/ShareSheet'
import {
  VISIT_KEY,
  keptPlayerIdOf,
  pendingPostcardsOf,
  pendingVisitOf,
  playerIdOf,
  thanksCardOf,
  visitCardOf
} from '@/app/lib/share/friends'
import { SAMPLE_CARDS } from '@/app/lib/share/samples'

// The friend flows from both sides, with this browser's own storage, before the habitat has
// them: send a pet to visit, send one back from a visit let in, see the postcards collected,
// and challenge a friend to a month. Open the links in a second browser profile to be the
// friend.

const OAK = SAMPLE_CARDS[0].card.pet

const DUEL = SAMPLE_CARDS.find(({ card }) => card.kind === 'duel').card

const DAILY = SAMPLE_CARDS.find(({ card }) => card.kind === 'daily').card

const noChange = () => () => {}

const storageNow = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const noStorage = () => null

const Block = ({ title, line, children }) => (
  <section className='toy-card flex flex-col gap-3 p-4'>
    <h2 className='font-display text-xl font-bold'>{title}</h2>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{line}</p>
    {children}
  </section>
)

const Opener = ({ label, children }) => {
  const [open, setOpen] = useState(false)

  if (open) return children

  return (
    <button type='button' className='toy-button toy-button-primary' onClick={() => setOpen(true)}>
      {label}
    </button>
  )
}

const SendVisit = ({ storage }) => {
  const [card, setCard] = useState(null)

  if (card) return <ShareSheet card={card} />

  return (
    <button
      type='button'
      className='toy-button toy-button-primary'
      onClick={() => setCard(visitCardOf(OAK, playerIdOf(storage)))}
    >
      Send OAK to visit
    </button>
  )
}

const WaitingVisit = ({ storage }) => {
  const [thanks, setThanks] = useState(null)
  const [, setTick] = useState(0)
  const visit = pendingVisitOf(storage)

  const sendBack = () => setThanks(thanksCardOf(visit, playerIdOf(storage)))

  const done = () => {
    storage.removeItem(VISIT_KEY)
    setTick((tick) => tick + 1)
  }

  if (!visit) return <p className='text-sm font-bold'>No visit waiting.</p>
  if (thanks) return <ShareSheet card={thanks} />

  return (
    <div className='flex flex-col gap-2'>
      <p className='font-bold'>{visit.name ?? 'A pet'} is visiting, with {visit.treats} treats.</p>
      <button type='button' className='toy-button toy-button-primary' onClick={sendBack}>
        Send one back
      </button>
      <button type='button' className='toy-button' onClick={done}>End the visit</button>
    </div>
  )
}

const Postcards = ({ storage }) => {
  const postcards = pendingPostcardsOf(storage, keptPlayerIdOf(storage))

  if (postcards.length === 0) return <p className='text-sm font-bold'>No postcards waiting.</p>

  return (
    <ul className='flex flex-col gap-1 text-sm font-bold'>
      {postcards.map((postcard) => <li key={postcard.friend}>From friend {postcard.friend}</li>)}
    </ul>
  )
}

export const FriendsLab = () => {
  const storage = useSyncExternalStore(noChange, storageNow, noStorage)
  if (!storage) return null

  return (
    <div className='flex flex-col gap-6'>
      <p className='text-sm font-bold'>
        This browser&apos;s player id: {keptPlayerIdOf(storage) ?? 'none yet'}
      </p>
      <Block title='Send your pet to visit' line='As the sender: make a visit link for OAK.'>
        <SendVisit storage={storage} />
      </Block>
      <Block title='A visit let in here' line='As the friend: after "Let it in" on a visit link.'>
        <WaitingVisit storage={storage} />
      </Block>
      <Block
        title='Postcards collected here'
        line='As the sender: after "Collect the postcard" on a thanks link.'
      >
        <Postcards storage={storage} />
      </Block>
      <Block title='Challenge a friend' line='As the sender, after a ladder month: the duel link.'>
        <Opener label='Challenge a friend'>
          <ShareSheet card={DUEL} />
        </Opener>
      </Block>
      <Block title='Share a daily month' line='As the sender, after a daily month: its link.'>
        <Opener label='Share the daily month'>
          <ShareSheet card={DAILY} />
        </Opener>
      </Block>
    </div>
  )
}
