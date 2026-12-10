'use client'

import { useEffect, useRef, useState } from 'react'
import { StampIcon } from '@/app/components/pet/Icons'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { EndShares } from '@/app/components/school/PlanStage'
import { Waiting, shortNamed } from '@/app/components/sheet/WalkOverlay'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { gladSharePetIn, sharePetIn } from '@/app/components/shell/sharePets'
import {
  LADDER_LINE,
  LADDER_LOCKED,
  LADDER_TITLE,
  LADDER_TWO_LINE,
  LADDER_TWO_LOCKED,
  LADDER_TWO_TITLE,
  ladderDaysOf
} from '@/app/lib/plan/ladder'
import { duelCardOf } from '@/app/lib/share/duel'

// The month ladders under Beat the plan's pets: six made-up months, one more open each day, then
// six more (months 7 to 12) once the first six are cleared. A tap on an open month picks a pet,
// then plays the month at that pet's price today. A month left midway starts over: nothing of it
// is kept.

const MARK_PX = 40

const ROW_CLASS = [
  'flex w-full items-center gap-3 rounded-2xl border-[2.5px] px-3 py-2 text-left',
  'active:translate-y-[2px] disabled:active:translate-y-0'
].join(' ')

const BLANK_CLASS = [
  'flex shrink-0 items-center justify-center rounded-lg border-[2.5px] border-dashed',
  'text-base font-black'
].join(' ')

const BLANK_STYLE = {
  width: MARK_PX,
  height: MARK_PX,
  borderColor: 'var(--ink-soft)',
  color: 'var(--ink)'
}

const NO_PRICE = 'This coin has no price today to start the month at.'

// A cleared month shows its stamp (stampIcons.js) in colour. Before that a blank stamp with its
// number: the drawing would give the month's shape away, as its name would.
const LadderMark = ({ row }) => {
  if (row.cleared) return <StampIcon month={row.key} size={MARK_PX} title={null} />

  return (
    <span aria-hidden='true' className={BLANK_CLASS} style={BLANK_STYLE}>
      {row.number}
    </span>
  )
}

// Before the ladder starts every row says the same locked line, so it is said once above them.
// A cleared month can be shared from its row, with `sharePet` (the pet with the most bond).
const LadderRow = ({ row, started, sharePet, onMonth }) => (
  <li className='flex items-center gap-2'>
    <button
      type='button'
      className={ROW_CLASS}
      style={{
        borderColor: 'var(--edge)',
        background: row.open ? 'var(--paper)' : 'transparent',
        opacity: row.open ? 1 : 0.6
      }}
      disabled={!row.open}
      onClick={() => onMonth(row.key)}
    >
      <LadderMark row={row} />
      <span className='flex min-w-0 flex-col'>
        <span className='text-sm font-extrabold' style={{ color: 'var(--ink)' }}>
          {row.title}
        </span>
        {started && (
          <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
            {row.note}
          </span>
        )}
      </span>
    </button>
    {row.cleared && sharePet && (
      <ShareButton
        card={{ kind: 'month', month: row.key, pet: sharePet }}
        className='shrink-0 !px-3'
      />
    )}
  </li>
)

// The words over each ladder's rows.
const LADDER_WORDS = {
  one: { title: LADDER_TITLE, line: LADDER_LINE, locked: LADDER_LOCKED },
  two: { title: LADDER_TWO_TITLE, line: LADDER_TWO_LINE, locked: LADDER_TWO_LOCKED }
}

/**
 * One ladder's six rows (game.school.ladder or game.school.ladderTwo, on the game's day).
 * `focus`: Next led here, so the block scrolls into view.
 * @param {{ ladder: { rows: Object[], started: boolean }, which?: 'one'|'two',
 *   focus?: boolean, sharePet?: Object|null, onMonth: (key: string) => void }} props
 */
