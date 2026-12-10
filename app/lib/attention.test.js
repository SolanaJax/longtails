import { describe, expect, it } from 'vitest'
import { ATTENTION_ROWS, attentionRowOf, lookCountOf, needsALook } from '@/app/lib/attention'
import { demoHabitat } from '@/app/lib/demo'
import { needsCheckup } from '@/app/lib/pet/care'
import { checkupQuizOf } from '@/app/lib/school/petQuiz'

const statesOn = (day) => {
  const habitat = demoHabitat(day)

  return [...habitat.pets, ...habitat.ghosts].map((card) => card.state)
}

const SAMPLE_STATES = Array.from({ length: 14 }, (_, index) => statesOn(index + 1)).flat()

describe('needs a look', () => {
  it('is the same as asking for a check-up, for every sample pet over 14 days', () => {
    const disagree = SAMPLE_STATES.filter((state) => {
      return needsALook(state) !== (state.stage !== 'ghost' && needsCheckup(state))
    })

    expect(disagree.map((state) => state.symbol)).toEqual([])
    expect(SAMPLE_STATES.some(needsALook)).toBe(true)
  })

  it('marks a check-up row only on a pet that asks for a check-up', () => {
    const isCheckupRow = (state) => attentionRowOf(state)?.checkup === true
    const asking = SAMPLE_STATES.filter(isCheckupRow)

    expect(asking.length).toBeGreaterThan(0)
    expect(asking.every(needsALook)).toBe(true)
  })

  it('never counts a bad price day alone as a check-up', () => {
    const moods = ATTENTION_ROWS.filter((row) => ['sad', 'devastated'].includes(row.reason))
    const sadDay = {
      stage: 'adult',
      mood: 'devastated',
      conditions: [],
      health: 100,
      vitals: []
    }

    expect(moods.every((row) => row.checkup === false)).toBe(true)
    expect(needsALook(sadDay)).toBe(false)
  })
})

describe('lookCountOf with a check-up answered today', () => {
  // A tester: "3 check-ups, 3 unwell" became "2 check-ups, 4 unwell" after a check-up.
  it('counts that pet as neither a check-up nor unwell that day', () => {
    const states = statesOn(1).filter(needsALook)
    const [first, second] = states.map((state) => state.address)
    const rest = states.length - 2
    const answered = lookCountOf(states, new Set([second]), new Set([first]))

    expect(lookCountOf(states, new Set([first, second])).text).toBe(`2 check-ups, ${ rest } unwell`)
    expect(answered.text).toBe(`1 check-up, ${ rest } unwell`)
    expect(answered.total).toBe(states.length - 1)
  })
})

describe('look count', () => {
  const DAY = '2026-12-04'

  // The pets that say "Check me?": the same rule useGame builds the open check-ups from.
  const openOf = (states) => {
    const hasCheckup = (state) => {
      return needsCheckup(state) && checkupQuizOf({ pet: state, day: DAY }) !== null
    }

    return new Set(states.filter(hasCheckup).map((state) => state.address))
  }

  it('counts every pet that needs a look, and the ones that say Check me? among them', () => {
    for (let day = 1; day <= 14; day += 1) {
      const states = statesOn(day)
      const open = openOf(states)
      const count = lookCountOf(states, open)

      expect(count.total).toBe(states.filter(needsALook).length)
      expect(count.waiting).toBe(open.size)
      expect(count.waiting + count.rest).toBe(count.total)
    }
  })

  it('names the two kinds apart, and says nothing when no pet needs a look', () => {
    const states = statesOn(1).filter(needsALook)
    const [first, second] = states
    const one = new Set([first.address])
    const two = new Set([first.address, second.address])

    expect(lookCountOf(states, new Set(states.map((state) => state.address))).text)
      .toBe(`${ states.length } check-ups`)

    expect(lookCountOf([first], one).text).toBe('1 check-up')
    expect(lookCountOf([first]).text).toBe('1 unwell')
    expect(lookCountOf(states, two).text).toBe(`2 check-ups, ${ states.length - 2 } unwell`)

    expect(lookCountOf([], one).text).toBeNull()
  })

  // The tester read DRIP's "My pools are draining" on day 2 as not counted: it is one of the
  // header's 4 (MRKT and SUSD wait for a check-up, POND and DRIP are the 2 unwell). DRIP spoke,
  // so it got no red dot.
  it('counts DRIP on sample day 2, whose pools are draining', () => {
    const states = statesOn(2)
    const drip = states.find((state) => state.symbol === 'DRIP')
    const troubled = states.filter(needsALook).map((state) => state.symbol).sort()

    expect(drip.conditions).toContain('thin')
    expect(troubled).toEqual(['DRIP', 'MRKT', 'POND', 'SUSD'])
  })

  // The desktop showed "3 unwell" next to "4 sick": a pet too sick to eat is unwell too, so the
  // header's one count holds every one of them.
  it('holds every pet too sick to eat, on every sample day', () => {
    const isTooSick = (state) => state.stage !== 'ghost' && state.appetite?.level === 'sick'

    for (let day = 1; day <= 14; day += 1) {
      const states = statesOn(day)
      const outside = states.filter(isTooSick).filter((state) => !needsALook(state))

      expect(outside).toEqual([])
    }
  })
})
