import { describe, expect, it } from 'vitest'
import {
  clueGivesAway,
  endBeatsOf,
  endLinesOf,
  flameLineOf,
  guessValueText,
  keyPositionOf,
  orderKeyPositionOf,
  planScoreText,
  prizeTextOf,
  questionTagOf,
  requeueOf,
  revealsOf,
  comboTextOf,
  lessonPayTextOf,
  sliderRangeOf,
  sliderStartOf,
  quizEndTextOf,
  rankViewOf,
  unitDoneTextOf
} from '@/app/components/school/schoolWords'
import { RANKS, rankOf } from '@/app/lib/school/path'

describe('rankViewOf', () => {
  it('says how far it is to the next rank', () => {
    const rookie = { name: 'Rookie', done: 2, next: { name: 'Helper', at: 3 } }
    const helper = { name: 'Helper', done: 4, next: { name: 'Keeper', at: 6 } }

    expect(rankViewOf(rookie)).toEqual({ line: 'Rookie, 2 of 3 to Helper', share: 2 / 3 })
    expect(rankViewOf(helper).share).toBe(4 / 6)
  })

  it('draws the bar the line says at every one of the 8 ranks, never empty past the first', () => {
    expect(RANKS).toHaveLength(8)

    RANKS.forEach((row) => {
      const view = rankViewOf(rankOf(row.from))
      const [done, at] = view.line.match(/(\d+) of (\d+)/)?.slice(1).map(Number) ?? [1, 1]

      expect(view.line.startsWith(row.name)).toBe(true)
      expect(view.share).toBeCloseTo(done / at)
      if (row.from > 0) expect(view.share).toBeGreaterThan(0)
    })

    expect(rankViewOf(rankOf(12))).toEqual({ line: 'Expert, 12 of 15 to Master', share: 12 / 15 })
    expect(rankViewOf(rankOf(0)).share).toBe(0)
    expect(rankViewOf(rankOf(21))).toEqual({ line: 'Sage. Every lesson done.', share: 1 })
  })

  it('fills the bar at the top rank', () => {
    expect(rankViewOf({ name: 'Master', done: 12, next: null })).toEqual({
      line: 'Master. Every lesson done.',
      share: 1
    })
  })
})

describe('words', () => {
  it('names the unit prize', () => {
    expect(prizeTextOf('gradCap')).toBe('Prize: Grad cap')
    expect(prizeTextOf('gradCap', { won: true })).toBe('Won: Grad cap')
    expect(unitDoneTextOf({ unit: 1, look: 'gradCap' })).toBe('Unit 1 done! You won a grad cap')
    expect(unitDoneTextOf({ unit: 9, look: 'nope' })).toBe('Unit 9 done! You won a new look')
  })

  it('says the plan score, never without its luck line', () => {
    const line = 'You 0, the plan 8. You won 0 of 8 so far. That can be luck: 8 rounds are few.'

    expect(planScoreText(null)).toBe('Not played yet.')
    expect(planScoreText({ you: 0, plan: 8, rounds: 8, line })).toBe(line)
    expect(planScoreText({ you: 2, plan: 5, rounds: 7 }))
      .toBe('You 2, the plan 5. Who wins a month is mostly luck.')
  })

  it('says the quiz end', () => {
    expect(quizEndTextOf({ right: 3, total: 3, treats: 2 })).toBe('3 of 3! +2 treats')
    expect(quizEndTextOf({ right: 2, total: 3, treats: 1 })).toBe('2 of 3, +1 treat')
    expect(quizEndTextOf({ right: 1, total: 3, treats: 0 })).toBe('1 of 3')
    expect(quizEndTextOf({ right: 1, total: 3, treats: 0, paysToday: true }))
      .toBe('1 of 3. New quiz tomorrow.')

    expect(quizEndTextOf({ right: 2, total: 3, treats: 0, paysToday: true }))
      .toBe('2 of 3. New quiz tomorrow.')
  })

  it('says the flame without ever counting down', () => {
    expect(flameLineOf({ days: 6, litToday: true })).toBe('6 day flame. Lit today.')
    expect(flameLineOf({ days: 6, litToday: false })).toMatch(/rested\. Still 6 days\./)
    expect(flameLineOf({ days: 0, litToday: false })).toBe('Do one goal to light it.')
  })
})

describe('endBeatsOf', () => {
  const first = { first: true, rankBefore: 'Rookie', rankAfter: 'Rookie' }

  it('plays only the done beat for a practice replay', () => {
    expect(endBeatsOf({ ...first, first: false, milestone: 7 })).toEqual(['done'])
  })

  it('shows two screens at most, the rest as lines', () => {
    const big = {
      ...first,
      rankAfter: 'Helper',
      milestone: 7,
      unitDone: 1,
      pretendPlanOpened: true,
      giftPacked: true
    }

    expect(endBeatsOf(big)).toEqual(['done', 'unit'])
    expect(endBeatsOf(first)).toEqual(['done'])
    expect(endLinesOf(big, 'done', { name: 'Helper' })).toEqual([
      'New rank: Helper',
      'All three goals done. The jar opens tomorrow.'
    ])

    expect(endLinesOf(big, 'unit', { name: 'Helper' })).toEqual(['7 day flame! +1 treat'])
    expect(endLinesOf({ ...first, milestone: 3 }, 'done', null)).toEqual(['3 day flame! +1 treat'])
  })
})

