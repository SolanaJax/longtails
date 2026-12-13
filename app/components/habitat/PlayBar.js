'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { TreatCounter } from '@/app/components/habitat/TreatCounter'
import { ShopIcon } from '@/app/components/pet/Icons'
import { flameLineOf } from '@/app/components/school/schoolWords'
import { BasketIcon, CupIcon, FlameIcon, LearnIcon } from '@/app/components/sheet/DockIcons'
import { prizeLine } from '@/app/lib/game/flame'
import { plural } from '@/app/lib/format'

const LINE_MS = 3500

const hasClock = (sample) => typeof sample?.nextDay === 'function'

const KEY_CLASS = 'toy-button relative text-[15px] sm:text-base'

const LINE_CLASS = [
  'animate-arrive flame-hint absolute left-0 bottom-full z-20 mb-2 w-56 rounded-2xl',
  'border-2 px-3 py-2 text-sm font-bold'
].join(' ')

const Dot = () => (
  <span
    aria-hidden='true'
    className='absolute right-1 top-1 h-3 w-3 rounded-full border-2'
    style={{ background: 'var(--bubble-trouble)', borderColor: 'var(--paper)' }}
  />
)

// Each key has a small word under it, like the goal ticks, so a bare number says what it counts.
// The words are for the eye: every key's own label says it in full.
const KEY_WORD_CLASS = 'text-xs font-extrabold leading-none'

const Labeled = ({ word, pop = false, children }) => (
  <span
    data-key={word}
    className={`flex flex-col items-center gap-0.5 ${ pop ? 'animate-arrive' : '' }`}
  >
    <span className='flex h-12 items-center'>{children}</span>
    <span aria-hidden='true' className={KEY_WORD_CLASS}>
      {word}
    </span>
  </span>
)

// Tapping the flame says what it counts. The line goes away by itself.
const Flame = ({ flame }) => {
  const [line, setLine] = useState(null)
  const next = flame.next ? ` Day ${ flame.next } · ${ prizeLine(flame.next) }` : ''
  const hint = flameLineOf(flame) + next

  useEffect(() => {
    if (!line) return

    const timer = window.setTimeout(() => setLine(null), LINE_MS)

    return () => window.clearTimeout(timer)
  }, [line])

  return (
    <>
      <button
        type='button'
        className={`${ KEY_CLASS } flame-key tabular-nums`}
        aria-label={`Day flame: ${ plural(flame.days, 'day') }. ${ hint }`}
        onClick={() => setLine(line ? null : hint)}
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
    </>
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
  'sample-skip flex flex-wrap items-center justify-end gap-x-3 gap-y-1',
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
  const skip = useRef(null)
  if (!hasClock(sample)) return null

  const nextDay = () => {
    setAsking(false)
    sample.nextDay()
    onDay()
  }

  const stay = () => {
    skip.current.focus({ preventScroll: true })
    setAsking(false)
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
            <button type='button' ref={skip} className={SKIP_CLASS} onClick={nextDay}>
              Skip
            </button>
            <button type='button' className={SKIP_CLASS} onClick={stay}>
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
 *   trophy?: Object, onAchievements?: () => void,
 *   onSchool: () => void, onBasket?: (() => void)|null, onShop?: () => void }} props shopNew: a
 *   thing to buy not seen in the shop yet (useShopSeen), for the Shop key's dot; onBasket: the
 *   Basket key, next to School, when a pet here can eat
 */
export const PlayBar = (props) => {
  const {
    game, shown = ALL_SHOWN, shopNew = false, onSchool, onBasket = null, onShop,
    onAchievements, trophy
  } = props

  const countId = useId()
  if (!game.ready) return null

  const learnOpen = game.goals && 'learn' in game.goals && !game.goals.learn
  const { isShown, isNew } = shown
  const earned = game.badges?.filter((badge) => badge.earned).length

  return (
    <div className='play-keys relative flex w-full flex-wrap items-start sm:w-auto'>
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
          <button
            type='button'
            aria-label='School'
            className={KEY_CLASS}
            data-compact
            onClick={onSchool}
          >
            <LearnIcon px={3} />
            {learnOpen && <Dot />}
          </button>
        </Labeled>
      )}
      {onBasket && (
        <Labeled word='Basket'>
          <button
            type='button'
            aria-label='Basket'
            className={KEY_CLASS}
            data-compact
            onClick={onBasket}
          >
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
      {onAchievements && game.badges?.length > 0 && (
        <Labeled word='Achievements'>
          <button
            type='button'
            aria-label='Achievements'
            aria-describedby={countId}
            className={`${ KEY_CLASS } trophy-key`}
            ref={trophy}
            onClick={onAchievements}
          >
            <CupIcon px={2} />
            <span id={countId}>{earned}/{game.badges.length}</span>
          </button>
        </Labeled>
      )}
    </div>
  )
}
