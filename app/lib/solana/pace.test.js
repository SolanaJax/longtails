import { describe, expect, it } from 'vitest'
import { createPacer } from '@/app/lib/solana/pace'

describe('createPacer', () => {
  it('spaces calls out and turns callers away when the wait gets too long', async () => {
    const waits = []
    const turn = createPacer({
      gapMs: () => 2_000,
      maxWaitMs: 5_000,
      now: () => 10_000,
      wait: async (ms) => waits.push(ms)
    })

    const answers = []
    for (let index = 0; index < 5; index++) answers.push(await turn())

    expect(answers).toEqual([true, true, true, false, false])
    expect(waits).toEqual([0, 2_000, 4_000])
  })

  it('frees up again as time passes', async () => {
    let clock = 0
    const turn = createPacer({
      gapMs: () => 2_000,
      maxWaitMs: 1_000,
      now: () => clock,
      wait: async () => {}
    })

    expect(await turn()).toBe(true)
    expect(await turn()).toBe(false)

    clock = 2_000
    expect(await turn()).toBe(true)
  })
})
