'use client'

import { useEffect, useState } from 'react'
import { TreatCounter } from '@/app/components/habitat/TreatCounter'
import { ShopIcon } from '@/app/components/pet/Icons'
import { flameLineOf } from '@/app/components/school/schoolWords'
import { BasketIcon, FlameIcon, LearnIcon } from '@/app/components/sheet/DockIcons'
import { plural } from '@/app/lib/format'

// The habitat header's game keys: the treats, the day flame, the school, the basket and the
// shop, in one row from 360 wide, wrapping to two on a narrower phone. The sample's clock sits
// next to the title.

const LINE_MS = 3500

const hasClock = (sample) => typeof sample?.nextDay === 'function'

const KEY_CLASS = 'toy-button relative !min-h-10 !gap-1.5 !px-2.5 text-[15px] sm:text-base'

const LINE_CLASS = [
  'animate-arrive absolute left-0 top-full z-20 mt-2 w-56 rounded-2xl border-2 px-3 py-2',
  'text-sm font-bold'
].join(' ')

const Dot = () => (
  <span
    aria-hidden='true'
    className='absolute -right-1 -top-1 h-3 w-3 rounded-full border-2'
    style={{ background: 'var(--bubble-trouble)', borderColor: 'var(--paper)' }}
  />
)

// Each key has a small word under it, like the goal ticks, so a bare number says what it counts.
// The words are for the eye: every key's own label says it in full.
const KEY_WORD_CLASS = 'text-[10px] font-extrabold leading-none'

const Labeled = ({ word, pop = false, children }) => (
  <span className={`flex flex-col items-center gap-0.5 ${ pop ? 'animate-arrive' : '' }`}>
    <span className='flex h-12 items-center'>{children}</span>
    <span aria-hidden='true' className={KEY_WORD_CLASS} style={{ color: 'var(--ink-soft)' }}>
      {word}
    </span>
  </span>
)

// Tapping the flame says what it counts. The line goes away by itself.
const Flame = ({ flame }) => {
  const [line, setLine] = useState(null)

  useEffect(() => {
    if (!line) return

    const timer = window.setTimeout(() => setLine(null), LINE_MS)

    return () => window.clearTimeout(timer)
  }, [line])

  return (
    <span className='relative'>
      <button
        type='button'
        className={`${ KEY_CLASS } tabular-nums`}
        aria-label={`Day flame: ${ plural(flame.days, 'day') }. ${ flameLineOf(flame) }`}
        onClick={() => setLine(line ? null : flameLineOf(flame))}
      >
        <FlameIcon state={flame.litToday ? 'lit' : 'resting'} px={3} />
        {flame.days}
      </button>
      {line && (
        <span
          role='status'
          className={LINE_CLASS}
          style={{ background: 'var(--paper)', borderColor: 'var(--edge)' }}
        >
          {line}
        </span>
      )}
    </span>
  )
}

/**
 * The sample's day by the title: "Day 2". Nothing for a real wallet. Its "Skip to tomorrow" sits
 * at the foot of the daily strip, after the Next button in the tab order.
 * @param {{ sample: { day: number, nextDay: () => void }|null }} props
 */
export const SampleClock = ({ sample }) => hasClock(sample) && (
  <span className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>
    Day {sample.day}
  </span>
)

const SKIP_CLASS = 'text-xs font-extrabold underline underline-offset-2'

const SKIP_ROW_CLASS = [
  'flex flex-wrap items-center justify-end gap-x-3 gap-y-1 border-t-2 border-dashed px-1 pt-2',
  'text-xs font-extrabold'
].join(' ')

const SKIP_ROW_STYLE = { borderColor: 'var(--line)', color: 'var(--ink-soft)' }

const isAre = (count) => (count === 1 ? 'is' : 'are')

/**
 * "Skip to tomorrow" in the sample: small, at the foot of the daily strip and named as a sample
 * tool, so it is not taken for the Next button. With goals still open it asks once first. After
 * the new day starts, focus goes to the Next button, so a keyboard never lands back here and
 * skips another day by mistake.
 * @param {{ sample: Object|null, openGoals: number, onDay: () => void }} props openGoals: today's
 *   goals not done yet; onDay: once the new day started
 */
export const NextDayButton = ({ sample, openGoals, onDay }) => {
  const [asking, setAsking] = useState(false)
  if (!hasClock(sample)) return null

  const nextDay = () => {
    setAsking(false)
    sample.nextDay()
    onDay()
  }

  const tapSkip = () => (openGoals > 0 ? setAsking(true) : nextDay())

  return (
    <div className={SKIP_ROW_CLASS} style={SKIP_ROW_STYLE}>
      {asking
        ? (
          <>
            <span role='status' style={{ color: 'var(--ink)' }}>
              Skip today? {plural(openGoals, 'goal')} {isAre(openGoals)} still open.
            </span>
            <button type='button' className={SKIP_CLASS} onClick={nextDay}>Skip</button>
            <button type='button' className={SKIP_CLASS} onClick={() => setAsking(false)}>
              Stay
            </button>
          </>
        )
        : (
          <>
            <span>Sample tool</span>
            <button type='button' className={SKIP_CLASS} onClick={tapSkip}>
              Skip to tomorrow
            </button>
          </>
        )}
    </div>
  )
}

// Every part shown, for a caller that does not stage them (see useShown).
const ALL_SHOWN = { isShown: () => true, isNew: () => false }

/**
 * The keys arrive as they first mean something (useShown): School from the start, Treats and
 * Shop from the first treat earned, Flame from the first goal.
 * @param {{ game: Object, shown?: { isShown: Function, isNew: Function }, shopNew?: boolean,
 *   onSchool: () => void, onBasket?: (() => void)|null, onShop?: () => void }} props shopNew: a
 *   thing to buy not seen in the shop yet (useShopSeen), for the Shop key's dot; onBasket: the
 *   Basket key, next to School, when a pet here can eat
 */
export const PlayBar = (props) => {
  const { game, shown = ALL_SHOWN, shopNew = false, onSchool, onBasket = null, onShop } = props
  if (!game.ready) return null

  const learnOpen = game.goals && 'learn' in game.goals && !game.goals.learn
  const { isShown, isNew } = shown

  return (
    <div className='flex w-full flex-wrap items-start gap-x-1.5 gap-y-2 sm:w-auto sm:gap-2'>
      {isShown('treats') && (
        <Labeled word='Treats' pop={isNew('treats')}>
          <TreatCounter treats={game.treats} />
        </Labeled>
      )}
      {game.flame && isShown('goals') && (
        <Labeled word='Flame' pop={isNew('goals')}>
          <Flame flame={game.flame} />
        </Labeled>
      )}
      {game.school && (
        <Labeled word='School'>
          <button type='button' aria-label='School' className={KEY_CLASS} onClick={onSchool}>
            <LearnIcon px={3} />
            {learnOpen && <Dot />}
          </button>
        </Labeled>
      )}
      {onBasket && (
        <Labeled word='Basket'>
          <button type='button' aria-label='Basket' className={KEY_CLASS} onClick={onBasket}>
            <BasketIcon px={3} />
          </button>
        </Labeled>
      )}
      {onShop && game.things && isShown('treats') && (
        <Labeled word='Shop' pop={isNew('treats')}>
          <button type='button' aria-label='Shop' className={KEY_CLASS} onClick={onShop}>
            <ShopIcon size={24} title={null} />
            {shopNew && <Dot />}
          </button>
        </Labeled>
      )}
    </div>
  )
}
