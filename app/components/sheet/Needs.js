'use client'

import { Food } from '@/app/components/pet/props/Food'
import { fedLineOf } from '@/app/components/sheet/mealWords'
import { daysTogetherText } from '@/app/components/sheet/playWords'
import { BOND_GAINS } from '@/app/lib/pet/care'
import { NEED_THANKS } from '@/app/lib/words'

// Without a wallet there is nothing to burn, so the ghost's farewell is only a goodbye. "Lay to
// rest" is kept for the real burn, so nobody thinks a tap here burned anything.
const JUST_GOODBYE = 'I didn\'t make it. Will you say goodbye?'

const promptOf = (need, canLayToRest) => {
  const goodbyeOnly = need.kind === 'farewell' && !canLayToRest

  return goodbyeOnly ? JUST_GOODBYE : need.prompt
}

// A planned meal also shows the plain reason the engine gave, under the bubble, with the
// both-sides line (`need.sides`): the pet says how it feels, never what to do.
const REASON_NEEDS = ['meal', 'skip']

const BUBBLE_CLASS = 'relative flex flex-col gap-3 rounded-3xl border-[2.5px] px-4 pb-4 pt-3'

const TAIL_CLASS = 'absolute -top-[9px] left-9 h-4 w-4 rotate-45 border-l-[2.5px] border-t-[2.5px]'

const Bubble = ({ children }) => (
  <div
    className={BUBBLE_CLASS}
    style={{ background: 'var(--ask-bg)', borderColor: 'var(--ask-edge)', color: 'var(--ask-ink)' }}
  >
    <span
      aria-hidden='true'
      className={TAIL_CLASS}
      style={{ background: 'var(--ask-bg)', borderColor: 'var(--ask-edge)' }}
    />
    {children}
  </div>
)


// The pet's one current need, in its own words, with one main button.
const Ask = ({ need, ask, symbol, reason, canLayToRest, onAct, onAnyway }) => (
  <Bubble>
    <p className='text-xs font-extrabold uppercase tracking-wide opacity-60'>
      {symbol} says
    </p>
    <p className='font-display -mt-2 text-xl font-bold leading-snug'>
      {promptOf(need, canLayToRest)}
    </p>
    {REASON_NEEDS.includes(need.kind) && reason && (
      <p className='-mt-1 text-sm font-bold opacity-70'>
        {reason}
        {need.sides && ` ${ need.sides }`}
      </p>
    )}
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
      <button type='button' className='toy-button toy-button-primary' onClick={onAct}>
        {ask.label}
      </button>
      {need.kind === 'skip' && (
        <button type='button' className='toy-link text-sm' onClick={onAnyway}>
          Feed anyway
        </button>
      )}
    </div>
  </Bubble>
)

// Nothing to ask for: a calm line, no button.
const Calm = ({ line }) => (
  <p
    className='rounded-3xl border-2 border-dashed px-4 py-3 text-sm font-bold'
    style={{ borderColor: 'var(--line)', color: 'var(--ink-soft)' }}
  >
    {line}
  </p>
)

const LITTLE_HEARTS = [
  { right: '12%', delay: '0ms' },
  { right: '6%', delay: '150ms' },
  { right: '18%', delay: '300ms' }
]

// Small hearts rise from the thank-you, so the reaction shows even when the pet is scrolled away.
const LittleHearts = () => (
  <span aria-hidden='true' className='pointer-events-none absolute inset-0'>
    {LITTLE_HEARTS.map((heart) => (
      <span
        key={heart.right}
        className='animate-rise absolute bottom-2 text-lg leading-none'
        style={{ right: heart.right, animationDelay: heart.delay, color: 'var(--heart)' }}
      >
        ♥
      </span>
    ))}
  </span>
)

const gainOf = (kinds) => kinds.reduce((sum, kind) => sum + (BOND_GAINS[kind] ?? 0), 0)

const togetherWords = (record) => `${ daysTogetherText(record?.daysTogether ?? 0) }.`

// The bond the answer gave: the game's own number when it says, else the care gains. Nothing
// when it gave none: a need answered is care, not a reward.
const bondText = ({ kinds, bond }) => {
  const gain = bond ?? gainOf(kinds)
  if (kinds.length === 0 || !(gain > 0)) return ''

  return ` +${ gain } bond.`
}

const headOf = (moment) => {
  if (moment.head) return moment.head
  if (moment.fed) return fedLineOf(moment.fed)

  return NEED_THANKS[moment.kinds[0]] ?? NEED_THANKS.greet
}

// The thank-you after answering a need or feeding: what happened, the bond, the days together.
const Thanks = ({ moment, record, species }) => (
  <div
    role='status'
    className='animate-fade relative flex items-center gap-3 rounded-2xl border-2 px-3 py-2'
    style={{ borderColor: 'var(--good)', background: 'var(--good-soft)', color: 'var(--ink)' }}
  >
    {moment.fed && <Food species={species} size={36} className='shrink-0' />}
    <p className='text-sm font-bold'>
      <span className='font-extrabold' style={{ color: 'var(--good)' }}>
        {headOf(moment)}{bondText(moment)}
      </span>
      {moment.kinds.length > 0 && ` ${ togetherWords(record) }`}
    </p>
    <LittleHearts />
  </div>
)

/**
 * The pet's one current need as a speech bubble with one main button, or a calm line when it
 * needs nothing. `moment` is the last thing done for it, for the thank-you. `calmLine` null
 * leaves the calm line out, when the sheet shows another ask in its place.
 */
export const Needs = ({
  need,
  ask,
  record,
  moment,
  symbol,
  species,
  reason,
  calmLine,
  canLayToRest = false,
  onAct,
  onAnyway
}) => {
  if (!need && !calmLine && !moment) return null

  return (
    <section className='flex flex-col gap-3 px-5' aria-label='What it wants'>
      {need && (
        <Ask
          need={need}
          ask={ask}
          symbol={symbol}
          reason={reason}
          canLayToRest={canLayToRest}
          onAct={onAct}
          onAnyway={onAnyway}
        />
      )}
      {!need && calmLine && <Calm line={calmLine} />}
      {moment && <Thanks key={moment.key} moment={moment} record={record} species={species} />}
    </section>
  )
}
