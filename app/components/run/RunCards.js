import { useRef } from 'react'
import { TREAT } from '@/app/components/pet/sprites'
import { SpriteIcon } from '@/app/components/run/SpriteIcon'
import { JUMP_PIP_LEGEND, JUMP_PIP_ROWS } from '@/app/components/run/sprites'
import { useFocusTrap } from '@/app/components/shell/useFocusTrap'
import { PixelArt } from '@/app/components/world/PixelArt'
import { PHYSICS } from '@/app/lib/run/physics'

// The cards over the walk: ready, paused and the end. Short words, big buttons.

/**
 * The star biscuit treat at `px` screen pixels per pixel, faded for one not got.
 * @param {{ px?: number, faded?: boolean }} props
 */
export const RunTreatIcon = ({ px = 3, faded = false }) => (
  <SpriteIcon rows={TREAT} px={px} faded={faded} />
)

const CARD_CLASS = 'toy-card animate-fade flex w-full max-w-xs flex-col items-center gap-3 p-5'

// pt-32 clears the header and the chart strip under it, with a little air. On a short screen
// the card scrolls here, not the whole walk.
const PLACE_CLASS = 'absolute inset-0 z-20 flex items-start justify-center overflow-y-auto p-4 pt-32'

// Keep the runner in view before and during play. Centre the result once the walk ends.
// Keyboard focus stays in the card until it goes.
const Card = ({ children, label, centered = false }) => {
  const place = centered ? PLACE_CLASS : `${ PLACE_CLASS } @2xl:justify-end @2xl:pr-16`
  const box = useRef(null)
  useFocusTrap(box)

  return (
    <div className={place}>
      <div
        ref={box}
        className={`${ CARD_CLASS } text-center`}
        role='dialog'
        aria-modal='true'
        aria-label={label}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  )
}

const stopPress = (event) => event.stopPropagation()

export const READY_LINES = {
  jump: 'Tap to jump. Hold to jump higher.',
  jumps: 'Jumps refill when you stop tapping.',
  treats: 'Find the 4 treats.',
  question: 'Watch the line. One question at the end.',
  noChart: 'No chart today. One question at the end.',
  noQuestion: 'No chart today, so no question.'
}

// The last line fits the walk: a walk with no chart has no line to watch, and one with no price
// at all asks nothing.
const questionLineOf = (question) => {
  if (!question) return READY_LINES.noQuestion

  return question.dashed ? READY_LINES.noChart : READY_LINES.question
}

const DOTS = Array.from({ length: 3 }, (_, index) => index)

// The three jump stars the pet carries over its head.
const JumpDots = () => (
  <span className='flex shrink-0' aria-hidden='true'>
    {DOTS.map((index) => (
      <PixelArt key={index} rows={JUMP_PIP_ROWS} legend={JUMP_PIP_LEGEND} px={2} />
    ))}
  </span>
)

/**
 * Four short lines, and the rest is learned by playing: the first hole and the first spring
 * carry a one word hint on the level. The jumps line goes with the stars over the pet's head. The
 * last line says whether a question is coming, so the player reads the price line on the way.
 * @param {{ name: string, question: Object|null, calm: boolean, onStart: Function,
 *   onStroll: Function }} props `question` from questionOf. `calm` (reduced motion) puts "Just
 *   stroll" first
 */
export const ReadyCard = ({ name, question, calm, onStart, onStroll }) => {
  const start = (
    <button
      key='start'
      type='button'
      className={`toy-button w-full ${ calm ? '' : 'toy-button-primary' }`}
      onPointerDown={stopPress}
      onClick={onStart}
    >
      Start
    </button>
  )

  const stroll = (
    <button
      key='stroll'
      type='button'
      className={`toy-button w-full ${ calm ? 'toy-button-primary' : '' }`}
      onPointerDown={stopPress}
      onClick={onStroll}
    >
      Just stroll
    </button>
  )

  return (
    <Card label='Ready for a walk'>
      <p className='font-display text-xl font-bold leading-tight'>Walk {name}</p>
      <p className='text-base font-extrabold'>{READY_LINES.jump}</p>
      <p
        className='-mt-2 flex items-center gap-1.5 text-sm font-bold'
        style={{ color: 'var(--ink-soft)' }}
      >
        <JumpDots />
        {READY_LINES.jumps}
      </p>
      <p
        className='-mt-2 flex items-center gap-1.5 text-sm font-bold'
        style={{ color: 'var(--ink-soft)' }}
      >
        <SpriteIcon rows={TREAT} px={2} />
        {READY_LINES.treats}
      </p>
      <p className='text-sm font-extrabold' style={{ color: 'var(--accent)' }}>
        {questionLineOf(question)}
      </p>
      <div className='flex w-full flex-col gap-2'>
        {calm ? [stroll, start] : [start, stroll]}
      </div>
    </Card>
  )
}