describe('requeueOf', () => {
  const entry = { question: { id: 'b' }, again: false }

  it('brings a wrong answer back once in a lesson, never in the quiz', () => {
    const queue = [entry]
    const again = { ...entry, again: true, tries: 1 }

    expect(requeueOf(queue, entry, { right: false, untilRight: true })).toEqual([entry, again])
    expect(requeueOf(queue, again, { right: false, untilRight: true })).toEqual(queue)
    expect(requeueOf(queue, entry, { right: false, untilRight: false })).toEqual(queue)
    expect(requeueOf(queue, entry, { right: true, untilRight: true })).toEqual(queue)
  })

  it('asks the rules\' retry after a miss, else the options in another order', () => {
    const retry = { id: 'b2' }
    const withRetry = { question: { id: 'b', retry }, again: false }
    const options = [{ key: 'x' }, { key: 'y' }, { key: 'z' }]
    const plain = { question: { id: 'd', options }, again: false }

    const [, back] = requeueOf([withRetry], withRetry, { right: false, untilRight: true })
    const [, shuffled] = requeueOf([plain], plain, { right: false, untilRight: true })

    expect(back).toEqual({ question: retry, again: true, tries: 1 })
    expect(shuffled.question.options.map((option) => option.key)).toEqual(['y', 'z', 'x'])
    expect(shuffled.question.id).toBe('d')
  })

  it('shows the answer after two wrong tries, or at once when the rules say so', () => {
    const marked = { question: { id: 'c', reveal: true }, again: false }

    expect(revealsOf(entry, { right: false })).toBe(false)
    expect(revealsOf({ ...entry, tries: 1 }, { right: false })).toBe(true)
    expect(revealsOf({ ...entry, tries: 1 }, { right: true })).toBe(false)
    expect(revealsOf(marked, { right: false })).toBe(true)
    expect(requeueOf([marked], marked, { right: false, untilRight: true })).toEqual([marked])

    const samePick = { question: { id: 'e', retry: null, reveal: true }, again: false }

    expect(revealsOf(samePick, { right: false })).toBe(true)
    expect(requeueOf([samePick], samePick, { right: false, untilRight: true })).toEqual([samePick])
  })

  it('says the combo and the pay', () => {
    expect(comboTextOf(2)).toBe(null)
    expect(comboTextOf(3)).toBe('3 in a row!')
    expect(lessonPayTextOf({ mistakes: 0, treats: 3 })).toBe('No mistakes: +3')
    expect(lessonPayTextOf({ mistakes: 2, treats: 2 })).toBe('2 mistakes: +2')
    expect(lessonPayTextOf({ mistakes: 1, treats: 2 })).toBe('1 mistake: +2')
    expect(lessonPayTextOf({ mistakes: 0, treats: 0 })).toBe(null)
  })
})

describe('questionTagOf', () => {
  const sameLine = 'Same question as before, a second look.'
  const repeatLine = 'You saw this one last round. Same numbers, a second look.'

  it('names a same retry, a kept repeat and a miss from another day', () => {
    expect(questionTagOf({ again: true, question: { same: true, sameLine } })).toBe(sameLine)
    expect(questionTagOf({ again: true, question: { id: 'b2' } })).toBe('One more look')
    expect(questionTagOf({ again: false, question: { repeat: true, repeatLine } })).toBe(repeatLine)
    expect(questionTagOf({ again: false, question: { again: true } })).toMatch(/missed this one/)
    expect(questionTagOf({ again: false, question: { id: 'a' } })).toBeNull()
  })
})

