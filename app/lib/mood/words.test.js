import { describe, expect, it } from 'vitest'
import { MOOD_WORDS, QUIZ_WORDS, moodHeadOf, resultLineOf } from '@/app/lib/mood/words'

describe('mood words', () => {
  it('says the mood and the value', () => {
    expect(moodHeadOf('extreme_fear', 14)).toBe('Extreme fear · 14 of 100')
    expect(moodHeadOf(null, 14)).toBe(null)
  })

  it('says how the answer went', () => {
    expect(resultLineOf({ answer: 'low', right: true, treats: 1 })).toBe('Right! +1 treat.')
    expect(resultLineOf({ answer: 'low', right: true, treats: 0 })).toBe('Right!')
    expect(resultLineOf({ answer: 'high', right: false, treats: 0 })).toBe('Not this time.')
    expect(resultLineOf({ answer: 'tie', right: true, treats: 1 }))
      .toBe('About the same, so both count.')
  })

  it('never says when to buy, what wins or what to do', () => {
    const moodLines = Object.values(MOOD_WORDS).map((words) => words.line)
    const quizLines = Object.values(QUIZ_WORDS).map((words) => {
      return typeof words === 'function' ? words('SOL') : words
    })

    const all = [...moodLines, ...quizLines].join(' ')

    expect(all).not.toMatch(/better|beat|wins?\b|should|buy|sell|sample|sentiment|go up|safe/i)
  })
})