export const PausedCard = ({ onResume }) => (
  <Card label='Paused'>
    <p className='font-display text-xl font-bold'>Paused</p>
    <button type='button' className='toy-button toy-button-primary w-full' onClick={onResume}>
      Go on
    </button>
  </Card>
)

// A walk beats the best one with more treats, or as many and a longer streak.
const isNewBest = ({ treats, streak }, best) => {
  if (treats !== best.treats) return treats > best.treats

  return streak > best.streak
}

const isSameWalk = ({ treats, streak }, best) => treats === best.treats && streak === best.streak

const bestLineOf = (walk, best) => {
  if (!best || isSameWalk(walk, best)) return null
  if (isNewBest(walk, best)) return 'New best!'

  const treats = `${ best.treats } ${ best.treats === 1 ? 'treat' : 'treats' }`

  return `Best: ${ treats }, streak x${ best.streak }`
}

// A walk pays the treats grabbed, so a walk with none pays none and gets a tip instead.
const payoutWordsOf = (payout) => `+${ payout } ${ payout === 1 ? 'treat' : 'treats' }`

const NO_TREATS_TIP = 'Treats sit up high. Hold to jump higher, and try the springs.'

const titleOf = ({ stroll, perfect }) => {
  if (stroll) return 'A calm stroll'

  return perfect ? 'Perfect walk!' : 'Walk done!'
}

// The 4 treats on the level, filled for each one got, and apart from them the streak bonus: one
// more treat for a streak of 25 crumbs.
const LEVEL_TREATS = 4
const { STREAK_BONUS } = PHYSICS
const BONUS_GOT = { border: '2px solid var(--watch)', color: 'var(--watch)' }
const BONUS_MISSED = { border: '2px dashed var(--line)', color: 'var(--muted)' }

const treatRowLabelOf = (real, streakBonus) => {
  const bonus = streakBonus > 0 ? ', and the streak bonus' : ''

  return `${ real } of ${ LEVEL_TREATS } treats${ bonus }`
}

// One pill for the streak: the walk's longest against the 25 that pay a treat, or the treat it
// paid. One number each, so "x25" never sits next to a different streak.
const streakWordsOf = (streak, streakBonus) => {
  return streakBonus > 0
    ? `Streak of ${ STREAK_BONUS }: +1`
    : `Longest streak x${ streak } of ${ STREAK_BONUS }`
}

const TreatRow = ({ real, streakBonus, streak }) => (
  <div
    className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1'
    aria-label={treatRowLabelOf(real, streakBonus)}
  >
    <p className='flex items-center gap-1'>
      {Array.from({ length: LEVEL_TREATS }, (_, index) => (
        <RunTreatIcon key={index} px={3} faded={index >= real} />
      ))}
    </p>
    <p
      className='flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-black'
      style={streakBonus > 0 ? BONUS_GOT : BONUS_MISSED}
    >
      <RunTreatIcon px={2} faded={streakBonus === 0} />
      {streakWordsOf(streak, streakBonus)}
    </p>
  </div>
)

const Pill = ({ children, tone }) => (
  <span
    className='animate-grow rounded-xl px-3 py-1 text-base font-black'
    style={{ background: `var(--${ tone }-soft)`, color: `var(--${ tone })` }}
  >
    {children}
  </span>
)

// The question's drawing, in its own units: the day's line with a spot to tap at the start, the
// middle and the end. A flat day's drawing is lower, with its answers to tap below it.
const DRAW_WIDTH = 240
const DRAW_PAD = 16
const SPOT_SIZE = 34