describe('clueGivesAway', () => {
  const range = { min: -50, max: 100, unit: '%' }

  it('holds back a clue that prints the answer', () => {
    const guess = { type: 'guess', range, answer: 12, clue: 'It went +12% today.' }
    const choice = {
      type: 'choice',
      answer: 'b',
      options: [{ key: 'a', text: '$40' }, { key: 'b', text: '$80' }],
      clue: 'Bought at $80.'
    }

    expect(clueGivesAway(guess)).toBe(true)
    expect(clueGivesAway(choice)).toBe(true)
  })

  it('keeps a clue that only gives the inputs', () => {
    const guess = { type: 'guess', range, answer: 3, clue: '24 hours ago: $0.60. Now: $0.62.' }
    const words = {
      type: 'choice',
      answer: 'up',
      options: [{ key: 'up', text: 'Up' }, { key: 'down', text: 'Down' }],
      clue: 'Up today.'
    }

    expect(clueGivesAway(guess)).toBe(false)
    expect(clueGivesAway(words)).toBe(false)
    expect(clueGivesAway({ type: 'truth', answer: true, clue: '+12%' })).toBe(false)
    expect(clueGivesAway({ type: 'guess', range, answer: 3, clue: null })).toBe(false)
  })

  it('compares whole numbers, not digits inside other numbers', () => {
    const score = { min: 0, max: 100, unit: '' }
    const energy = { type: 'guess', range: score, answer: 10, clue: 'Health starts at 100.' }
    const percent = { type: 'guess', range: score, answer: 10, clue: 'It traded 10% of its pools.' }
    const inside = { type: 'guess', range, answer: 1, clue: 'Up 12% since 2021.' }

    expect(clueGivesAway(energy)).toBe(false)
    expect(clueGivesAway(percent)).toBe(false)
    expect(clueGivesAway(inside)).toBe(false)
    expect(clueGivesAway({ ...energy, clue: 'Its score is 10 today.' })).toBe(true)
  })

  it('reads dollars, suffixes, commas and signs as values', () => {
    const dollars = { min: 0, max: 100_000_000, unit: '$' }
    const big = { type: 'guess', range: dollars, answer: 1_200_000, clue: 'Worth $1.2M.' }
    const commas = { type: 'guess', range: dollars, answer: 1_200_000, clue: 'Worth $1,200,000.' }
    const down = { type: 'guess', range, answer: -12, clue: 'It fell 12% today.' }
    const choice = {
      type: 'choice',
      answer: 'b',
      options: [{ key: 'a', text: '$4' }, { key: 'b', text: '$8' }],
      clue: 'Bought 80 coins at $0.10.'
    }

    expect(clueGivesAway(big)).toBe(true)
    expect(clueGivesAway(commas)).toBe(true)
    expect(clueGivesAway(down)).toBe(true)
    expect(clueGivesAway({ ...big, clue: 'Worth $12M.' })).toBe(false)
    expect(clueGivesAway(choice)).toBe(false)
  })
})

describe('sliderRangeOf', () => {
  it('rounds the grid outwards to round steps', () => {
    const price = { range: { min: 0.02842, max: 0.0696, step: 0.00058, unit: '$', start: 0.0522 } }
    const dollars = { range: { min: 0, max: 1160, step: 5.8, unit: '$', start: 1061.4 } }

    expect(sliderRangeOf(price)).toEqual({ min: 0.028, max: 0.07, step: 0.001, start: 0.05 })
    expect(sliderRangeOf(dollars)).toEqual({ min: 0, max: 1160, step: 10, start: 1000 })
  })

  it('keeps percents and scores on whole steps', () => {
    const trips = { range: { min: 0, max: 50, step: 0.1, unit: '%', start: 33.1 } }
    const energy = { range: { min: 0, max: 100, step: 1, unit: '', start: 24 } }

    expect(sliderRangeOf(trips)).toEqual({ min: 0, max: 50, step: 1, start: 35 })
    expect(sliderRangeOf(energy)).toEqual({ min: 0, max: 100, step: 1, start: 20 })
  })

  it('never rounds the start onto the answer', () => {
    const move = { range: { min: -50, max: 100, step: 1, unit: '%', start: -35 } }

    expect(sliderRangeOf(move).start).toBe(-40)
    expect(sliderRangeOf({ ...move, answer: -40, within: 10 }).start).toBe(-35)
  })
})

describe('guessValueText', () => {
  it('shows the number the way its question means it', () => {
    expect(guessValueText(12, { min: -50, max: 100, unit: '%' })).toBe('+12%')
    expect(guessValueText(34.4, { min: 0, max: 100, unit: '%' })).toBe('34%')
    expect(guessValueText(0.01723, { min: 0, max: 1, unit: '$' })).toBe('$0.01723')
    expect(guessValueText(133, { min: 0, max: 250, step: 1, unit: '$' })).toBe('$133')
    expect(guessValueText(1250, { min: 0, max: 2000, step: 10, unit: '$' })).toBe('$1,250')
    expect(guessValueText(50, { min: 0, max: 100 })).toBe('50')
  })

  it('starts a slider at its start, else at the low end', () => {
    expect(sliderStartOf({ min: 0, max: 100, start: 20 })).toBe(20)
    expect(sliderStartOf({ min: 10, max: 100 })).toBe(10)
  })
})

describe('the number keys', () => {
  // A chart has 7 days and its label says keys 1 to 7: 5, 6 and 7 did nothing.
  it('pick places 1 to 7, and nothing else', () => {
    expect(['1', '4', '5', '6', '7'].map(keyPositionOf)).toEqual([0, 3, 4, 5, 6])
    expect(['0', '8', '9', 'Enter', ' ', '', 'a', '1.5'].map(keyPositionOf))
      .toEqual([null, null, null, null, null, null, null, null])
  })

  it('place a pet in an order question, but not while the "Leave?" check is up', () => {
    expect(orderKeyPositionOf({ key: '2', count: 3, paused: false })).toBe(1)
    expect(orderKeyPositionOf({ key: '2', count: 3, paused: true })).toBeNull()
    expect(orderKeyPositionOf({ key: '4', count: 3, paused: false })).toBeNull()
    expect(orderKeyPositionOf({ key: 'Enter', count: 3, paused: false })).toBeNull()
  })
})
