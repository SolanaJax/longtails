'use client'

import { useState } from 'react'
import { treatWantLineOf, treatsToLookOf } from '@/app/components/habitat/nextStep'
import { Pet } from '@/app/components/pet/Pet'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { BOND_MEANS } from '@/app/components/sheet/firstBond'
import { ShareButton } from '@/app/components/shell/ShareButton'
import {
  TREAT_WHY,
  bondPointsText,
  daysTogetherText,
  lookNameOf
} from '@/app/components/sheet/playWords'
import { isGhost } from '@/app/lib/attention'
import { BARE, EARNED_LOOKS, LADDER_LOOK, SCHOOL_LOOKS, lookLevelOf } from '@/app/lib/game/levels'
import { DAYS_TOGETHER_LINE } from '@/app/lib/pet/care'
import { sharePetOf } from '@/app/lib/share/pet'
import { play as playSound } from '@/app/lib/sound'

const CARD_CLASS = 'mx-5 flex flex-col gap-3 rounded-3xl border-2 p-4'

// A look not earned yet: the pet wearing it, as a dark outline.
const SILHOUETTE = { filter: 'var(--silhouette)' }

const NEXT_SIZE = 64
const TILE_SIZE = 64

const percentOf = ({ into, need }) => (need ? Math.min(100, Math.round((into / need) * 100)) : 100)

// The bar grows smoothly, so a treat's "+1" is seen filling it.
const BondBar = ({ barRef, level }) => (
  <span
    ref={barRef}
    className='block h-3 w-full overflow-hidden rounded-full border-2'
    style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
  >
    <span
      className='block h-full transition-[width] duration-500 ease-out'
      style={{ width: `${ percentOf(level) }%`, background: 'var(--heart)' }}
    />
  </span>
)

const NextLook = ({ state, level }) => {
  if (!level.nextLook) return null

  const label = `Next look at level ${ level.level + 1 }: ${ lookNameOf(level.nextLook) }`

  return (
    <div className='flex shrink-0 flex-col items-center' role='img' aria-label={label}>
      <span style={SILHOUETTE}>
        <Pet state={state} size={NEXT_SIZE} wear={level.nextLook} withStyles={false} />
      </span>
      <span className='text-[11px] font-extrabold' style={{ color: 'var(--muted)' }}>
        Level {level.level + 1}
      </span>
    </div>
  )
}

const GIVE_MANY = 5

const canGive = ({ pet, treats, count }) => pet.treatsLeft >= count && treats >= count

// The main button gives what the next look needs ("Give 2" next to "2 more treats: a bow"), as
// many of those as the pet and the jar take today, or "Treat" with no next look to buy.
const mainGiftOf = ({ pet, treats }) => {
  const toLook = treatsToLookOf(pet)
  if (toLook === null) return { count: 1, label: 'Treat' }

  const count = Math.max(1, Math.min(toLook, pet.treatsLeft, treats))

  return { count, label: `Give ${ count }` }
}

// A bigger gift stays next to it when the pet and the jar both allow it. One at a time is the
// play row's Treat key.
const bigGiftOf = ({ pet, treats, main }) => {
  const bigger = main.count < GIVE_MANY && canGive({ pet, treats, count: GIVE_MANY })

  return bigger ? { count: GIVE_MANY, label: `Give ${ GIVE_MANY }` } : null
}

