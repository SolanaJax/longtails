'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { LivePet } from '@/app/components/pet/sprite/LivePet'
import { appetiteLineOf } from '@/app/components/habitat/appetiteLine'
import {
  heldBackLineOf,
  isStillChecking,
  noDataLineOf,
  stillCheckingOf
} from '@/app/components/habitat/scanNotes'
import { BowlBadge } from '@/app/components/sheet/feed/BowlBadge'
import { valueKindOf } from '@/app/lib/bag'
import {
  attentionRowOf,
  healthOf,
  isHealthKnown,
  UNWELL_WORD,
  lookCountOf,
  needsALook,
  popOrder
} from '@/app/lib/attention'
import { isPetWaiting, stateOf } from '@/app/lib/care/book'
import { USDC } from '@/app/lib/coingecko/stablecoins'
import { formatUsd, plural } from '@/app/lib/format'
import { isSlowPlan } from '@/app/lib/words'
import { POPULAR_WORTH_NOTE, isPopularWallet } from '@/app/lib/popular'
import { shortAddress } from '@/app/lib/solana/address'

// Short, so it fits one line on a phone: the note under the worth says the bags are pretend.
const POPULAR_HEADING = 'Popular coins'

const titleOf = ({ wallet, demo }) => {
  if (demo) return 'Sample habitat'

  return isPopularWallet(wallet) ? POPULAR_HEADING : `Wallet ${ shortAddress(wallet) }`
}

// After this long, waiting check-ups get a plain reason instead of a spinner-like line.
const LONG_WAIT_MS = 2 * 60_000

// While tokens are still being checked, that, not "Updated just now".
const stillCheckingText = (habitat) => {
  const count = stillCheckingOf(habitat)

  return count > 0 ? `Still checking ${ plural(count, 'token') }…` : 'Still checking tokens…'
}

// No count here: the summary line above already counts the pets still being checked.
const slowText = ({ habitat }) => {
  const reason = isSlowPlan(habitat.plan)
    ? 'The free CoinGecko API answers slowly, so they'
    : 'They'

  return `Some check-ups are still on the way. ${ reason } fill in by themselves over the ` +
    'next few minutes.'
}

const waitedLong = ({ startedAt, now }) => {
  return Number.isFinite(startedAt) && Number.isFinite(now) && now - startedAt > LONG_WAIT_MS
}

// The small status line under the summary, first match wins. It only shows while something is
// loading or went wrong: the sample and fresh numbers have nothing to say.
const STATUS_ROWS = [
  { text: () => null, isMatch: ({ demo }) => demo },
  {
    text: slowText,
    isMatch: (facts) => facts.pets.some(isPetWaiting) && waitedLong(facts)
  },
  {
    text: () => 'Tap a pet now. Check-ups fill in as CoinGecko replies.',
    isMatch: ({ pets }) => pets.some(isPetWaiting)
  },
  { text: () => 'Checking for fresh numbers…', isMatch: ({ loading }) => loading },
  {
    text: () => 'Could not refresh just now. Showing the last numbers.',
    isMatch: ({ error }) => Boolean(error)
  },
  {
    text: ({ habitat }) => stillCheckingText(habitat),
    isMatch: ({ habitat }) => isStillChecking(habitat)
  },
  { text: () => null, isMatch: () => true }
]

const statusOf = (facts) => STATUS_ROWS.find((row) => row.isMatch(facts)).text(facts)

const STATUS_CLASS = 'flex items-center gap-2 text-xs font-bold'

const Dot = () => <span aria-hidden='true' className='mx-2'>·</span>

const isTroubled = (pet) => needsALook(pet.state)

// Marked by the habitat (isCheckupWaiting): its check-up question waits.
const isCheckupOpen = (pet) => pet.checkupOpen === true

// A pet checked on today is not counted as unwell (game.pets[mint].checkup.answeredToday).
const isCheckedToday = (pet) => pet.checkupAnswered === true

// Not in trouble so far, but its safety checks are not in, so it cannot be called fine yet.
const isUnchecked = (pet) => !isTroubled(pet) && !isHealthKnown(pet.state)

// While the worth line counts the coins still checking, it is the one count of them: the pets
// still waiting for their check-up are left to the status line under it.
const uncheckedText = (unchecked, heldBack) => {
  const waiting = unchecked.filter(isPetWaiting).length
  const missing = unchecked.length - waiting

  return [
    waiting > 0 && !heldBack && `${ waiting } still being checked`,
    missing > 0 && `${ missing } could not be checked`
  ].filter(Boolean).join(', ')
}

