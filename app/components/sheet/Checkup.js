'use client'

import { Fragment, useState } from 'react'
import { FEW_ROWS, rowLessonOf, shownRowsOf } from '@/app/components/sheet/checkupRows'
import { checkupRowId } from '@/app/components/sheet/healthParts'
import { agoText } from '@/app/lib/ago'
import { VERDICT_WORDS, isSlowPlan } from '@/app/lib/words'

export const VERDICT_TONES = {
  good: { colour: 'var(--good)', soft: 'var(--good-soft)' },
  watch: { colour: 'var(--watch)', soft: 'var(--watch-soft)' },
  bad: { colour: 'var(--bad)', soft: 'var(--bad-soft)' },
  unknown: { colour: 'var(--unknown)', soft: 'var(--unknown-soft)' },
  info: { colour: 'var(--ink-soft)', soft: 'var(--paper-2)' },
  loading: { colour: 'var(--accent)', soft: 'var(--accent-soft)' }
}

const LOADING = {
  chip: 'Loading…',
  text: 'On its way.'
}

const LOADING_NOTES = {
  slow: 'Some checks are still on their way. The free CoinGecko API is slow, so this can take ' +
    'a minute or two. The list fills in by itself.',
  plain: 'Some checks are still on their way. This can take a minute or two. The list fills in ' +
    'by itself.'
}

// How to show an unknown vital, first match wins. Known vitals, and unknown ones once loading
// is over, show the engine's own words, which say why the number is missing. Every row here
// comes from calls on every plan, so none of them is ever "not on this plan".
const UNKNOWN_ROWS = [
  { look: LOADING, tone: 'loading', isMatch: ({ waiting }) => waiting }
]

const lookOf = ({ vital, waiting }) => {
  const plain = {
    chip: VERDICT_WORDS[vital.verdict],
    text: vital.explanation,
    tone: vital.verdict
  }

  if (vital.verdict !== 'unknown') return plain

  const row = UNKNOWN_ROWS.find((item) => item.isMatch({ vital, waiting }))
  if (!row) return plain

  return { chip: row.look.chip, text: row.look.text, tone: row.tone }
}

// Lets a long endpoint path wrap before a slash instead of in the middle of a word.
const PathText = ({ path }) => path.split('/').map((part, index) => (
  <Fragment key={`${ index }-${ part }`}>
    {index > 0 && <><wbr />/</>}
    {part}
  </Fragment>
))

const Call = ({ source, now }) => (
  <>
    <code
      className='break-words rounded-lg px-2 py-1 font-mono text-[11px]'
      style={{ background: 'var(--paper-2)', color: 'var(--ink-soft)' }}
    >
      GET <PathText path={source.endpoint} />
    </code>
    <span>Fetched {agoText(source.fetchedAt, now) ?? 'recently'}</span>
  </>
)

// `workedOut` says how the app got the number when it is not read straight off the call.
const Source = ({ vital, now }) => (
  <span className='flex flex-col gap-0.5 text-xs' style={{ color: 'var(--muted)' }}>
    {vital.workedOut && <span>{vital.workedOut}</span>}
    {vital.source
      ? <Call source={vital.source} now={now} />
      : <span>No data for this yet.</span>}
  </span>
)

const isLoadingLook = (look) => look.tone === 'loading'

const LearnLink = ({ lesson, onLearn }) => (
  <button
    type='button'
    className='toy-link self-start text-sm font-extrabold'
    onClick={() => onLearn(lesson.key)}
  >
    Learn: {lesson.title}
  </button>
)

const VitalRow = ({ vital, look, showData, now, lesson, onLearn }) => {
  const tone = VERDICT_TONES[look.tone] ?? VERDICT_TONES.unknown
  const showValue = vital.display !== 'unknown'
  const loading = isLoadingLook(look)

  return (
    <li
      id={checkupRowId(vital.key)}
      className='-mx-3 flex scroll-mt-20 flex-col gap-1 border-b-2 px-3 py-3 last:border-b-0'
      style={{ borderColor: 'var(--line)' }}
    >
      <div className='flex items-center gap-2'>
        <span className='shrink-0 text-sm font-extrabold'>{vital.label}</span>
        <span className='min-w-0 flex-1 text-right text-sm font-black'>
          {showValue && vital.display}
        </span>
        {look.chip && (
          <span
            className={loading ? 'chip motion-safe:animate-pulse border-2' : 'chip border-2'}
            style={{ background: tone.soft, color: tone.colour, borderColor: tone.colour }}
          >
            {look.chip}
          </span>
        )}
      </div>
      <p className='text-sm' style={{ color: loading ? 'var(--muted)' : 'var(--ink-soft)' }}>
        {look.text}
      </p>
      {lesson && onLearn && <LearnLink lesson={lesson} onLearn={onLearn} />}
      {showData && <Source vital={vital} now={now} />}
    </li>
  )
}

