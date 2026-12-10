'use client'

import { useEffect, useRef } from 'react'
import { sendTreats } from '@/app/components/habitat/TreatCounter'
import { popText } from '@/app/components/habitat/flight'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { GuessArrow } from '@/app/components/sheet/GuessArrow'
import { callsLineOf, guessWaitingText } from '@/app/components/sheet/playWords'
import { showFlameMoment } from '@/app/components/school/FlameMoment'
import { GUESS_CHOICES } from '@/app/lib/game/book'
import { guessPayOf } from '@/app/lib/game/rules'
import { GUESS_LINE, GUESS_QUESTION, GUESS_WORDS } from '@/app/lib/words'
import { play } from '@/app/lib/sound'

const PANEL_CLASS = 'animate-fade mx-5 flex flex-col gap-3 rounded-3xl border-[2.5px] p-4'

const CHOICE_CLASS = [
  'pixel-box pixel-key flex flex-1 flex-col items-center gap-1.5 pb-2 pt-3',
  'text-base font-extrabold active:translate-y-[2px]'
].join(' ')

const CHOICE_STYLE = { '--px': '3px', '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

const PAY_CLASS = [
  'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5',
  'text-xs font-black'
].join(' ')

// Every call pays the same, so the pay is said once, next to the question.
const Pay = () => (
  <span className={PAY_CLASS} style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
    Right: +{guessPayOf()} <TreatIcon px={2} />
  </span>
)

// band: the pet's own guess band. Its line says how much this coin usually moves and where flat
// ends; its rule is the small print.
const Choices = ({ calls, band, onGuess }) => (
  <>
    <div className='flex items-start justify-between gap-2'>
      <h3 className='font-display text-xl font-bold leading-tight'>{GUESS_QUESTION}</h3>
      <Pay />
    </div>
    <CallsRow line={callsLineOf(calls, ALL_PETS)} />
    <div className='flex gap-2' role='group' aria-label={GUESS_QUESTION}>
      {GUESS_CHOICES.map((choice) => (
        <button
          key={choice}
          type='button'
          className={CHOICE_CLASS}
          style={CHOICE_STYLE}
          onClick={(event) => onGuess(choice, event.currentTarget)}
        >
          <GuessArrow choice={choice} />
          {GUESS_WORDS[choice]}
        </button>
      ))}
    </div>
    <p className='text-sm font-extrabold' style={{ color: 'var(--ink)' }}>
      {band.line}
    </p>
    <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
      {band.rule}
    </p>
    <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
      {GUESS_LINE}
    </p>
  </>
)

const Waiting = ({ guess }) => (
  <div className='flex items-center gap-3'>
    <GuessArrow choice={guess.choice} />
    <p className='font-display text-lg font-bold leading-snug'>
      {guessWaitingText(guess.choice)}
    </p>
  </div>
)

const RECORD_CLASS = 'flex flex-col gap-0.5 rounded-2xl border-2 px-3 py-2'

const RECORD_STYLE = { borderColor: 'var(--line)', background: 'var(--paper)' }

// Whose guesses a record counts, as the rules' own lines say it (ALL_PETS_LABEL in game/words).
const ALL_PETS = 'All pets'

// A guess record, every pet's together or this pet's alone. Each line starts with whose it is
// and sits in its own box, so the two never read as one number that changed.
const CallsRow = ({ line }) => {
  if (!line) return null

  return (
    <div className={RECORD_CLASS} style={RECORD_STYLE}>
      <span className='text-sm font-extrabold leading-snug'>{line}</span>
    </div>
  )
}

const Result = ({ result, calls, onCollect }) => (
  <div className='flex flex-col gap-3'>
    <div className='flex items-center gap-3'>
      <GuessArrow choice={result.outcome} />
      <p
        className='font-display text-lg font-bold leading-snug'
        style={{ color: result.right ? 'var(--good)' : 'var(--ink)' }}
      >
        {result.line}
      </p>
    </div>
    <CallsRow line={callsLineOf(calls, ALL_PETS)} />
    <button
      type='button'
      className='toy-button toy-button-primary self-start'
      onClick={(event) => onCollect(event.currentTarget)}
    >
      {result.treats > 0 ? <>Collect <TreatIcon px={2} /> +{result.treats}</> : 'OK'}
    </button>
  </div>
)

/**
 * Guess where the pet's coin goes by tomorrow: up, flat or down, then "come back tomorrow",
 * then the result with a collect button. The small print is the rules' own line: the move is
 * counted from the guess to when it settles. The pet's "Right 3 of 8" underneath, once it has one.
 * @param {{ state: Object, pet: Object, game: Object }} props pet is game.pets[mint]
 */
export const GuessPanel = ({ state, pet, game }) => {
  const mint = state.address
  const panel = useRef(null)

  // It opens under the play keys and the pet's own ask, often below the fold on a phone. It comes
  // to the top, so a tap on "Guess" lands on the guess, whatever else the pet wants.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [])

  const guess = (choice, button) => {
    const change = game.guess(mint, choice)
    if (!change.ok) return

    play('pickup')
    if (change.giftPacked) popText({ at: button, text: 'Jar sealed!' })
    if (change.milestone) showFlameMoment(change.milestone)
  }

  const collect = (button) => {
    const change = game.collectGuess(mint)
    if (!change.ok) return

    play(change.right ? 'right' : 'wrong')
    sendTreats({ amount: change.treats, from: button })
  }

  // While choosing, the wallet's own record sits under the question, so this pet's is left out.
  const choosing = !pet.result && !pet.guess
  const petCalls = choosing ? null : callsLineOf(pet.calls, state.symbol)

  const body = pet.result
    ? (
      <Result result={pet.result} calls={game.calls} onCollect={collect} />
    )
    : pet.guess
      ? <Waiting guess={pet.guess} />
      : <Choices calls={game.calls} band={pet.guessBand} onGuess={guess} />

  return (
    <section
      ref={panel}
      aria-label='Guess tomorrow'
      className={PANEL_CLASS}
      style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
    >
      {body}
      <CallsRow line={petCalls} />
    </section>
  )
}