// One plain line per kind of trouble, for the "need a look" list. It says what is wrong, never
// what to do with the coin.
const TROUBLE_LINES = {
  weak: (state) => `Health ${ healthOf(state) } / 100`,
  packing: () => 'A few wallets are selling a lot',
  thin: () => 'Much less money in its pools',
  stuck: () => 'Your bag is too big for its pools',
  devastated: () => 'A very bad day',
  sad: () => 'A rough day',
  unwell: (state) => `Health ${ healthOf(state) } / 100`
}

// Until its check-up question is answered, the list says only that it wants one.
const CHECKUP_LINE = 'Wants a check-up'

export const troubleLineOf = (state, waiting) => {
  if (waiting.has(state.address)) return CHECKUP_LINE

  const reason = attentionRowOf(state)?.reason

  return TROUBLE_LINES[reason]?.(state) ?? 'Needs a look'
}

const LIST_CLASS = [
  'animate-arrive absolute left-0 top-full z-30 mt-2 flex w-72 max-w-[85vw] flex-col gap-1',
  'max-h-80 overflow-y-auto rounded-2xl border-2 p-2 shadow-lg'
].join(' ')

const ITEM_CLASS = [
  'grid w-full grid-cols-[48px_1fr] items-center gap-x-1 rounded-xl px-3 py-2 text-left',
  'hover:bg-[var(--paper-2)] focus-visible:bg-[var(--paper-2)]'
].join(' ')

// The pets behind "2 want a check-up, 3 more need a look", one line each. A tap opens that
// pet. `waiting`: the mints whose check-up question waits.
const TroubleList = ({ states, waiting, onPick }) => (
  <ul className={LIST_CLASS} style={{ background: 'var(--paper)', borderColor: 'var(--edge)' }}>
    {states.map((state) => (
      <li key={state.address}>
        <button type='button' className={ITEM_CLASS} onClick={() => onPick(state.address)}>
          <span className='row-span-2' aria-hidden='true'>
            <LivePet state={state} size={48} />
          </span>
          <span className='text-sm font-extrabold' style={{ color: 'var(--ink)' }}>
            {state.symbol}
          </span>
          <span className='text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
            {troubleLineOf(state, waiting)}
          </span>
        </button>
      </li>
    ))}
  </ul>
)

// Closes the list on a tap outside it or on Escape.
const useCloseOutside = (open, box, onClose) => {
  useEffect(() => {
    if (!open) return

    const outside = (event) => {
      if (!box.current?.contains(event.target)) onClose()
    }

    const escape = (event) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)

    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, box, onClose])
}

// "2 check-ups · 3 unwell" (lookCountOf) counts every pet in trouble, as two different things.
// "2 check-ups" is something to do now, so it looks like a small button: it opens the first open
// check-up, on its check-up. "3 unwell" is how the pets are, so it reads as plain words, still
// tappable for a list of the rest, the one that needs you most first. While tokens are still
// being checked more pets can still land in it.
const COUNTING_REST = ', still counting the rest'

const CHECKUP_CLASS = [
  'inline-flex items-center rounded-full border-2 px-2.5 py-px text-sm font-extrabold',
  'leading-snug active:translate-y-[1px]'
].join(' ')

const CHECKUP_STYLE = {
  borderColor: 'var(--bad)',
  background: 'var(--paper)',
  color: 'var(--bad)'
}

const UNWELL_CLASS = 'underline decoration-dotted underline-offset-2'

const checkupsText = (count) => (count === 1 ? '1 check-up' : `${ count } check-ups`)

