import { useRef } from 'react'
import { PlanPair } from '@/app/components/plan/PlanPair'
import { COLOURS, rivalWordOf } from '@/app/components/plan/PlanChart'
import { useFocusTrap } from '@/app/components/shell/useFocusTrap'
import { PLAN } from '@/app/lib/plan/round'
import { cardZerosNoteOf, priceBesideOf } from '@/app/lib/plan/price'
import {
  LUCK_LINE,
  MYSTERY_LINE,
  NOT_COUNTED,
  SCALED_LINE,
  datesWordsOf,
  headlineOf,
  planDaysLineOf,
  rivalHeadlineOf,
  rivalOutcomeOf,
  unpaidLineOf
} from '@/app/lib/plan/words'

// The cards of the round: ready and paused over it, and the end in place of the feed area, so
// the whole finished month with both lines and every buy stays in view next to it.

const CARD_CLASS = 'plan-ticket toy-card flex w-full max-w-sm flex-col items-center gap-2 p-4'

const MIDDLE_CLASS = 'plan-veil absolute inset-0 z-20 flex justify-center'
const FLOW_CLASS = 'plan-finish flex min-h-0 justify-center overflow-y-auto @2xl:w-72'

const stopPress = (event) => event.stopPropagation()

/**
 * A pretend dollar: a small gold coin with "$1" on it. These are not treats.
 * @param {{ size?: number }} props
 */
export const DollarCoin = ({ size = 18 }) => (
  <span
    className='plan-dollar flex shrink-0 items-center justify-center font-black leading-none'
    style={{
      width: size,
      height: size,
      fontSize: Math.round(size * 0.46)
    }}
    aria-hidden='true'
  >
    $1
  </span>
)