const DRAW_HEIGHTS = {
  spots: 84,
  choices: 44
}

const drawXOf = (p) => DRAW_PAD + p * (DRAW_WIDTH - DRAW_PAD * 2)
const drawYOf = (v, height) => DRAW_PAD + (1 - v) * (height - DRAW_PAD * 2)

const spotStyleOf = ({ key, answer, chosen }) => {
  if (chosen === null) return { background: 'var(--paper)', borderColor: 'var(--ink)' }
  if (key === answer) return { background: 'var(--good)', borderColor: 'var(--good)' }
  if (key === chosen) return { background: 'var(--bad-soft)', borderColor: 'var(--bad)' }

  return { background: 'var(--paper)', borderColor: 'var(--line)' }
}

const choiceStyleOf = ({ key, answer, chosen }) => {
  if (chosen === null) return { background: 'var(--paper)', borderColor: 'var(--ink)' }
  if (key === answer) return { background: 'var(--good-soft)', borderColor: 'var(--good)' }
  if (key === chosen) return { background: 'var(--bad-soft)', borderColor: 'var(--bad)' }

  return { background: 'var(--paper)', borderColor: 'var(--line)', color: 'var(--ink-soft)' }
}

const answerLineOf = ({ answer, chosen, why }) => {
  return chosen === answer ? `Right! ${ why }` : `Not quite. ${ why }`
}

const Spots = ({ spots, answer, chosen, height, onPick }) => spots.map((spot) => (
  <button
    key={spot.key}
    type='button'
    aria-label={spot.price ? `${ spot.label }, ${ spot.price }` : spot.label}
    aria-pressed={chosen === spot.key}
    className='absolute flex items-center justify-center rounded-full'
    style={{
      left: drawXOf(spot.p) - SPOT_SIZE / 2,
      top: drawYOf(spot.v, height) - SPOT_SIZE / 2,
      width: SPOT_SIZE,
      height: SPOT_SIZE
    }}
    onClick={onPick ? () => onPick(spot.key) : undefined}
  >
    <span
      className='block h-5 w-5 rounded-full border-[3px]'
      style={spotStyleOf({ key: spot.key, answer, chosen })}
    />
  </button>
))

// Under the drawing, each spot's name and price under it: the first one from the left edge, the
// last one to the right edge, so neither runs out of the box, and a middle one centred. A middle
// one close to an end ("Start" and "Evening") would run into its name, so it drops a row.
const LABEL_ROW = 30
const LABEL_GAP = 6

// A label's width in the drawing's units, on the wide side: text-xs extrabold is under 7.5 a
// letter.
const LETTER = 7.5

const alignOf = (index, count) => {
  if (index === 0) return 'left'

  return index === count - 1 ? 'right' : 'center'
}

// Where a label sits along the drawing: its left and right, from its spot and its alignment.
const labelSpanOf = (spot, index, count) => {
  const x = drawXOf(spot.p)
  const width = Math.max(spot.label.length, spot.price?.length ?? 0) * LETTER
  const align = alignOf(index, count)

  if (align === 'left') return { from: x - SPOT_SIZE / 2, to: x - SPOT_SIZE / 2 + width }
  if (align === 'right') return { from: x + SPOT_SIZE / 2 - width, to: x + SPOT_SIZE / 2 }

  return { from: x - width / 2, to: x + width / 2 }
}

const ALIGN_ITEMS = { left: 'flex-start', center: 'center', right: 'flex-end' }

const isOverlap = (a, b) => a.from < b.to + LABEL_GAP && b.from < a.to + LABEL_GAP

// Each label's row: the ends on the first, a middle one on the second if it would touch an end.
const labelRowsOf = (spots) => {
  const spans = spots.map((spot, index) => labelSpanOf(spot, index, spots.length))
  const ends = [spans[0], spans.at(-1)]

  return spans.map((span, index) => {
    const isMiddle = index > 0 && index < spans.length - 1

    return isMiddle && ends.some((end) => isOverlap(span, end)) ? 1 : 0
  })
}