const SOURCE_NOTES = {
  live: 'Real numbers from the CoinGecko API. The verdicts are ours.',
  sample: 'Made-up numbers, real rules.'
}

const EMPTY_ROWS = [
  { text: 'Could not load its check-up.', retry: true, isMatch: ({ failed }) => failed },
  { text: 'Loading its check-up…', retry: false, isMatch: ({ waiting }) => waiting },
  { text: 'No check-up numbers for this one.', retry: false, isMatch: () => true }
]

const NoVitals = ({ waiting, failed, onRetry }) => {
  const row = EMPTY_ROWS.find((item) => item.isMatch({ waiting, failed }))

  return (
    <div className='mt-1 flex flex-wrap items-center gap-3'>
      <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{row.text}</p>
      {row.retry && onRetry && (
        <button type='button' className='toy-button !min-h-9' onClick={onRetry}>Try again</button>
      )}
    </div>
  )
}

// While the pet's question waits, its rows would give the answer away, verdicts and all.
const SourceNote = ({ sample, className = '' }) => (
  <p className={`text-xs ${ className }`} style={{ color: 'var(--muted)' }}>
    {sample ? SOURCE_NOTES.sample : SOURCE_NOTES.live}
  </p>
)

const HiddenRows = () => (
  <p
    className='mt-1 rounded-2xl border-2 border-dashed px-3 py-2 text-sm font-bold'
    style={{ borderColor: 'var(--line)', color: 'var(--ink-soft)' }}
  >
    Answer first. Then the full check-up shows here.
  </p>
)

// The rest of the rows wait behind one tap.
const allRowsText = (count, open) => (open ? 'Fewer rows' : `All ${ count } rows`)

/**
 * `ask` is the pet's check-up question, drawn over the rows. `hideRows` hides the rows until it
 * is answered, then they come in. `focusKey` is the row the question is about: it shows first,
 * then the two worst rows, and the rest behind "All rows".
 */
export const Checkup = ({
  vitals,
  waiting,
  failed = false,
  onRetry,
  sample = false,
  plan = null,
  now,
  school = null,
  onLearn = null,
  ask = null,
  hideRows = false,
  focusKey = null,
  titled = true
}) => {
  const [showData, setShowData] = useState(false)
  const [open, setOpen] = useState(false)
  const looks = vitals.map((vital) => lookOf({ vital, waiting }))
  const anyLoading = looks.some(isLoadingLook)

  const rows = vitals.map((vital, index) => ({ key: vital.key, tone: looks[index].tone }))
  const shown = shownRowsOf({ rows, focusKey, open })
  const hiding = vitals.length > FEW_ROWS
  const arrive = ask ? 'animate-arrive' : ''

  return (
    <section id='pet-checkup' className='flex flex-col gap-1 px-5' aria-label='Check-up'>
      <div className='flex items-center justify-between gap-2'>
        {titled && (
          <h3 className='font-display shrink-0 whitespace-nowrap text-lg font-bold'>Check-up</h3>
        )}
        {hideRows
          ? <SourceNote sample={sample} className='text-right' />
          : (
            <label className='flex cursor-pointer items-center gap-2 text-sm font-bold'>
              <input
                type='checkbox'
                className='h-5 w-5'
                style={{ accentColor: 'var(--accent)' }}
                checked={showData}
                onChange={(event) => setShowData(event.target.checked)}
              />
              Show the data
            </label>
          )}
      </div>
      {!hideRows && <SourceNote sample={sample} />}
      {ask && <div className='mt-2 mb-1'>{ask}</div>}
      {anyLoading && (
        <p
          role='status'
          className='mt-1 rounded-2xl border-2 px-3 py-2 text-sm font-bold'
          style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}
        >
          {isSlowPlan(plan) ? LOADING_NOTES.slow : LOADING_NOTES.plain}
        </p>
      )}
      {vitals.length === 0 && <NoVitals waiting={waiting} failed={failed} onRetry={onRetry} />}
      {hideRows && vitals.length > 0 && <HiddenRows />}
      {!hideRows && (
        <ul
          hidden={vitals.length === 0}
          className={`mt-1 overflow-hidden rounded-2xl border-2 px-3 ${ arrive }`}
          style={{ borderColor: 'var(--edge)', background: 'var(--paper)' }}
        >
          {shown.map((index) => (
            <VitalRow
              key={vitals[index].key}
              vital={vitals[index]}
              look={looks[index]}
              showData={showData}
              now={now}
              lesson={rowLessonOf(vitals[index].key, school?.path)}
              onLearn={onLearn}
            />
          ))}
        </ul>
      )}
      {hiding && !hideRows && (
        <button
          type='button'
          className='toy-link mt-1 self-start text-sm'
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {allRowsText(vitals.length, open)}
        </button>
      )}
    </section>
  )
}