const TroubleLink = ({ troubled, counting, onOpen }) => {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useCloseOutside(open, box, close)

  const waiting = new Set(troubled.filter(isCheckupOpen).map((pet) => pet.state.address))
  const answered = new Set(troubled.filter(isCheckedToday).map((pet) => pet.state.address))
  const isWaiting = (state) => waiting.has(state.address)
  const isUnwell = (state) => !isWaiting(state) && !answered.has(state.address)
  const ordered = popOrder(troubled.map(stateOf))
  const firstCheckup = ordered.find(isWaiting) ?? null
  const unwell = ordered.filter(isUnwell)
  const count = lookCountOf(ordered, waiting, answered)

  const pick = (mint) => {
    setOpen(false)
    onOpen(mint)
  }

  if (!count.text) return null

  return (
    <span ref={box} className='relative sm:whitespace-nowrap'>
      {count.waiting > 0 && firstCheckup && (
        <button
          type='button'
          className={CHECKUP_CLASS}
          style={CHECKUP_STYLE}
          aria-label={`${ checkupsText(count.waiting) }: open ${ firstCheckup.symbol }'s`}
          onClick={() => pick(firstCheckup.address)}
        >
          {checkupsText(count.waiting)}
        </button>
      )}
      {count.waiting > 0 && count.rest > 0 && <Dot />}
      {count.rest > 0 && (
        <button
          type='button'
          className={UNWELL_CLASS}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {count.rest} {UNWELL_WORD}
        </button>
      )}
      {counting && <span>{COUNTING_REST}</span>}
      {open && <TroubleList states={unwell} waiting={waiting} onPick={pick} />}
    </span>
  )
}

// Only what needs a look or could not be checked. When every pet is fine it says nothing.
const PetCheck = ({ pets, counting, heldBack, onOpen }) => {
  const troubled = pets.filter(isTroubled)
  const unchecked = pets.filter(isUnchecked)
  const uncheckedWords = uncheckedText(unchecked, heldBack)

  return (
    <>
      {troubled.length > 0 && (
        <TroubleLink troubled={troubled} counting={counting} onOpen={onOpen} />
      )}
      {troubled.length > 0 && uncheckedWords && <Dot />}
      {uncheckedWords && <span>{uncheckedWords}</span>}
    </>
  )
}

// Which number a pet's bag value is (holding.valueKind), the same word bagValueText uses.
const valueKindOfPet = (pet) => pet.state.holding?.valueKind ?? valueKindOf(pet.state.holding)

const isPoolCappedPet = (pet) => valueKindOfPet(pet) === 'pools'

const isSaleCappedPet = (pet) => valueKindOfPet(pet) === 'sale'

// "Up to" when a pool cannot pay out a bag's listed value, so the total is a ceiling. "About"
// when a big bag is counted at what one sale of it would fetch.
const worthWordOf = (pets) => {
  if (pets.some(isPoolCappedPet)) return 'worth up to'

  return pets.some(isSaleCappedPet) ? 'worth about' : 'worth'
}

/**
 * The counts the header prints, the one source for it and the "Share my pets" card
 * (habitatCardOf's `counts`): every pet shown, the ones nobody traded today, the coins that
 * likely can't be sold and every ghost.
 * @param {{ pets: Object[], habitat: Object, ghostCount: number }} input
 */
export const headerCountsOf = ({ pets, habitat, ghostCount }) => ({
  pets: pets.length,
  untraded: habitat.totals?.untraded ?? 0,
  cantSell: habitat.totals?.cantSell ?? 0,
  ghosts: ghostCount
})

// The worth stands alone on its line: the pets it is for and their dollars. It leaves out the
// pets nobody traded today, so the number of pets next to the dollars is the one the dollars are
// for. While tokens are still being checked more pets can hatch, so it says "so far".
const worthText = ({ habitat, counts, pets, counting }) => {
  const traded = Math.max(0, counts.pets - counts.untraded)
  const { valueUsd } = habitat.totals
  const total = `${ plural(traded, 'pet') } ${ worthWordOf(pets) } ${ formatUsd(valueUsd) }`
  const soFar = counting ? `${ total } so far` : total
  const heldBack = heldBackLineOf(habitat)

  return heldBack ? `${ soFar }, ${ heldBack }` : soFar
}

// No pet drawn yet: the coins still checking are the whole line.
const emptyWorthText = (habitat) => {
  const count = habitat.totals?.checking ?? 0

  return count > 0 ? `${ plural(count, 'coin') } still checking` : 'No pets yet'
}

// The rest are short notes after the pet check, one chip each. The counts that can still move
// wait for the count to finish; the ghost count says it is counting. The pets nobody traded
// today are drawn already and left out of the worth, so their chip shows while counting too:
// with it, the "so far" line and the chip add up to the pets on screen. Coins with no data this
// load are missing from the worth, so a chip says so (totals.partial).
const CHIP_ROWS = [
  {
    isMatch: ({ counts }) => counts.untraded > 0,
    text: ({ counts }) => `${ plural(counts.untraded, 'pet') } nobody traded today`
  },
  {
    isMatch: ({ counts, counting }) => !counting && counts.cantSell > 0,
    text: ({ counts }) => `${ plural(counts.cantSell, 'coin') } you likely can't sell`
  },
  {
    isMatch: ({ counts }) => counts.ghosts > 0,
    text: ({ counts, counting }) => {
      return counting ? 'counting ghosts…' : plural(counts.ghosts, 'ghost')
    }
  },
  {
    isMatch: ({ totals, counting }) => !counting && Boolean(totals.partial),
    text: (facts) => noDataLineOf(facts)
  }
]