const labelStyleOf = (spot, index, count, row) => {
  const align = alignOf(index, count)
  const x = drawXOf(spot.p)
  const at = { left: x - SPOT_SIZE / 2, center: x, right: DRAW_WIDTH - x - SPOT_SIZE / 2 }
  const shift = align === 'center' ? 'translateX(-50%)' : undefined
  const side = align === 'right' ? 'right' : 'left'

  return { position: 'absolute', top: row * LABEL_ROW, [side]: at[align], transform: shift }
}

const SpotLabels = ({ spots }) => {
  const rows = labelRowsOf(spots)
  const height = (Math.max(...rows) + 1) * LABEL_ROW

  return (
    <div className='relative mx-auto' style={{ width: DRAW_WIDTH, height }} aria-hidden='true'>
      {spots.map((spot, index) => (
        <span
          key={spot.key}
          className='flex flex-col whitespace-nowrap text-xs font-extrabold leading-none'
          style={{
            ...labelStyleOf(spot, index, spots.length, rows[index]),
            alignItems: ALIGN_ITEMS[alignOf(index, spots.length)],
            color: 'var(--ink-soft)'
          }}
        >
          <span>{spot.label}</span>
          {spot.price && <span className='mt-0.5 tabular-nums'>{spot.price}</span>}
        </span>
      ))}
    </div>
  )
}

const Choices = ({ choices, answer, chosen, onPick }) => (
  <div className='flex w-full flex-col gap-1.5'>
    {choices.map((choice) => (
      <button
        key={choice.key}
        type='button'
        aria-pressed={chosen === choice.key}
        className='w-full rounded-lg border-2 px-2 py-1.5 text-left text-sm font-bold leading-snug'
        style={choiceStyleOf({ key: choice.key, answer, chosen })}
        onClick={onPick ? () => onPick(choice.key) : undefined}
      >
        {choice.label}
      </button>
    ))}
  </div>
)

// One tap answers: the spots and choices take no more after that, nor before the card is armed.
const QuestionBox = ({ question, chosen, armed, answerPayout, onAnswer }) => {
  const { kind, prompt, why, spots, choices, answer, line, dashed = false } = question
  const height = DRAW_HEIGHTS[kind]
  const points = line.map(({ p, v }) => `${ drawXOf(p) },${ drawYOf(v, height) }`).join(' ')
  const onPick = armed && chosen === null ? onAnswer : null

  return (
    <div
      className='w-full rounded-xl px-3 py-2'
      style={{ background: 'var(--paper)', border: '2px solid var(--edge)' }}
    >
      <p className='text-sm font-extrabold leading-snug'>{prompt}</p>
      <div className='relative mx-auto' style={{ width: DRAW_WIDTH, height }}>
        <svg
          width={DRAW_WIDTH}
          height={height}
          viewBox={`0 0 ${ DRAW_WIDTH } ${ height }`}
          aria-hidden='true'
        >
          <polyline
            points={points}
            fill='none'
            stroke='var(--ink-soft)'
            strokeWidth='2.5'
            strokeLinejoin='round'
            strokeDasharray={dashed ? '6 6' : undefined}
          />
          {dashed && line.map(({ p, v }) => (
            <circle key={p} cx={drawXOf(p)} cy={drawYOf(v, height)} r='4' fill='var(--ink-soft)' />
          ))}
        </svg>
        {spots && (
          <Spots spots={spots} answer={answer} chosen={chosen} height={height} onPick={onPick} />
        )}
      </div>
      {spots && <SpotLabels spots={spots} />}
      {choices && <Choices choices={choices} answer={answer} chosen={chosen} onPick={onPick} />}
      {chosen !== null && (
        <p
          className='animate-fade mt-1 text-sm font-extrabold leading-snug'
          style={{ color: chosen === answer ? 'var(--good)' : 'var(--ink-soft)' }}
          role='status'
        >
          {answerLineOf({ answer, chosen, why })}
          {answerPayout > 0 && <span className='block'>+{answerPayout} treat</span>}
        </p>
      )}
    </div>
  )
}

// The Done button fills up while the card arms, instead of looking switched off.
const FILL_STYLE = {
  background: 'var(--paper)',
  opacity: 0.55,
  transformOrigin: 'right center'
}

