'use client'

import { useEffect, useRef, useState } from 'react'
import { Pet } from '@/app/components/pet/Pet'
import {
  guessValueText,
  orderKeyPositionOf,
  sliderRangeOf
} from '@/app/components/school/schoolWords'
import { mintsInOrder, orderOf } from '@/app/lib/school/makers'
import { TRUE_FALSE } from '@/app/lib/school/words'

// The six ways to answer a question. Each one calls `onAnswer(response)` once. After that it
// shows what was right: the tapped option green or soft red, and the right one marked.

const OPTION_CLASS = [
  'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-[2.5px] px-4 py-3',
  'text-lg font-extrabold active:translate-y-[2px]'
].join(' ')

const PLAIN = { borderColor: 'var(--edge)', background: 'var(--paper)', color: 'var(--ink)' }
const RIGHT = { borderColor: 'var(--good)', background: 'var(--good-soft)', color: 'var(--ink)' }
const WRONG = { borderColor: 'var(--bad)', background: 'var(--bad-soft)', color: 'var(--ink)' }
const FADED = { ...PLAIN, opacity: 0.5 }

// How an option looks once answered: the right one green, the tapped wrong one red.
const lookOf = ({ value, response, answer, answered }) => {
  if (!answered) return PLAIN
  if (value === answer) return RIGHT
  if (value === response) return WRONG

  return FADED
}

const KeyHint = ({ index }) => (
  <span
    aria-hidden='true'
    className='hidden h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs sm:grid'
    style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
  >
    {index + 1}
  </span>
)

const Example = () => (
  <span
    className='chip border-2 !text-[11px]'
    style={{ borderColor: 'var(--line)', color: 'var(--muted)', background: 'var(--paper-2)' }}
  >
    example
  </span>
)

// A pet whose look would give the answer away: calm, well, awake and grown, with a "?". Its real
// look comes back with the answer, and that reveal is the lesson.
const neutralOf = (state) => ({
  ...state,
  stage: 'adult',
  mood: 'calm',
  vitals: [],
  conditions: [],
  health: 100,
  appetite: null,
  energy: 50
})

const MYSTERY_CLASS = [
  'absolute -right-1 -top-1 grid h-7 w-7 place-items-center rounded-full border-2',
  'font-display text-base font-bold'
].join(' ')

const MYSTERY_STYLE = {
  background: 'var(--paper)',
  borderColor: 'var(--edge)',
  color: 'var(--accent)'
}

// Pets on answer cards never take the tap: a tap on the pet would restart its art mid-click,
// and the browser then drops the click.
const PET_CLASS = 'pointer-events-none inline-block'

/**
 * A question's pet. While `hidden`, it shows nothing the answer could be read from. When it
 * stops hiding, its real look arrives. `hides`: the question hides its pet at first.
 * @param {{ state: Object, size: number, wear: string|null, hidden: boolean,
 *   hides?: boolean, teaching?: boolean, answer?: Object|null }} props
 */
export const QuestionPet = (props) => {
  const { state, size, wear, hidden, hides = false, teaching, answer } = props
  if (hidden) {
    return (
      <span className='pointer-events-none relative inline-block'>
        <Pet state={neutralOf(state)} size={size} wear={wear} />
        <span aria-hidden='true' className={MYSTERY_CLASS} style={MYSTERY_STYLE}>?</span>
      </span>
    )
  }

  // A stand-in teacher must never hint at an answer. Keep an actual reveal's face intact.
  const base = teaching ? neutralOf(state) : state
  const pleased = answer?.right && !hides
  const shown = pleased ? { ...base, mood: 'ecstatic', conditions: [] } : base

  return (
    <span key='real' className={hides ? `${ PET_CLASS } animate-arrive` : PET_CLASS}>
      <Pet state={shown} size={size} wear={wear} />
    </span>
  )
}

// Keep every pick and order choice in the portrait crop. A full-body sprite at 112 px
// gives the face fewer pixels, and the same question can have different spoken prompts.
const PICK_PET_SIZE = 84