export const LadderBlock = (props) => {
  const { ladder, which = 'one', focus = false, sharePet = null, onMonth } = props
  const box = useRef(null)
  const { rows, started } = ladder
  const words = LADDER_WORDS[which]

  useEffect(() => {
    if (focus) box.current?.scrollIntoView({ block: 'start' })
  }, [focus])

  return (
    <section ref={box} className='flex flex-col gap-2 pt-2'>
      <h3 className='font-display text-xl font-bold'>{words.title}</h3>
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{words.line}</p>
      {!started && <p className='text-sm font-extrabold'>{words.locked}</p>}
      <ul className='flex flex-col gap-2'>
        {rows.map((row) => (
          <LadderRow
            key={row.key}
            row={row}
            started={started}
            sharePet={sharePet}
            onMonth={onMonth}
          />
        ))}
      </ul>
    </section>
  )
}

/**
 * One ladder month on one pet: 30 made-up days from its price today. Pays no treat; the end card
 * says whether the month cleared (finishLadder).
 * @param {{ pet: { state: Object }, monthKey: string, game: Object, onClose: () => void }} props
 */
const isAllCleared = (ladder) => ladder.cleared >= ladder.of

/**
 * Both ladders, the second under the first. Next leads to the first month not cleared, so the
 * focus goes to the second ladder once the first is all cleared.
 * @param {{ school: Object, focus?: boolean, sharePet?: Object|null,
 *   onMonth: (key: string) => void }} props school: game.school. sharePet: the pet a cleared
 *   month's share card shows
 */
export const LadderBlocks = ({ school, focus = false, sharePet = null, onMonth }) => {
  const second = isAllCleared(school.ladder) && school.ladderTwo.started

  return (
    <>
      <LadderBlock
        ladder={school.ladder}
        focus={focus && !second}
        sharePet={sharePet}
        onMonth={onMonth}
      />
      {school.ladderTwo && (
        <LadderBlock
          ladder={school.ladderTwo}
          which='two'
          focus={focus && second}
          sharePet={sharePet}
          onMonth={onMonth}
        />
      )}
    </>
  )
}

// A month cleared for the first time is shared as that month, or as the whole ladder (its prize)
// when it was the last one. The first ladder's prize is the calendar hat, the second's the
// sundial. A replay offers nothing here: its row in the list can share it.
const ladderCardOf = ({ change, monthKey, pet }) => {
  if (!change.ok || !change.firstClear || !pet) return null
  if (change.allCleared) return { kind: 'ladder', ladder: change.thing ? 2 : 1, pet }

  return { kind: 'month', month: monthKey, pet }
}

export const LadderStage = ({ pet, monthKey, game, onClose }) => {
  const [state] = useState(pet.state)
  const [points] = useState(() => ladderDaysOf(monthKey, pet.state.priceUsd))
  const [endNote, setEndNote] = useState(null)
  const [share, setShare] = useState(null)
  const [duel, setDuel] = useState(null)

  // change.line says whether the month cleared, or what clears it; null on a replay. Any month
  // played with a meal fed by hand can go to a friend as a challenge: the same 30 days.
  const done = (result) => {
    const { paid, planPaid, fed } = result
    const change = game.finishLadder(state.address, monthKey, { paid, planPaid, fed })

    setEndNote(change.ok ? change.line : null)
    setShare(ladderCardOf({ change, monthKey, pet: gladSharePetIn(game, state) }))
    setDuel(duelCardOf({
      month: monthKey,
      price: state.priceUsd,
      result,
      pet: sharePetIn(game, state)
    }))
  }

  if (points.length === 0) {
    return <Waiting failed onClose={onClose} failedText={NO_PRICE} closeText='Back' />
  }

  return (
    <div className='relative flex h-full min-h-0 flex-col'>
      <div className='relative min-h-0 flex-1'>
        <PlanRun
          state={shortNamed(state)}
          points={points}
          wear={game.pets[state.address]?.wear ?? null}
          month={monthKey}
          madeUp
          record={null}
          first={false}
          endNote={endNote}
          onDone={done}
          onClose={onClose}
          endExtra={(
            <EndShares cards={[share, duel]}>
              <ShareButton card={share} />
              <ShareButton card={duel} label='Challenge a friend' />
            </EndShares>
          )}
        />
      </div>
    </div>
  )
}
