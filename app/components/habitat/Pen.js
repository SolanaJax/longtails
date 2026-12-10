'use client'

import { useState } from 'react'
import { Ground } from '@/app/components/habitat/Ground'
import { THING_TONES } from '@/app/components/pet/habitatThings'
import { Sheet } from '@/app/components/sheet/Sheet'
import { PixelArt, PixelPattern } from '@/app/components/world/PixelArt'

// The pen: coins the player likely can't sell (copycats, and bags bigger than their pools).
// They are not pets and take no pet place. Drawn like the graveyard but its own corner: a
// wooden fence, a sign with the count, a few crates with their symbols. No dollar values: a
// price says little about what these would sell for.

const SHOWN = 6

// A wooden picket fence, in the things' fixed colours so it reads in both themes.
const FENCE = [
  '..E.....',
  '.EOE....',
  '.EOE....',
  'EEEEEEEE',
  '.EOE....',
  '.EOE....',
  'EEEEEEEE',
  '.EOE....'
]

const FENCE_LEGEND = { E: THING_TONES.E, O: THING_TONES.O }

// One shared sprite for every coin in the pen: a closed crate.
const CRATE = [
  'EEEEEEEEEE',
  'EOaaaaaaOE',
  'EaOaaaaOaE',
  'EaaOaaOaaE',
  'EaaaOOaaaE',
  'EaaaOOaaaE',
  'EaaOaaOaaE',
  'EaOaaaaOaE',
  'EOaaaaaaOE',
  'EEEEEEEEEE'
]

const CRATE_LEGEND = { E: THING_TONES.E, O: THING_TONES.O, a: THING_TONES.a }

const TAG_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

const SIGN_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

const BUTTON_STYLE = { '--pb-bg': 'var(--paper)', '--pb-edge': 'var(--pixel-edge)' }

const PEN_NOTE = 'Copycats, and bags bigger than their pools. They don\'t count in the worth.'

const coinsText = (count) => (count === 1 ? '1 coin' : `${ count } coins`)

const NOTE_STYLE = { borderColor: 'var(--line)', background: 'var(--paper)' }

// A tapped crate wobbles (`wobble` changes with every tap) and says why it is in the pen.
const Crate = ({ entry, px, wobble, onTap }) => (
  <li>
    <button
      type='button'
      className='flex flex-col items-center gap-1'
      aria-pressed={wobble !== null}
      onClick={() => onTap(entry.mint)}
    >
      <span key={wobble ?? 'still'} className={wobble === null ? 'flex' : 'animate-tilt flex'}>
        <PixelArt
          rows={CRATE}
          legend={CRATE_LEGEND}
          px={px}
          label={`${ entry.symbol } in the pen`}
        />
      </span>
      <span
        className='pixel-box max-w-20 truncate px-1.5 text-center text-[11px] font-extrabold'
        style={TAG_STYLE}
      >
        {entry.symbol}
      </span>
    </button>
  </li>
)

// One crate's line at a time, under the crates: "SPDR: Not the real SPDR. Same name...".
const CrateNote = ({ entry }) => (
  <p
    role='status'
    className='animate-fade mt-2 rounded-2xl border-2 px-3 py-2 text-sm font-bold'
    style={NOTE_STYLE}
  >
    {entry.symbol}: {entry.why}
  </p>
)

const penCountText = (count) => `${ coinsText(count) } you likely can't sell`

/**
 * The pen in the habitat. `total` is every coin in it (totals.cantSell), which can be more than
 * the entries sent. `px` is the habitat's grid pixel. `counting`: tokens are still being
 * checked, so coins can still move in or out of the pen: it waits until the count is done, so
 * no crate shows and then goes.
 * @param {{ pen: { mint: string, symbol: string, why: string }[], total?: number, px?: number,
 *   counting?: boolean, onOpen: () => void }} props onOpen shows the full list
 */
