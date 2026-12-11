import { describe, expect, it } from 'vitest'
import { STRAY_WORDS, strayFactRowsOf } from '@/app/lib/stray/words'

const wordsOf = (value) => (typeof value === 'function' ? value('BLZ') : value)

describe('STRAY_WORDS', () => {
  it('says the stray is no tip and never says to buy it', () => {
    const all = Object.values(STRAY_WORDS).map(wordsOf).join(' ')

    expect(STRAY_WORDS.picked).toMatch(/not a tip/)
    expect(all).not.toMatch(/\b(buy|should|recommend|gem|opportunity|undervalued)\b/i)
  })
})

describe('strayFactRowsOf', () => {
  it('shows the three numbers the way the rest of the app writes them', () => {
    const rows = strayFactRowsOf({ marketCapUsd: 2171722, volume24hUsd: 1547313, change24h: 8.99 })

    expect(rows).toEqual([
      { key: 'marketCap', label: 'Market cap', text: '$2.2M' },
      { key: 'volume', label: 'Traded in 24 hours', text: '$1.5M' },
      { key: 'change', label: 'Price in 24 hours', text: '+9%' }
    ])
  })

  it('leaves out a number CoinGecko did not give', () => {
    const rows = strayFactRowsOf({ marketCapUsd: null, volume24hUsd: 1547313, change24h: null })

    expect(rows.map((row) => row.key)).toEqual(['volume'])
  })
})