// What the next treats buy, with the treat right there, so the want and the way meet.
// A pet that ate today and takes no more says so where the want line was, and on the button.
// A refused tap shakes the button and says why (the rules' treatStop), never nothing.
const WantLine = ({ want, full, pet, treats, onTreat }) => {
  const [refused, setRefused] = useState({ line: null, count: 0 })
  const stop = pet.treatStop ?? TREAT_WHY.full
  const line = refused.line ?? (full ? stop : want)
  const main = mainGiftOf({ pet, treats })
  const many = full ? null : bigGiftOf({ pet, treats, main })
  const empty = !full && treats < 1

  const tap = (button, count) => {
    const change = onTreat(button, count)
    if (change?.ok !== false) return setRefused({ line: null, count: refused.count })

    const why = change.reason === 'noTreats' ? TREAT_WHY.noTreats : pet.treatStop
    setRefused({ line: why ?? TREAT_WHY[change.reason] ?? stop, count: refused.count + 1 })
  }

  // With two buttons, or the long "earn" one, the line takes its own row, so it never squeezes
  // into a narrow column.
  const stacked = Boolean(many) || empty

  const rowClass = stacked
    ? 'flex flex-wrap items-center justify-end gap-2'
    : 'flex items-center gap-2'

  const lineClass = stacked
    ? 'basis-full text-sm font-extrabold'
    : 'min-w-0 flex-1 text-sm font-extrabold'

  return (
    <div className={rowClass}>
      <p role='status' className={lineClass}>{line}</p>
      {onTreat && many && (
        <button
          type='button'
          className='toy-button shrink-0 !px-3'
          onClick={(event) => tap(event.currentTarget, many.count)}
        >
          {many.label}
        </button>
      )}
      {onTreat && (
        <button
          key={refused.count}
          type='button'
          disabled={empty}
          className={buttonClassOf({ full: full || empty, refused })}
          onClick={(event) => tap(event.currentTarget, full ? 1 : main.count)}
        >
          <TreatIcon px={2} /> {giftLabelOf({ full, empty, main })}
        </button>
      )}
    </div>
  )
}

// With no treats in the jar the button is off and says where treats come from.
const EARN_LABEL = 'Walk to earn treats'

const giftLabelOf = ({ full, empty, main }) => {
  if (full) return 'Full today'

  return empty ? EARN_LABEL : main.label
}

const buttonClassOf = ({ full, refused }) => {
  const look = full ? 'toy-button' : 'toy-button toy-button-primary'

  return refused.count > 0 ? `${ look } shrink-0 animate-shake` : `${ look } shrink-0`
}

// It ate its fill today. Ghosts and eggs take none at all, which is not being full.
const isFullToday = (pet) => pet.treatsLeft < 1 && pet.treatsToday > 0

const isEgg = (state) => state.stage === 'egg'

const CARD_STYLE = { borderColor: 'var(--line)', background: 'var(--paper)' }

const BondLabel = () => (
  <p
    className='text-[11px] font-extrabold uppercase tracking-wide'
    style={{ color: 'var(--muted)' }}
  >
    Bond
  </p>
)

// "Played together: 3 days", and what counts as a day one tap away, so the card stays short.
const DaysTogether = ({ days }) => {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type='button'
        className='mt-1 self-start text-left text-xs font-bold underline decoration-dotted'
        style={{ color: 'var(--ink-soft)' }}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {daysTogetherText(days)}
      </button>
      {open && (
        <p className='text-[11px] font-bold leading-snug' style={{ color: 'var(--muted)' }}>
          {DAYS_TOGETHER_LINE}
        </p>
      )}
    </>
  )
}

const LevelName = ({ level }) => (
  <p className='font-display text-xl font-bold leading-tight'>
    Level {level.level} · {level.name}
  </p>
)

const LINE_CLASS = [
  'flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 px-4 py-1.5 text-left',
  'active:translate-y-[1px]'
].join(' ')

const NEWS_CLASS = 'animate-arrive px-1 text-xs font-extrabold'