const chipsOf = (facts) => CHIP_ROWS
  .filter((row) => row.isMatch(facts))
  .map((row) => row.text(facts))

const CHIP_CLASS = 'status-chip px-2 text-xs font-bold leading-5'

const Summary = ({ habitat, pets, ghostCount, counting, onOpen }) => {
  const [expanded, setExpanded] = useState(false)
  const stillCounting = counting || Boolean(habitat.totals.counting)
  const counts = headerCountsOf({ pets, habitat, ghostCount })
  const chips = chipsOf({ totals: habitat.totals, counts, counting: stillCounting })
  const worth = pets.length > 0
    ? worthText({ habitat, counts, pets, counting: stillCounting })
    : emptyWorthText(habitat)

  return (
    <div className='wallet-summary flex flex-col gap-1' style={{ color: 'var(--ink-soft)' }}>
      <p className='text-base font-extrabold' style={{ color: 'var(--ink)' }}>
        {worth}
      </p>
      <div className='flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold'>
        {pets.length > 0 && (
          <span className='flex flex-wrap items-center'>
            <PetCheck
              pets={pets}
              counting={counting}
              heldBack={Boolean(heldBackLineOf(habitat))}
              onOpen={onOpen}
            />
          </span>
        )}
        {chips.length > 0 && !habitat.totals.partial && (
          <button
            type='button'
            className='text-xs underline sm:hidden'
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Less' : 'Details'}
          </button>
        )}
        <span className={expanded || habitat.totals.partial ? 'contents' : 'hidden sm:contents'}>
          {chips.map((chip) => (
            <span key={chip} className={CHIP_CLASS} style={{ borderColor: 'var(--line)' }}>
              {chip}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}

const isUsdcPet = (pet) => pet.state.address === USDC

export const BowlRow = ({ wallet, demo, pets, bowlUsd, className = '' }) => (
  <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${ className }`}>
    <BowlBadge
      bowlUsd={bowlUsd}
      sample={demo}
      pretend={isPopularWallet(wallet)}
      usdcPet={pets.some(isUsdcPet)}
      className='rounded-2xl border-2 py-1 pl-2 pr-3.5'
      style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
    />
  </div>
)

export const HabitatHeader = ({
  wallet,
  demo,
  habitat,
  pets,
  ghosts,
  ghostCount = ghosts.length,
  counting = false,
  loading,
  startedAt,
  error,
  now,
  titleAside = null,
  share = null,
  onOpen
}) => {
  const title = titleOf({ wallet, demo })
  const popular = isPopularWallet(wallet)
  const appetiteLine = appetiteLineOf(pets)
  const busy = loading || pets.some(isPetWaiting) || isStillChecking(habitat)
  const status = statusOf({ habitat, pets, loading, startedAt, error, now, demo })

  return (
    <div className='habitat-head' data-sample={demo ? '' : undefined}>
      <div className='flex min-w-0 flex-col gap-1'>
        <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
          <h1 className='font-display text-2xl font-bold leading-tight sm:text-3xl'>{title}</h1>
          <span className='flex items-center gap-2'>
            {titleAside}
            {share}
          </span>
        </div>
        <Summary
          habitat={habitat}
          pets={pets}
          ghostCount={ghostCount}
          counting={counting}
          onOpen={onOpen}
        />
        {popular && (
          <p className='text-sm font-extrabold' style={{ color: 'var(--accent)' }}>
            {POPULAR_WORTH_NOTE}
          </p>
        )}
        {appetiteLine && (
          <p className='hidden text-sm font-extrabold sm:block' style={{ color: 'var(--accent)' }}>
            {appetiteLine}
          </p>
        )}
        {(status || !demo) && (
          <p role='status' className={STATUS_CLASS} style={{ color: 'var(--muted)' }}>
            {busy && status && (
              <span
                aria-hidden='true'
                className='inline-block h-2 w-2 shrink-0 motion-safe:animate-pulse rounded-full'
                style={{ background: 'var(--accent)' }}
              />
            )}
            {status}
          </p>
        )}
      </div>
    </div>
  )
}
