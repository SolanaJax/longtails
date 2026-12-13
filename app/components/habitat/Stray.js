'use client'

import { sendTreats, TreatCounter } from '@/app/components/habitat/TreatCounter'
import { FarmBanner } from '@/app/components/world/FarmBanner'
import Link from 'next/link'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { GuestSpot } from '@/app/components/habitat/Visitor'
import { Pet } from '@/app/components/pet/Pet'
import { CheckupQuestion } from '@/app/components/sheet/CheckupQuestion'
import { Sheet } from '@/app/components/sheet/Sheet'
import { checkupQuizOf } from '@/app/lib/school/petQuiz'
import { STRAY_TAG, STRAY_WORDS, strayFactRowsOf } from '@/app/lib/stray/words'

// The day's stray (stray/pick.js): a small coin the player does not hold stands in the field
// with a "Stray" tag. A tap shows what it is and asks one question from its own check-up (the
// same questions the player's sick pets ask, school/petQuiz.js checkupQuizOf). A right answer
// pays a treat, once a day. The card has no way to buy it: the full check-up is one link away.

const SOFT = { color: 'var(--ink-soft)' }
const MUTED = { color: 'var(--muted)' }

const FACTS_CLASS = 'w-full rounded-2xl border-2 px-4 text-left'
const FACT_CLASS = 'flex items-baseline justify-between gap-3 border-b-2 py-2 last:border-b-0'

const Facts = ({ stray }) => (
  <ul className={FACTS_CLASS} style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}>
    {strayFactRowsOf(stray).map((row) => (
      <li key={row.key} className={FACT_CLASS} style={{ borderColor: 'var(--line)' }}>
        <span className='text-sm font-bold' style={SOFT}>{row.label}</span>
        <span className='text-base font-extrabold'>{row.text}</span>
      </li>
    ))}
  </ul>
)

// What shows once the question is answered, or was answered earlier today.
const After = ({ stray, result }) => (
  <div className='flex flex-col items-center gap-2'>
    {result?.treats > 0 && <p role='status' className='text-lg font-black'>{STRAY_WORDS.treat}</p>}
    {!result && <p className='text-sm font-bold' style={SOFT}>{STRAY_WORDS.done}</p>}
    <p className='text-base font-extrabold'>{STRAY_WORDS.health(stray.state.health)}</p>
    <Link href={`/t/${ stray.mint }`} className='toy-button toy-button-primary'>
      {STRAY_WORDS.open}
    </Link>
  </div>
)

const StrayCard = ({ stray, game, onClose }) => {
  const [result, setResult] = useState(null)

  // The question is fixed when the card opens, so a new answer from the server never swaps it.
  const [question] = useState(() => checkupQuizOf({ pet: stray.state, day: stray.day }))

  const { state } = stray
  const asks = Boolean(question) && (Boolean(result) || !game.strayDone)

  const answer = (right, from) => {
    const change = game.answerStray({ right })
    sendTreats({ amount: change?.treats, from })
    setResult({ right, treats: change?.treats ?? 0 })

    return { bond: 0 }
  }

  return createPortal(
    <Sheet
      label={STRAY_WORDS.label}
      onClose={onClose}
      tools={<TreatCounter treats={game.treats} />}
    >
      <div className='farm-panel stray-panel flex flex-col items-center gap-3 pb-6 text-center'>
        <FarmBanner place='gate'>
          <Pet state={state} size={120} />
        </FarmBanner>
        <h2 className='font-display text-3xl font-bold'>{STRAY_WORDS.title(state.symbol)}</h2>
        <p className='text-sm font-bold' style={SOFT}>{STRAY_WORDS.about(state.name)}</p>
        <Facts stray={stray} />
        {asks && <p className='text-sm font-bold' style={SOFT}>{STRAY_WORDS.ask}</p>}
        {asks && (
          <div className='w-full text-left'>
            <CheckupQuestion symbol={state.symbol} question={question} onAnswer={answer} />
          </div>
        )}
        {(result || !asks) && <After stray={stray} result={result} />}
        <p className='text-xs font-bold' style={MUTED}>{STRAY_WORDS.picked}</p>
      </div>
    </Sheet>,
    document.body
  )
}

/**
 * The stray's spot in the field, after the pets and a visiting friend's pet.
 * @param {{ stray: Object|null, size: number, game: Object }} props stray: /api/stray's
 *   answer. game: useGame's, for answerStray and strayDone
 */
export const StraySpot = ({ stray, size, game }) => {
  const [open, setOpen] = useState(false)
  if (!stray) return null

  const { state } = stray

  return (
    <GuestSpot
      label={`${ state.name }, today's stray`}
      name={state.symbol}
      tag={STRAY_TAG}
      state={state}
      size={size}
      walkIn
      onOpen={() => setOpen(true)}
    >
      {open && <StrayCard stray={stray} game={game} onClose={() => setOpen(false)} />}
    </GuestSpot>
  )
}