export const Pen = ({ pen, total = pen.length, px = 3, counting = false, onOpen }) => {
  const [tapped, setTapped] = useState(null)
  if (pen.length === 0 || counting) return null

  const count = Math.max(total, pen.length)
  const shown = pen.slice(0, SHOWN)
  const more = count - shown.length
  const tappedEntry = shown.find((entry) => entry.mint === tapped?.mint) ?? null

  // A second tap on the same crate wobbles it again and keeps its line; another crate swaps in.
  const tap = (mint) => setTapped({ mint, at: Date.now() })

  const wobbleOf = (entry) => (entry.mint === tapped?.mint ? tapped.at : null)

  return (
    <Ground px={px} className='px-3 pb-4 pt-3 sm:px-5'>
      <PixelPattern
        rows={FENCE}
        legend={FENCE_LEGEND}
        px={px}
        className='block w-full'
        style={{ height: FENCE.length * px }}
      />
      <div className='mt-3 flex flex-wrap items-center justify-between gap-2'>
        <div className='pixel-box px-2 py-1' style={SIGN_STYLE}>
          <h2 className='font-display text-lg font-bold'>
            Pen
            <span className='ml-2 text-sm' style={{ color: 'var(--ink-soft)' }}>
              {penCountText(count)}
            </span>
          </h2>
          <p className='text-xs' style={{ color: 'var(--ink-soft)' }}>{PEN_NOTE}</p>
        </div>
        <button
          type='button'
          className='pixel-box min-h-11 px-4 font-extrabold'
          style={BUTTON_STYLE}
          onClick={onOpen}
        >
          See them all
        </button>
      </div>
      <ul className='mt-3 flex flex-wrap items-end justify-center gap-3 sm:justify-start'>
        {shown.map((entry) => (
          <Crate key={entry.mint} entry={entry} px={px} wobble={wobbleOf(entry)} onTap={tap} />
        ))}
        {more > 0 && (
          <li className='flex items-center'>
            <button
              type='button'
              className='pixel-box px-2 py-1 text-sm font-extrabold'
              style={TAG_STYLE}
              onClick={onOpen}
            >
              {`and ${ more } more`}
            </button>
          </li>
        )}
      </ul>
      {tappedEntry && <CrateNote key={tappedEntry.mint} entry={tappedEntry} />}
    </Ground>
  )
}

// The short address tells apart two coins with one ticker.
const MUTED = { color: 'var(--muted)', fontWeight: 700 }

const ROW_CLASS = 'flex flex-col gap-0.5 border-b-2 py-2.5 last:border-b-0'

/**
 * Every coin in the pen, its symbol and why it is there, one line each.
 * @param {{ pen: Object[], total?: number, counting?: boolean, onClose: () => void }} props
 */
export const PenList = ({ pen, total = pen.length, counting = false, onClose }) => {
  const count = Math.max(total, pen.length)
  const unlisted = counting ? 0 : count - pen.length
  const head = counting
    ? 'Coins you likely can\'t sell, still counting.'
    : `${ coinsText(count) } you likely can't sell.`

  return (
    <Sheet label='The pen' onClose={onClose}>
      <div className='flex flex-col gap-3 px-5 pb-6 pt-1'>
        <h2 className='font-display text-2xl font-bold'>The pen</h2>
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          {head} {PEN_NOTE}
        </p>
        <ul
          className='rounded-2xl border-2 px-4'
          style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
        >
          {pen.map((entry) => (
            <li key={entry.mint} className={ROW_CLASS} style={{ borderColor: 'var(--line)' }}>
              <span className='text-sm font-extrabold'>
                {entry.symbol}
                {entry.short && <span style={MUTED}> {entry.short}</span>}
              </span>
              <span className='text-sm' style={{ color: 'var(--ink-soft)' }}>{entry.why}</span>
            </li>
          ))}
        </ul>
        {unlisted > 0 && (
          <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
            And {unlisted} more like these.
          </p>
        )}
      </div>
    </Sheet>
  )
}