// Keep the eyes visible on answer cards, including pets that come with glasses.
const portraitWear = (wear, state) => {
  const coversEyes = (item) => item === 'shades' || item === 'glasses'
  if ([wear].flat().some(coversEyes) || state.kind?.items?.some(coversEyes)) return 'none'

  return wear
}

// The number the player thinks with: two lines kept free on every card, so a row lines up.
const NOTE_CLASS = 'min-h-[2.5em] text-[15px] font-bold leading-tight'

const Note = ({ text }) => (
  <span className={NOTE_CLASS} style={{ color: 'var(--ink)' }}>{text}</span>
)

/**
 * Tap one of 2 or 3 pets. `stateOf(mint)` gives the pet to draw. An option's `note` shows under
 * its name.
 */
export const PickAnswer = ({ question, response, answered, stateOf, wearOf, onAnswer }) => {
  const size = answered ? 72 : PICK_PET_SIZE
  const noted = question.options.some((option) => option.note)

  return (
    <ul className='school-pick' aria-label='Pick one'>
      {question.options.map((option, index) => {
        const state = stateOf(option.mint)
        const look = lookOf({ value: option.mint, response, answer: question.answer, answered })

        return (
          <li key={option.mint}>
            <button
              type='button'
              disabled={answered}
              className={`${ OPTION_CLASS } h-full !min-h-0 flex-col !gap-1 !px-2 !py-2`}
              style={look}
              onClick={() => onAnswer(option.mint)}
            >
              {state && (
                <QuestionPet
                  state={state}
                  size={size}
                  wear={portraitWear(wearOf(option.mint), state)}
                  hidden={Boolean(question.hidePet) && !answered}
                  hides={Boolean(question.hidePet)}
                />
              )}
              <span className='flex items-center gap-2'>
                <KeyHint index={index} />
                {option.name}
              </span>
              {noted && <Note text={option.note} />}
              {option.example && <Example />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const PLACES = ['1st', '2nd', '3rd']

const PLACED = {
  borderColor: 'var(--accent)',
  background: 'var(--accent-soft)',
  color: 'var(--ink)'
}

const PLACE_CLASS = [
  'absolute left-1.5 top-1.5 grid h-8 min-w-8 place-items-center rounded-full border-2 px-1.5',
  'text-sm font-extrabold tabular-nums'
].join(' ')

const PLACE_STYLE = { background: 'var(--paper)', borderColor: 'var(--edge)', color: 'var(--ink)' }

const ORDER_CARD_CLASS = `${ OPTION_CLASS } relative h-full !min-h-0`

// The keys 1 to 3 place a pet or take it back, never while the player's "Leave?" check is up
// (`paused`). Enter is the "Lock in" button's own: it takes the focus once every pet has a
// place.
const useOrderKeys = ({ paused, onNumber }) => {
  const ref = useRef({ paused, onNumber })

  useEffect(() => {
    ref.current = { paused, onNumber }
  })

  useEffect(() => {
    const onKey = (event) => {
      const press = { key: event.key, count: PLACES.length, paused: ref.current.paused }
      const position = orderKeyPositionOf(press)
      if (position !== null) ref.current.onNumber(position)
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

// A pet's card in an order question. While answering: its place, when it has one. Once
// answered: its real place, green when the place given was that one, red with "You said 2nd"
// when not.
const orderCardOf = ({ mint, given, right, answered }) => {
  const saidIndex = given.indexOf(mint)
  const said = PLACES[saidIndex] ?? null
  const isPlaced = said !== null

  if (!answered) return { place: said, look: isPlaced ? PLACED : PLAIN, said: null, isPlaced }

  const isRight = saidIndex === right.indexOf(mint)

  return {
    place: PLACES[right.indexOf(mint)],
    look: isRight ? RIGHT : WRONG,
    said: isRight ? null : said,
    isPlaced: false
  }
}

const orderLabelOf = (option, card, answered) => {
  const about = option.note ? `${ option.name }, ${ option.note }` : option.name
  const result = card.said ? `${ card.place }, you said ${ card.said }` : card.place
  const taken = card.place ? `placed ${ card.place }, press to take it back` : 'no place yet'

  return `${ about }: ${ answered ? result : taken }`
}

/**
 * Put 3 pets in order: tap the first, then the second, then the third. A tap on a placed pet
 * takes it back. "Lock in" answers. The response is the mints in the order given (orderOf).
 * `paused`: the "Leave?" check is up, so the keys place nothing.
 */
export const OrderAnswer = (props) => {
  const { question, response, answered, paused = false, stateOf, wearOf, onAnswer } = props
  const [placed, setPlaced] = useState([])
  const lock = useRef(null)
  const size = answered ? 72 : PICK_PET_SIZE
  const noted = question.options.some((option) => option.note)
  const right = mintsInOrder(question.answer)
  const given = answered ? mintsInOrder(response) : placed
  const isFull = placed.length === question.options.length

  const toggle = (mint) => {
    if (answered) return

    const without = placed.filter((other) => other !== mint)
    setPlaced(without.length < placed.length ? without : [...placed, mint])
  }

  useOrderKeys({
    paused,
    onNumber: (position) => {
      const option = question.options[position]
      if (option) toggle(option.mint)
    }
  })

  useEffect(() => {
    if (isFull) lock.current?.focus({ preventScroll: true })
  }, [isFull])

  return (
    <div className='flex flex-col gap-3'>
      <ul className='school-order' aria-label='Put them in order'>
        {question.options.map((option, index) => {
          const state = stateOf(option.mint)
          const card = orderCardOf({ mint: option.mint, given, right, answered })

          return (
            <li key={option.mint}>
              <button
                type='button'
                disabled={answered}
                aria-pressed={card.isPlaced}
                aria-label={orderLabelOf(option, card, answered)}
                className={ORDER_CARD_CLASS}
                style={card.look}
                onClick={() => toggle(option.mint)}
              >
                {card.place && (
                  <span className={PLACE_CLASS} style={PLACE_STYLE}>{card.place}</span>
                )}
                {state && (
                  <QuestionPet
                    state={state}
                    size={size}
                    wear={portraitWear(wearOf(option.mint), state)}
                    hidden={false}
                  />
                )}
                <span className='order-label'>
                  <span className='flex items-center gap-2'>
                    <KeyHint index={index} />
                    {option.name}
                  </span>
                  {noted && <Note text={option.note} />}
                  {option.example && <Example />}
                </span>
                {card.said && (
                  <span className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
                    You said {card.said}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {!answered && (
        <button
          ref={lock}
          type='button'
          disabled={!isFull}
          className='toy-button toy-button-primary !min-h-14 w-full text-lg'
          style={isFull ? undefined : { opacity: 0.6 }}
          onClick={() => onAnswer(orderOf(placed))}
        >
          {isFull ? 'Lock in' : `Tap the ${ PLACES[placed.length] }`}
        </button>
      )}
    </div>
  )
}

/**
 * Tap one of 2 or 3 short answers.
 */
export const ChoiceAnswer = ({ question, response, answered, onAnswer }) => (
  <ul className='flex flex-col gap-2' aria-label='Choose one'>
    {question.options.map((option, index) => (
      <li key={option.key}>
        <button
          type='button'
          disabled={answered}
          className={OPTION_CLASS}
          style={lookOf({ value: option.key, response, answer: question.answer, answered })}
          onClick={() => onAnswer(option.key)}
        >
          <KeyHint index={index} />
          <span className='flex-1 text-center'>{option.text}</span>
        </button>
      </li>
    ))}
  </ul>
)

const TRUTHS = [true, false]

/**
 * True or false about one pet.
 */
export const TruthAnswer = ({ question, response, answered, onAnswer }) => (
  <ul className='grid grid-cols-2 gap-3' aria-label='True or false'>
    {TRUTHS.map((value, index) => (
      <li key={String(value)}>
        <button
          type='button'
          disabled={answered}
          className={`${ OPTION_CLASS } !min-h-16 text-xl`}
          style={lookOf({ value, response, answer: question.answer, answered })}
          onClick={() => onAnswer(value)}
        >
          <KeyHint index={index} />
          {TRUE_FALSE[value]}
        </button>
      </li>
    ))}
  </ul>
)

const shareOf = (value, range) => ((value - range.min) / (range.max - range.min)) * 100

const clampShare = (share) => Math.max(0, Math.min(100, share))

// Lined up with the slider's thumb, which stops half its width short of each end.
const TRUTH_CLASS = 'pointer-events-none absolute left-3 right-3 top-8 h-0'

// After the answer: the band that counted as right, light, and a mark at the real value. `grid`
// is the slider's own range (sliderRangeOf), so the band sits under the thumb's positions.
const Truth = ({ question, grid }) => {
  const { answer, within } = question
  const from = clampShare(shareOf(answer - within, grid))
  const to = clampShare(shareOf(answer + within, grid))
  const at = clampShare(shareOf(answer, grid))

  return (
    <span aria-hidden='true' className={TRUTH_CLASS}>
      <span
        className='absolute -top-3 h-6 rounded-md'
        style={{
          left: `${ from }%`,
          width: `${ Math.max(1, to - from) }%`,
          background: 'var(--good-soft)',
          opacity: 0.6
        }}
      />
      <span
        className='absolute -top-5 h-10 w-1 -translate-x-1/2 rounded-full'
        style={{ left: `${ at }%`, background: 'var(--good)' }}
      />
    </span>
  )
}

/**
 * A number on a slider. The number shows big as it moves, then "Lock in" answers. The slider
 * takes the focus, so the arrow keys move it and Enter locks in. `revealed`: the answer is
 * shown after the last wrong try, so the number and the thumb move to it.
 */
export const GuessAnswer = ({ question, answered, revealed = false, onAnswer }) => {
  const { range } = question
  const [grid] = useState(() => sliderRangeOf(question))
  const [value, setValue] = useState(grid.start)
  const shown = revealed ? question.answer : value

  // The thumb lands on the grid's steps, so a grid of whole dollars prints "$132", not
  // "$132.00", even when the rules' own step is under a dollar. The answer keeps its own cents.
  const onGrid = { ...range, step: Math.max(range.step ?? 0, grid.step) }

  const onKeyDown = (event) => {
    if (event.key !== 'Enter' || answered) return

    event.preventDefault()
    onAnswer(value)
  }

  return (
    <div className='flex flex-col gap-3'>
      <p
        className='font-display text-center text-5xl font-bold tabular-nums'
        aria-live='polite'
      >
        {guessValueText(shown, revealed ? range : onGrid)}
      </p>
      {revealed && (
        <p className='-mt-2 text-center text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
          You said {guessValueText(value, onGrid)}
        </p>
      )}
      <div className='relative px-1 py-3'>
        {answered && <Truth question={question} grid={grid} />}
        <input
          type='range'
          aria-label='Your guess'
          min={grid.min}
          max={grid.max}
          step={grid.step}
          value={shown}
          disabled={answered}
          autoFocus
          onKeyDown={onKeyDown}
          onChange={(event) => setValue(Number(event.target.value))}
          className='relative h-10 w-full'
          style={{ accentColor: 'var(--accent)' }}
        />
        <span className='flex justify-between text-xs font-bold' style={{ color: 'var(--muted)' }}>
          <span>{guessValueText(grid.min, onGrid)}</span>
          <span>{guessValueText(grid.max, onGrid)}</span>
        </span>
      </div>
      {!answered && (
        <button
          type='button'
          className='toy-button toy-button-primary !min-h-14 w-full text-lg'
          onClick={() => onAnswer(value)}
        >
          Lock in
        </button>
      )}
    </div>
  )
}

// The line's height in the chart's own units, with room above and under it.
const CHART_HEIGHT = 100
const CHART_PAD = 14

// Where each price sits: x by its place in the row, y by its share of the week's range, in
// percent of the chart box.
const chartPointsOf = (closes) => {
  const low = Math.min(...closes)
  const span = Math.max(...closes) - low || 1
  const room = CHART_HEIGHT - 2 * CHART_PAD

  return closes.map((close, index) => ({
    x: (index / (closes.length - 1)) * 100,
    y: CHART_PAD + (1 - (close - low) / span) * room
  }))
}

// The prices on a scale where the first is 100, for a reader who cannot see the line.
const chartScaleOf = (closes) => closes.map((close) => Math.round((close / closes[0]) * 100))

const CHART_DAY_CLASS = [
  'relative flex h-full w-full flex-col items-center justify-end gap-0.5 border-x pb-1',
  'text-[11px] font-extrabold leading-tight'
].join(' ')

const CHART_DOT_CLASS = 'pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2'

// The first and the last dot sit on the chart's edges: kept whole inside them.
const dotLeftOf = (x) => `clamp(4px, ${ x }%, calc(100% - 4px))`

const chartLookOf = (settings) => {
  const { background, color } = lookOf(settings)
  const isMarked = settings.answered && background !== PLAIN.background

  return { background: isMarked ? background : 'transparent', color, borderColor: 'var(--line)' }
}

/**
 * Tap one day of a price line. Each day is a column the whole height of the chart, so a tap on
 * the line itself counts. Once answered every day shows its move. The keys 1 to 7 pick a day.
 */
export const ChartAnswer = ({ question, response, answered, onAnswer }) => {
  const { closes, days } = question.chart
  const points = chartPointsOf(closes)
  const scale = chartScaleOf(closes)
  const line = points.map((point) => `${ point.x },${ point.y }`).join(' ')

  return (
    <div
      className='school-chart relative overflow-hidden rounded-2xl border-[2.5px]'
      style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
    >
      <ul
        className='grid h-full'
        style={{ gridTemplateColumns: `repeat(${ days.length }, minmax(0, 1fr))` }}
        aria-label='Price by day, on a scale where the first day starts at 100. Pick a day'
      >
        {days.map((day, index) => (
          <li key={day.key} className='min-w-0'>
            <button
              type='button'
              disabled={answered}
              aria-label={`${ day.label }: from ${ scale[index] } to ${ scale[index + 1] }`}
              className={CHART_DAY_CLASS}
              style={chartLookOf({ value: day.key, response, answer: question.answer, answered })}
              onClick={() => onAnswer(day.key)}
            >
              {answered && <span className='tabular-nums'>{day.change}</span>}
              <span style={{ color: 'var(--ink-soft)' }}>{day.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <svg
        aria-hidden='true'
        viewBox={`0 0 100 ${ CHART_HEIGHT }`}
        preserveAspectRatio='none'
        className='pointer-events-none absolute inset-x-0 top-0 h-[72%] w-full'
      >
        <polyline
          points={line}
          fill='none'
          stroke='var(--ink)'
          strokeWidth='3'
          strokeLinejoin='round'
          vectorEffect='non-scaling-stroke'
        />
      </svg>
      <span aria-hidden='true' className='pointer-events-none absolute inset-x-0 top-0 h-[72%]'>
        {points.map((point) => (
          <span
            key={point.x}
            className={CHART_DOT_CLASS}
            style={{ left: dotLeftOf(point.x), top: `${ point.y }%`, background: 'var(--ink)' }}
          />
        ))}
      </span>
    </div>
  )
}

export const ANSWERS = {
  pick: PickAnswer,
  choice: ChoiceAnswer,
  truth: TruthAnswer,
  guess: GuessAnswer,
  chart: ChartAnswer,
  order: OrderAnswer
}

// What the number keys pick, by question type.
export const keyValuesOf = (question) => {
  const values = {
    pick: () => question.options.map((option) => option.mint),
    choice: () => question.options.map((option) => option.key),
    truth: () => TRUTHS,
    guess: () => [],
    chart: () => question.chart.days.map((day) => day.key),

    // An order question takes its own keys (useOrderKeys): a key places a pet, never answers.
    order: () => []
  }

  return values[question.type]()
}