// A card over the round: keyboard focus stays in it until it goes.
const OverCard = ({ children, label }) => {
  const box = useRef(null)
  useFocusTrap(box)

  return (
    <div className={MIDDLE_CLASS} onPointerDown={stopPress}>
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

const FlowCard = ({ children, label }) => (
  <div className={FLOW_CLASS} onPointerDown={stopPress}>
    <div className={`${ CARD_CLASS } text-center !p-3`} role='region' aria-label={label}>
      {children}
    </div>
  </div>
)

// `inFlow`: a card in the page's own layout instead of over it.
const Card = ({ inFlow = false, ...props }) => {
  return inFlow ? <FlowCard {...props} /> : <OverCard {...props} />
}

const Dot = ({ colour, diamond = false }) => (
  <span
    className='inline-block shrink-0'
    style={{
      width: 10,
      height: 10,
      background: colour,
      borderRadius: diamond ? 2 : 999,
      transform: diamond ? 'rotate(45deg)' : undefined
    }}
    aria-hidden='true'
  />
)

const Hint = ({ children }) => (
  <p
    className='flex items-center justify-center gap-2 text-left text-sm font-extrabold'
    style={{ color: 'var(--ink-soft)' }}
  >
    {children}
  </p>
)

// A short dashed line in each colour: what the two lines on the chart are.
const DashedLines = () => (
  <span className='flex w-4 shrink-0 flex-col gap-1' aria-hidden='true'>
    <span style={{ borderTop: `2.5px dashed ${ COLOURS.you }` }} />
    <span style={{ borderTop: `2.5px dashed ${ COLOURS.plan }` }} />
  </span>
)

// A made-up month says so, and that it ends at the pet's price today (sampleMonthOf). A real coin
// says which days it is when it knows them, and how many it plays when it has fewer than 30. A
// daily month hides its coin.
const monthLineOf = ({ name, madeUp, dayCount, dates, mystery }) => {
  if (mystery) return MYSTERY_LINE
  if (madeUp) return `A made-up month that ends at ${ name }'s price today`

  const days = datesWordsOf(dates)
  const which = days ? `: ${ days }` : ', one at a time'

  return `${ dayCount } days of ${ name }${ which }`
}

/**
 * Says in five short lines what a tap does, what the plan does, what the two lines are and what
 * winning is, for a player who has never heard of buying on a plan.
 * @param {{ name: string, madeUp?: boolean, line?: string|null, dayCount?: number,
 *   dates?: { from: number|string, to: number|string }|null, mystery?: boolean,
 *   onStart: Function }} props `dayCount` is the days the round plays, 30 unless the coin has
 *   fewer. `dates` are a real month's first and last day. `mystery` hides the coin and says the
 *   prices are scaled
 */
export const ReadyCard = (props) => {
  const { name, madeUp = false, line = null, dayCount = PLAN.DAYS, onStart } = props
  const { dates = null, mystery = false } = props

  return (
    <ReadyCardView
      month={line ?? monthLineOf({ name, madeUp, dayCount, dates, mystery })}
      pair={props.state && <PlanPair state={props.state} wear={props.wear} />}
      scaled={mystery}
      dayCount={dayCount}
      onStart={onStart}
    />
  )
}

const ReadyCardView = ({ month, scaled, dayCount, onStart, pair }) => (
  <Card label='Ready to beat the plan'>
    {pair}
    <div className='flex flex-col gap-1.5 pt-1'>
      <p className='font-display text-2xl font-bold leading-tight'>Beat the plan</p>
      <p className='text-sm font-bold' style={{ color: 'var(--muted)' }}>
        {month}
      </p>
      {scaled && (
        <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
          {SCALED_LINE}
        </p>
      )}
    </div>
    <div className='flex flex-col items-start gap-3 py-3'>
      <Hint>
        <DollarCoin size={18} />
        Each Feed buys $1. You have 10.
      </Hint>
      <Hint>
        <Dot colour={COLOURS.you} />
        Feed on the days you pick
      </Hint>
      <Hint>
        <Dot colour={COLOURS.plan} diamond />
        {planDaysLineOf(dayCount)}
      </Hint>
      <Hint>
        <DashedLines />
        Each line: the price paid per coin
      </Hint>
    </div>
    <p className='pb-2 text-base font-black'>Pay less per coin than the plan to win.</p>
    <button
      type='button'
      className='toy-button toy-button-primary w-full'
      onClick={onStart}
    >
      Start
    </button>
  </Card>
)

export const PausedCard = ({ onResume }) => (
  <Card label='Paused'>
    <p className='font-display text-xl font-bold'>Paused</p>
    <button type='button' className='toy-button toy-button-primary w-full' onClick={onResume}>
      Go on
    </button>
  </Card>
)

// A friend's dot in the price row: a hollow square, as on the chart.
const Square = ({ colour }) => (
  <span
    className='inline-block shrink-0'
    style={{ width: 10, height: 10, borderRadius: 2, border: `2.5px solid ${ colour }` }}
    aria-hidden='true'
  />
)

const SOFT = 'var(--ink-soft)'

const VERDICT_COLOURS = {
  won: COLOURS.you,
  lost: COLOURS.plan,
  tie: 'var(--ink)'
}

// A round with nothing fed by hand does not count, so its headline is no one's colour.
const verdictColourOf = (result) => {
  return result.counts === false ? SOFT : VERDICT_COLOURS[result.outcome]
}

const SoftLine = ({ children }) => (
  <p className='text-xs font-bold leading-snug' style={{ color: SOFT }}>
    {children}
  </p>
)

// One side's price a coin: its mark and name small, the price big.
const PriceCell = ({ mark, name, price }) => (
  <div className='flex flex-col items-center'>
    <span className='flex items-center gap-1.5 text-xs font-extrabold' style={{ color: SOFT }}>
      {mark}
      {name}
    </span>
    <span className='text-xl font-black leading-tight tabular-nums'>{price}</span>
  </div>
)

// The prices each side paid a coin, side by side, with the same digits.
const PriceRow = ({ result, rival, beside }) => (
  <div className='plan-scores flex w-full flex-wrap items-start justify-evenly gap-2'>
    <PriceCell
      mark={<Dot colour={COLOURS.you} />}
      name='You'
      price={priceBesideOf(result.paid, beside)}
    />
    {rival && (
      <PriceCell
        mark={<Square colour={COLOURS.rival} />}
        name={rivalWordOf(rival.label)}
        price={priceBesideOf(rival.paid, beside)}
      />
    )}
    <PriceCell
      mark={<Dot colour={COLOURS.plan} diamond />}
      name='Plan'
      price={priceBesideOf(result.planPaid, beside)}
    />
  </div>
)

// The headline: who paid less and by how much. Against a friend it is the two of you. A round
// with nothing fed does not count, so it beats or loses to no one and says so.
const headlineOfRound = (result, rival) => {
  if (result.counts === false) return { text: NOT_COUNTED, colour: SOFT }
  if (!rival) return { text: headlineOf(result), colour: verdictColourOf(result) }

  const colour = VERDICT_COLOURS[rivalOutcomeOf(result.paid, rival)]

  return { text: rivalHeadlineOf(result.paid, rival), colour }
}

/**
 * The end, in place of the feed area, so the finished chart shows whole next to it. Short, to
 * read at a glance: who paid less and by how much, the prices side by side, one line on why,
 * and a small caption with the facts and the luck in it. Then the buttons.
 * @param {{ result: Object, lesson?: string|null, payout?: number, unpaid?: string|null,
 *   onClose?: Function, doneRef: Object, beside?: number[], lessonProof?: string|null,
 *   note?: string|null, extra?: import('react').ReactNode, rival?: Object|null,
 *   facts?: string|null }} props `beside` is every price the round shows (shownPricesOf), so
 *   the card's prices have the chart's decimals. `lesson` is the one line on why (endWhyOf, or
 *   a ladder month's lesson with its `lessonProof`). `note` is one more line from the screen
 *   around it. `payout` is what the rules paid, `unpaid` why they paid nothing
 *   (unpaidLineOf). `extra` goes under "Done", such as a Share button. `rival` is a friend's
 *   round on the same days ({ label, paid }): the headline is the two of you. `facts` says
 *   where the prices came from (sourceLineOf, or mysteryFactsOf for the daily month)
 */
export const EndCard = (props) => {
  const { result, lesson = null, payout, unpaid = null, onClose, doneRef } = props
  const { lessonProof = null, note = null, extra = null, rival = null, facts = null } = props
  const paid = Number.isFinite(payout) && payout > 0
  const noTreat = paid ? null : unpaidLineOf(unpaid)
  const printed = [result.paid, result.planPaid, rival?.paid]
  const beside = [...(props.beside ?? []), ...printed].filter(Number.isFinite)
  const zerosNote = cardZerosNoteOf(printed.filter(Number.isFinite), beside)
  const headline = headlineOfRound(result, rival)
  const podium = result.counts === false || rival ? null : result.outcome

  return (
    <Card label='Round done' inFlow>
      {props.state && (
        <PlanPair state={props.state} wear={props.wear} finish outcome={podium} />
      )}
      <p
        className='font-display text-lg font-bold leading-tight'
        style={{ color: headline.colour }}
      >
        {headline.text}
      </p>
      <PriceRow result={result} rival={rival} beside={beside} />
      {lesson && <p className='text-sm font-bold leading-snug'>{lesson}</p>}
      {lessonProof && <SoftLine>{lessonProof}</SoftLine>}
      {note && <p className='text-sm font-black leading-snug'>{note}</p>}
      <div>
        {facts && <SoftLine>{facts}</SoftLine>}
        <SoftLine>{LUCK_LINE}</SoftLine>
        {zerosNote && <SoftLine>{zerosNote}</SoftLine>}
      </div>
      {noTreat && (
        <p className='text-xs font-extrabold leading-snug' style={{ color: 'var(--watch)' }}>
          {noTreat}
        </p>
      )}
      <div className='flex w-full items-center gap-2'>
        {paid && (
          <span
            className='animate-grow shrink-0 rounded-xl px-3 py-1 text-base font-black'
            style={{ background: 'var(--good-soft)', color: 'var(--good)' }}
          >
            +{payout} {payout === 1 ? 'treat' : 'treats'}
          </span>
        )}
        {onClose && (
          <button
            ref={doneRef}
            type='button'
            className='toy-button toy-button-primary w-full'
            onClick={onClose}
          >
            Done
          </button>
        )}
      </div>
      {extra}
    </Card>
  )
}