// The bond in one slim row: the level, its name and the bar, so "+1" still lands on a bar. A tap
// opens the full card, with the next look, the treats and the days together. A level reached or
// the first bond ever still says so under it.
const BondLine = ({ pet, barRef, note, reached, onOpen }) => (
  <section aria-label='Bond' className='mx-5 flex flex-col gap-1'>
    <button
      type='button'
      className={LINE_CLASS}
      style={CARD_STYLE}
      aria-expanded={false}
      aria-label={`Bond: level ${ pet.level.level }, ${ pet.level.name }. Open the bond card.`}
      onClick={onOpen}
    >
      <span
        className='text-[11px] font-extrabold uppercase tracking-wide'
        style={{ color: 'var(--muted)' }}
      >
        Bond
      </span>
      <span className='font-display shrink-0 text-base font-bold leading-tight'>
        Lv {pet.level.level} · {pet.level.name}
      </span>
      <span className='min-w-10 flex-1'>
        <BondBar barRef={barRef} level={pet.level} />
      </span>
    </button>
    {reached && <p className={NEWS_CLASS} style={{ color: 'var(--accent)' }}>{reached}</p>}
    {note && !reached && (
      <p className={NEWS_CLASS} style={{ color: 'var(--accent)' }}>{BOND_MEANS}</p>
    )}
  </section>
)

// A ghost's share card. The game has no buy price, so it says "Nobody trades it any more."
const ghostCardOf = (state, pet) => {
  const card = sharePetOf(state, { level: pet.level?.level ?? 1, wear: pet.wear ?? null })

  return card ? { kind: 'ghost', down: null, pet: card } : null
}

// A ghost's bond: the level it reached and the days together. No bar, next look or treat
// button, since a ghost can't use any of them. "Share" sends its RIP card.
const GhostBond = ({ state, pet }) => (
  <section aria-label='Bond' className={CARD_CLASS} style={CARD_STYLE}>
    <div className='flex flex-col gap-1'>
      <BondLabel />
      <LevelName level={pet.level} />
      <p className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
        {daysTogetherText(pet.daysTogether)}
      </p>
    </div>
    <p className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>
      {pet.treatStop ?? TREAT_WHY.cannotEat}
    </p>
    <ShareButton card={ghostCardOf(state, pet)} className='self-start' />
  </section>
)

/**
 * The pet's bond: level name and number, a bar to the next level with the look it brings as a
 * dark outline, and the days together. `barRef` is where "+1" lands. `onTreat(button)` adds a
 * treat button next to what the treats buy. `note` says what bond is, after the first bond.
 * `reached` is the line after a level up ("Level 3 reached! The bond bar starts again..."), so
 * an empty bar does not read like nothing was gained. A ghost gets the short card, and an egg its
 * reason in place of a treat button that can't work. `folded`: only the slim row (BondLine),
 * and `onUnfold` opens the full card.
 */
export const BondCard = ({
  state,
  pet,
  barRef,
  treats = 0,
  onTreat = null,
  note = false,
  reached = null,
  folded = false,
  onUnfold = null
}) => {
  if (isGhost(state)) return <GhostBond state={state} pet={pet} />
  if (folded) {
    return <BondLine pet={pet} barRef={barRef} note={note} reached={reached} onOpen={onUnfold} />
  }

  const { level } = pet
  const egg = isEgg(state)
  const want = treatWantLineOf({ pet, symbol: state.symbol })

  return (
    <section aria-label='Bond' className={CARD_CLASS} style={CARD_STYLE}>
      <div className='flex items-center gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <BondLabel />
          <LevelName level={level} />
          <BondBar barRef={barRef} level={level} />
          <p className='text-xs font-bold tabular-nums' style={{ color: 'var(--ink-soft)' }}>
            {bondPointsText(level)}
          </p>
          {reached && (
            <p className='animate-arrive text-xs font-extrabold' style={{ color: 'var(--accent)' }}>
              {reached}
            </p>
          )}
          {note && !reached && (
            <p className='animate-arrive text-xs font-extrabold' style={{ color: 'var(--accent)' }}>
              {BOND_MEANS}
            </p>
          )}
          <DaysTogether days={pet.daysTogether} />
        </div>
        <NextLook state={state} level={level} />
      </div>
      {egg && <p className='text-sm font-extrabold'>{pet.treatStop}</p>}
      {!egg && (want || isFullToday(pet)) && (
        <WantLine
          want={want}
          full={isFullToday(pet)}
          pet={pet}
          treats={treats}
          onTreat={onTreat}
        />
      )}
    </section>
  )
}

