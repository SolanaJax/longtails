'use client'

import { useState } from 'react'
import { StampIcon } from '@/app/components/pet/Icons'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { HeadToHead, NotCounted, isCounted } from '@/app/components/share/HeadToHead'
import { ShareSheet } from '@/app/components/share/ShareSheet'
import { LOGO_STATE } from '@/app/components/shell/LogoPet'
import { buysOf } from '@/app/lib/share/buys'
import { drawnStateOf, drawnWearOf } from '@/app/lib/share/draw'
import {
  answerCardOf,
  answerResultOf,
  duelDaysOf,
  duelReadyLineOf,
  duelResultOf,
  rivalOf
} from '@/app/lib/share/duel'
import { petNameOf } from '@/app/lib/share/pet'

// A friend's challenge on its share page: play the same made-up month right here, no wallet,
// against the friend's own buys. Then see who paid less, both rounds on one chart, and send it
// back: the answer link shows the sender both rounds without playing. Nothing is stored: a
// round played here pays nothing and counts nowhere.

const FRIEND = 'Your friend'

// The sender's pet plays the month, as the month started at its price. A code from before pets
// were in it has the game's own pet.
const playerOf = (card) => {
  const look = card.pet ? drawnStateOf(card.pet) : LOGO_STATE
  const name = (card.pet && petNameOf(card.pet)) ?? 'their pet'

  return { ...look, name, symbol: 'Same month' }
}

const fedWords = (fed) => `${ fed } of 10 fed by hand`

const Stamp = ({ card, title }) => (
  <div className='flex items-center gap-3'>
    <StampIcon month={card.month} size={40} title={null} />
    <p className='font-display text-lg font-bold leading-tight'>{title}</p>
  </div>
)

// Both rounds, "You" first. `mine` and `theirs` are duelResultOf's sides with their buys.
const Result = ({ card, result, mine, theirs }) => (
  <HeadToHead
    days={duelDaysOf(card)}
    top={<Stamp card={card} title={result.month} />}
    headline={`${ result.between.line }.`}
    mine={{ ...mine, price: result.you.price, note: fedWords(result.you.fed) }}
    theirs={{
      ...theirs,
      label: FRIEND,
      price: result.friend.price,
      note: fedWords(result.friend.fed)
    }}
    plan={result.plan}
    lines={[result.lesson, result.luck]}
  />
)

const SendBack = ({ card, mine }) => {
  const [open, setOpen] = useState(false)
  const back = answerCardOf(card, mine)

  if (!back) {
    return (
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
        Feed at least once by hand to send it back.
      </p>
    )
  }

  if (!open) {
    return (
      <button
        type='button'
        className='toy-button toy-button-primary w-full flex-col !items-center !gap-0 !py-2'
        onClick={() => setOpen(true)}
      >
        Send it back
        <span className='text-xs font-bold opacity-75'>Your friend sees both rounds</span>
      </button>
    )
  }

  return (
    <section className='toy-card flex flex-col gap-3 p-4'>
      <h2 className='font-display text-xl font-bold'>Send it back</h2>
      <ShareSheet card={back} />
    </section>
  )
}

const Stage = ({ card, onDone, onClose }) => (
  <div className='fixed inset-0 z-50 flex flex-col' style={{ background: 'var(--bg)' }}>
    <div className='relative mx-auto h-full w-full max-w-5xl min-h-0'>
      <PlanRun
        state={playerOf(card)}
        wear={card.pet ? drawnWearOf(card.pet) : null}
        points={duelDaysOf(card)}
        month={card.month}
        readyLine={duelReadyLineOf(card)}
        madeUp
        record={null}
        first
        rival={rivalOf(card, FRIEND)}
        onDone={onDone}
        onClose={onClose}
      />
    </div>
  </div>
)

/**
 * The play button for a duel card, its round, who paid less and the way to send it back.
 * @param {{ card: Object }} props A sound duel card
 */
export const DuelPlay = ({ card }) => {
  const [playing, setPlaying] = useState(false)
  const [mine, setMine] = useState(null)

  const done = ({ paid, fed, spend, counts }) => setMine({ paid, fed, spend, counts })

  if (playing) {
    return <Stage card={card} onDone={done} onClose={() => setPlaying(false)} />
  }

  if (mine && !isCounted(mine)) return <NotCounted onAgain={() => setPlaying(true)} />

  if (mine) {
    const result = duelResultOf(card, mine)

    return (
      <div className='flex flex-col gap-3'>
        <Result
          card={card}
          result={result}
          mine={{ paid: mine.paid, buys: buysOf(mine.spend) }}
          theirs={{ paid: card.paid, buys: card.buys ?? null }}
        />
        <SendBack card={card} mine={mine} />
        <button type='button' className='toy-button w-full' onClick={() => setPlaying(true)}>
          Play it again
        </button>
      </div>
    )
  }

  return (
    <button
      type='button'
      className='toy-button toy-button-primary w-full flex-col !items-center !gap-0 !py-3 text-xl'
      onClick={() => setPlaying(true)}
    >
      Play this month
      <span className='text-sm font-bold opacity-80'>About 35 seconds, no wallet</span>
    </button>
  )
}

/**
 * The answer to a challenge, for the sender: both rounds, who paid less and the luck line. No
 * round to play: the next one is in the game.
 * @param {{ card: Object }} props A sound answer card
 */
export const AnswerView = ({ card }) => {
  const result = answerResultOf(card)

  return (
    <Result
      card={card}
      result={result}
      mine={{ paid: card.paid, buys: card.buys ?? null }}
      theirs={{ paid: card.backPaid, buys: card.backBuys }}
    />
  )
}
