import { describe, expect, it } from 'vitest'
import { distinctWordsOf } from '@/app/components/habitat/checkupWaits'
import { CHECKUP_QUIZ } from '@/app/lib/school/words'

const [ONE, TWO, THREE] = CHECKUP_QUIZ.bubbles

describe('distinctWordsOf', () => {
  it('keeps lines that differ and the pets with no check-up', () => {
    expect(distinctWordsOf([TWO, null, ONE])).toEqual([TWO, null, ONE])
  })

  it('gives a pet whose line is taken the next free one', () => {
    expect(distinctWordsOf([ONE, ONE, ONE])).toEqual([ONE, TWO, THREE])
    expect(distinctWordsOf([TWO, TWO, null, TWO])).toEqual([TWO, ONE, null, THREE])
  })

  it('repeats a line only when all of them are said', () => {
    expect(distinctWordsOf([ONE, TWO, THREE, ONE])).toEqual([ONE, TWO, THREE, ONE])
  })
})