const TILE_CLASS = [
  'pixel-box flex flex-col items-center gap-0.5 pb-1 pt-0.5 text-[11px] font-extrabold',
  'leading-tight'
].join(' ')

const tileStyle = ({ worn, locked }) => ({
  '--px': '2px',
  '--pb-bg': worn ? 'var(--accent-soft)' : 'var(--paper)',
  '--pb-edge': worn ? 'var(--accent)' : locked ? 'var(--line)' : 'var(--pixel-edge)',
  color: locked ? 'var(--muted)' : 'var(--ink)'
})

const unitOfLook = (look) => SCHOOL_LOOKS.indexOf(look) + 1

const isSchoolLook = (look) => SCHOOL_LOOKS.includes(look)

// What a tile says under the pet: the look, the level it unlocks at, the school unit it came
// from, or the month ladder for the calendar hat. ladder: the pet's own unlock order
// (game.pets[mint].ladder).
const tileTextOf = ({ look, locked, ladder }) => {
  if (isSchoolLook(look)) return `Unit ${ unitOfLook(look) }`
  if (look === LADDER_LOOK) return 'Ladder'

  return locked ? `Lv ${ lookLevelOf(look, ladder) }` : lookNameOf(look)
}

// Where an earned look came from, for its label: "Wear calendar hat, from the month ladder".
const wonFromOf = (look) => {
  if (isSchoolLook(look)) return `, from unit ${ unitOfLook(look) }`

  return look === LADDER_LOOK ? ', from the month ladder' : ''
}

const Tile = ({ state, look, ladder, worn, locked, onPick }) => (
  <li>
    <button
      type='button'
      disabled={locked}
      aria-pressed={worn}
      aria-label={locked
        ? `${ lookNameOf(look) }, unlocks at level ${ lookLevelOf(look, ladder) }`
        : `Wear ${ lookNameOf(look).toLowerCase() }${ wonFromOf(look) }`}
      onClick={() => onPick(look)}
      className={`${ TILE_CLASS } w-full ${ locked ? '' : 'pixel-key active:translate-y-[2px]' }`}
      style={tileStyle({ worn, locked })}
    >
      <span style={locked ? SILHOUETTE : undefined}>
        <Pet
          state={state}
          size={TILE_SIZE}
          wear={look}
          withStyles={false}
          className='pointer-events-none'
        />
      </span>
      <span>{tileTextOf({ look, locked, ladder })}</span>
    </button>
  </li>
)

/**
 * The looks in this pet's own unlock order, "none" first. Unlocked ones can be put on; the worn
 * one is marked; the rest are dark outlines with the level that unlocks them for this pet.
 * School looks join at the end once their unit is done, and the calendar hat once all six months
 * of the ladder are cleared.
 */
export const Wardrobe = ({ state, pet, onWear, titled = true }) => {
  const unlocked = new Set([BARE, ...pet.looks])
  const isEarned = (look) => unlocked.has(look)
  const earnedLooks = EARNED_LOOKS.filter(isEarned)
  const tiles = [BARE, ...pet.ladder, ...earnedLooks]

  const pick = (look) => {
    onWear(look)
    playSound('pickup')
  }

  return (
    <section aria-label='Wardrobe' className='flex flex-col gap-2 px-5'>
      {titled && <h3 className='font-display text-lg font-bold'>Wardrobe</h3>}
      <ul className='grid grid-cols-5 gap-1.5'>
        {tiles.map((look) => (
          <Tile
            key={look}
            state={state}
            look={look}
            ladder={pet.ladder}
            worn={pet.wear === look}
            locked={!unlocked.has(look)}
            onPick={pick}
          />
        ))}
      </ul>
    </section>
  )
}
