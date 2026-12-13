'use client'

import { useState } from 'react'
import { VERDICT_TONES } from '@/app/components/sheet/Checkup'
import { AnswerMark } from '@/app/components/world/AnswerMark'
import { play } from '@/app/lib/sound'
import { VERDICT_WORDS } from '@/app/lib/words'

// The check-up as one question: the pet asks which of three of its rows is its problem. One
// tap answers it, right or wrong, then the why line, and the full check-up stays below. A
// second try would only be elimination, so there is none.

const PLAIN = { borderColor: 'var(--edge)', background: 'var(--paper)', color: 'var(--ink)' }

// After the answer the verdict chips carry good and bad, so the boxes keep out of those colours:
// the answer is marked in the accent, a wrong pick only by its edge.
const RIGHT = {
  borderColor: 'var(--accent)',
  background: 'var(--accent-soft)',
  color: 'var(--ink)'
}

const WRONG = { borderColor: 'var(--bad)', background: 'var(--paper)', color: 'var(--ink)' }
const FADED = { ...PLAIN, opacity: 0.55 }

const lookOf = ({ key, picked, answer }) => {
  if (!picked) return PLAIN
  if (key === answer) return RIGHT

  return key === picked ? WRONG : FADED
}

const OPTION_CLASS = [
  'flex w-full flex-col items-start gap-0.5 rounded-2xl border-[2.5px] px-3 py-2.5 text-left',
  'active:translate-y-[2px] disabled:active:translate-y-0'
].join(' ')

// After the answer each option shows its verdict, the word and the colour the check-up uses.
// Before it, none: a verdict would give the answer away (the rules' hideVerdicts).
const VerdictChip = ({ verdict }) => {
  const words = VERDICT_WORDS[verdict]
  if (!words) return null

  const tone = VERDICT_TONES[verdict] ?? VERDICT_TONES.unknown

  return (
    <span
      className='chip animate-grow shrink-0 border-2'
      style={{ background: tone.soft, color: tone.colour, borderColor: tone.colour }}
    >
      {words}
    </span>
  )
}

const verdictsOf = (question) => {
  const rows = question.verdicts ?? []

  return new Map(rows.map((row) => [row.key, row.verdict]))
}

const BOX_CLASS = 'flex flex-col gap-3 rounded-3xl border-[2.5px] p-4'

const BOX_STYLE = {
  background: 'var(--ask-bg)',
  borderColor: 'var(--ask-edge)',
  color: 'var(--ask-ink)'
}

const resultHeadOf = ({ right, bond }) => {
  if (!right) return 'Not this one'

  return bond > 0 ? `Right! +${ bond } bond` : 'Right!'
}

/**
 * @param {{ symbol: string, question: { prompt: string, options: Object[], answer: string,
 *   why: string }, onAnswer: (right: boolean) => Object }} props onAnswer gives the game's
 *   change (answerCheckup)
 */
export const CheckupQuestion = ({ symbol, question, onAnswer }) => {
  const [picked, setPicked] = useState(null)
  const [result, setResult] = useState(null)

  const verdicts = verdictsOf(question)
  const showVerdicts = Boolean(picked) || question.hideVerdicts === false

  const pick = (key, from) => {
    if (picked) return

    const right = key === question.answer
    play(right ? 'right' : 'wrong')
    setPicked(key)
    setResult({ right, bond: onAnswer(right, from)?.bond ?? 0 })
  }

  return (
    <div className={BOX_CLASS} style={BOX_STYLE}>
      <p className='text-xs font-extrabold uppercase tracking-wide opacity-80'>{symbol} asks</p>
      <p className='font-display -mt-2 text-xl font-bold leading-snug'>{question.prompt}</p>
      <ul className='flex flex-col gap-2' aria-label='Choose one'>
        {question.options.map((option) => (
          <li key={option.key}>
            <button
              type='button'
              disabled={Boolean(picked)}
              className={OPTION_CLASS}
              style={lookOf({ key: option.key, picked, answer: question.answer })}
              onClick={(event) => pick(option.key, event.currentTarget)}
            >
              <span className='flex w-full items-center justify-between gap-2'>
                <span className='text-base font-extrabold'>{option.text}</span>
                {showVerdicts && <VerdictChip verdict={verdicts.get(option.key)} />}
              </span>
              {option.note && (
                <span className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
                  {option.note}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {result && (
        <div role='status' className='animate-fade flex flex-col gap-1'>
          <p
            className='font-display flex items-center gap-2 text-lg font-bold'
            style={{ color: result.right ? 'var(--good)' : 'var(--bad)' }}
          >
            <AnswerMark right={result.right} />
            {resultHeadOf(result)}
          </p>
          <p className='text-sm font-bold leading-snug'>{question.why}</p>
        </div>
      )}
    </div>
  )
}