/**
 * @param {{ treats: number, streakBonus?: number, streak: number, perfect: boolean,
 *   stroll: boolean, fact: string|null, crash: boolean,
 *   best?: { streak: number, treats: number }|null, payout?: number, bond?: number,
 *   armed: boolean, armMs: number, onClose: Function, doneRef: Object, tip?: string|null,
 *   question?: Object|null, chosen?: string|null, answerPayout?: number,
 *   onAnswer?: Function }} props
 *   `treats` counts the streak bonus too, and `streakBonus` (0 or 1) says if one was it. `tip`
 *   is said on a walk with no treat (noTreatTipOf in lib/run/tips). `question` (questionOf in
 *   lib/run/question) is asked in place of `fact`, the one thing the day taught; `chosen` is the
 *   spot or answer tapped and `answerPayout` what the rules paid for it. `armed` is false for
 *   `armMs` after the card shows, so a press still going from the walk does not close it or
 *   answer
 */
export const EndCard = (props) => {
  const { treats, streakBonus = 0, streak, perfect, stroll, fact, crash, best } = props
  const { payout, bond, armed, armMs, onClose, doneRef, tip = null } = props
  const { question = null, chosen = null, answerPayout = 0, onAnswer } = props
  const bestLine = stroll ? null : bestLineOf({ treats, streak }, best)
  const asking = question !== null && chosen === null

  // A walk with no treats pays nothing at all, so its card shows the tip and no pills.
  const grabbed = !stroll && treats > 0
  const paid = grabbed && Number.isFinite(payout) && payout > 0
  const bonded = grabbed && Number.isFinite(bond) && bond > 0

  return (
    <Card label='Walk done' centered>
      <p
        className={`font-display text-xl font-bold ${ perfect ? 'animate-grow' : '' }`}
        style={perfect ? { color: 'var(--watch)' } : undefined}
      >
        {titleOf({ stroll, perfect })}
      </p>
      {question && (
        <QuestionBox
          question={question}
          chosen={chosen}
          armed={armed}
          answerPayout={answerPayout}
          onAnswer={onAnswer}
        />
      )}
      {!question && fact && (
        <p
          className='w-full rounded-xl px-3 py-2 text-sm font-extrabold leading-snug'
          style={{ background: 'var(--paper)', border: '2px solid var(--edge)' }}
        >
          {fact}
          {crash && <span className='block' style={{ color: 'var(--bad)' }}>A crash, not a dip.</span>}
        </p>
      )}
      {!stroll && (
        <TreatRow real={treats - streakBonus} streakBonus={streakBonus} streak={streak} />
      )}
      {bestLine && (
        <p className='text-sm font-extrabold' style={{ color: 'var(--ink-soft)' }}>{bestLine}</p>
      )}
      {!stroll && treats === 0 && (
        <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          {tip ?? NO_TREATS_TIP}
        </p>
      )}
      {(paid || bonded) && (
        <p className='flex flex-wrap justify-center gap-2'>
          {paid && <Pill tone='good'>{payoutWordsOf(payout)}</Pill>}
          {bonded && <Pill tone='accent'>+{bond} bond</Pill>}
        </p>
      )}
      {asking
        ? <p className='text-sm font-extrabold'>{ANSWER_FIRST[question.kind]}</p>
        : <DoneButton armed={armed} armMs={armMs} onClose={onClose} doneRef={doneRef} />}
    </Card>
  )
}

// The question comes before Done: the treats are paid either way, the answer just comes first.
const ANSWER_FIRST = {
  spots: 'Tap a spot to answer, then Done.',
  choices: 'Pick an answer, then Done.'
}

const DoneButton = ({ armed, armMs, onClose, doneRef }) => (
  <button
    ref={doneRef}
    type='button'
    className='toy-button toy-button-primary relative w-full overflow-hidden'
    aria-disabled={!armed}
    onClick={armed ? onClose : undefined}
  >
    {!armed && (
      <span
        className='lt-run-fill absolute inset-0'
        style={{ ...FILL_STYLE, animationDuration: `${ armMs }ms` }}
        aria-hidden='true'
      />
    )}
    <span className='relative'>Done</span>
  </button>
)
