import { describe, expect, it } from 'vitest'
import {
  emptyWordsOf,
  heldBackLineOf,
  noDataLineOf,
  noteLinesOf,
  stillCheckingOf
} from '@/app/components/habitat/scanNotes'

const TOTALS = {
  valueUsd: 0,
  smallTokens: 0,
  smallTokensValueUsd: 0,
  unchecked: 0,
  neverChecked: 0,
  unlisted: 0
}

// totals.counting as app/lib/habitat/summary.js sets it.
const habitatOf = ({ phase = 'full', plan = 'pro', unavailable = [], ...totals } = {}) => {
  const all = { ...TOTALS, ...totals }
  const counting = phase !== 'full' || all.unchecked > all.neverChecked

  return { phase, plan, unavailable, totals: { ...all, counting } }
}

const FINAL_WORDS = /no tokens with a market|has stopped trading|have stopped trading|have a market/

describe('emptyWordsOf', () => {
  it('says it is still checking while the scan streams, never a final line', () => {
    const streaming = habitatOf({ phase: 'partial', unchecked: 40 })
    const words = emptyWordsOf({ habitat: streaming, ghosts: 3 })

    expect(words.kind).toBe('checking')
    expect(words.text).toContain('Still checking 40 tokens')
    expect(words.text).not.toMatch(FINAL_WORDS)
  })

  it('keeps checking after the scan while tokens wait for the next polls', () => {
    const done = habitatOf({ unchecked: 12, neverChecked: 2 })

    expect(stillCheckingOf(done)).toBe(10)
    expect(emptyWordsOf({ habitat: done, ghosts: 0 }).kind).toBe('checking')
  })

  it('only says the final lines when every token it will check is checked', () => {
    const done = habitatOf({ unchecked: 5, neverChecked: 5 })

    expect(emptyWordsOf({ habitat: done, ghosts: 2 }).kind).toBe('ghosts')
    expect(emptyWordsOf({ habitat: done, ghosts: 0 }).kind).toBe('nobody')
  })
})

describe('noteLinesOf', () => {
  it('words the checking line by how far the scan is', () => {
    const streaming = noteLinesOf(habitatOf({ phase: 'quick', unchecked: 3 }))
    const done = noteLinesOf(habitatOf({ unchecked: 3 }))

    expect(streaming).toEqual(['Still checking 3 tokens…'])
    expect(done[0]).toBe('3 tokens left to check. Keep this page open.')
  })

  it('only blames the free API on the public plan', () => {
    const lines = (plan) => noteLinesOf(habitatOf({
      plan,
      unchecked: 7,
      neverChecked: 7,
      unavailable: plan === 'pro' ? [] : ['Holder trend', 'News']
    })).join(' ')

    expect(lines('public')).toContain('free CoinGecko API\'s limits')
    expect(lines('public')).toContain('free CoinGecko API with no key')
    expect(lines('demo')).not.toContain('free CoinGecko API')
    expect(lines('demo')).toContain('free CoinGecko Demo key')
    expect(lines('pro')).not.toMatch(/free|slow|paid/i)
    expect(lines('pro')).toContain('7 more tokens not checked, past the number this app checks')
  })

  it('never says wallet, so it fits the sample and the popular coins', () => {
    const habitats = [
      habitatOf({ phase: 'quick' }),
      habitatOf({ phase: 'quick', unchecked: 3 }),
      habitatOf({ noData: 2 }),
      habitatOf({ unlisted: 2, smallTokens: 1 })
    ]

    const lines = habitats.flatMap((habitat) => [
      ...noteLinesOf(habitat),
      emptyWordsOf({ habitat, ghosts: 0 }).text,
      emptyWordsOf({ habitat, ghosts: 2 }).text
    ])

    expect(lines.join(' ')).not.toMatch(/wallet/i)
  })

  it('says nothing when every token is checked and shown', () => {
    expect(noteLinesOf(habitatOf())).toEqual([])
  })

  it('holds back the small token and unlisted counts while counting', () => {
    const counts = { smallTokens: 4, smallTokensValueUsd: 12, unlisted: 3, noData: 2 }
    const counting = noteLinesOf(habitatOf({ phase: 'quick', ...counts }))
    const done = noteLinesOf(habitatOf(counts))

    expect(counting).toEqual(['Still counting the other tokens here, a few seconds more…'])
    expect(done).toEqual([
      'Plus 4 small tokens worth $12 in total, not shown as pets.',
      '3 tokens not on CoinGecko, left out.',
      '2 coins had no data right now, left out of the worth.'
    ])
  })

  it('keeps the counts once the habitat has counted this wallet', () => {
    const refreshing = habitatOf({ phase: 'quick', unlisted: 1 })

    expect(noteLinesOf(refreshing, false)).toEqual(['1 token not on CoinGecko, left out.'])
  })
})

describe('noDataLineOf', () => {
  it('counts the coins with no data, or nothing', () => {
    expect(noDataLineOf(habitatOf({ noData: 1 }))).toBe('1 coin had no data right now')
    expect(noDataLineOf(habitatOf())).toBeNull()
    expect(noDataLineOf({})).toBeNull()
  })

  it('gives an empty field its own words when only no-data coins are left', () => {
    const words = emptyWordsOf({ habitat: habitatOf({ noData: 2 }), ghosts: 0 })

    expect(words.kind).toBe('noData')
    expect(words.text).toContain('no answer for 2 coins')
  })
})

describe('heldBackLineOf', () => {
  it('counts the coins held back while they are checked, or nothing', () => {
    expect(heldBackLineOf(habitatOf({ checking: 3 }))).toBe('plus 3 still checking')
    expect(heldBackLineOf(habitatOf())).toBeNull()
    expect(heldBackLineOf({})).toBeNull()
  })

  it('never calls the field empty while coins are held back', () => {
    const words = emptyWordsOf({ habitat: habitatOf({ checking: 2 }), ghosts: 0 })

    expect(words.kind).toBe('checking')
  })
})
