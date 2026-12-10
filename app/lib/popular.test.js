import { describe, expect, it } from 'vitest'
import { fixture } from '@/app/lib/coingecko/fixtures'
import { DAY } from '@/app/lib/format'
import { stageOf } from '@/app/lib/pet/engine/stage'
import {
  POPULAR_AUTHORITIES_AT,
  POPULAR_BOWL_LINE,
  POPULAR_COINS,
  POPULAR_TITLE,
  POPULAR_WALLET,
  POPULAR_WORTH_NOTE,
  isPopularWallet,
  popularDatesOf,
  popularHoldingsOf
} from '@/app/lib/popular'

// Coingecko's own answer for each coin on 2026-12-09: the mint its coin page lists for Solana,
// and the coin id the onchain token says it is. A copycat with the same ticker has another mint
// and no coin id, so it can never get in.
const RECORDED = fixture('popular-coins-dec9.json').coins

// Each mint account on Solana the same day: who can mint more and who can freeze accounts.
const AUTHORITIES = fixture('popular-authorities-dec9.json')

const NOW = Date.UTC(2026, 11, 9, 15)

const recordedOf = (coin) => RECORDED.find((row) => row.coinId === coin.coinId) ?? null

const wordCount = (text) => text.split(' ').length

describe('the popular coins', () => {
  it('say the bowl\'s USDC is pretend in 8 words or fewer, and mark every bag pretend', () => {
    const isPretend = (holding) => holding.pretend === true

    expect(POPULAR_BOWL_LINE).toMatch(/pretend/i)
    expect(wordCount(POPULAR_BOWL_LINE)).toBeLessThanOrEqual(8)
    expect(popularHoldingsOf(NOW).every(isPretend)).toBe(true)
  })

  it('take every mint from Coingecko, and each mint is the listed coin', () => {
    const rows = POPULAR_COINS.map((coin) => ({ coin, recorded: recordedOf(coin) }))

    expect(rows.every(({ recorded }) => recorded !== null)).toBe(true)
    rows.forEach(({ coin, recorded }) => {
      expect(coin.mint).toBe(recorded.coinPlatformMint)
      expect(recorded.onchainCoinId).toBe(coin.coinId)
      expect(coin.decimals).toBe(recorded.decimals)
    })

    expect(new Set(POPULAR_COINS.map((coin) => coin.mint)).size).toBe(POPULAR_COINS.length)
    expect(POPULAR_COINS.length).toBe(15)
  })

  it('pin each mint\'s authorities as its mint account on Solana said', () => {
    const accounts = new Map(AUTHORITIES.mints.map((row) => [row.mint, row]))
    const rows = POPULAR_COINS.map((coin) => ({ coin, account: accounts.get(coin.mint) }))

    rows.forEach(({ coin, account }) => {
      expect(coin.hasMintAuthority).toBe(account.mintAuthority !== null)
      expect(coin.hasFreezeAuthority).toBe(account.freezeAuthority !== null)
    })

    expect(POPULAR_AUTHORITIES_AT).toBe(Date.parse(AUTHORITIES.recordedAt))
  })

  it('size each bag like a small holder: $20 to $2,000, a few thousand in all', () => {
    const worthOf = (coin) => coin.amount * recordedOf(coin).priceUsd
    const worths = POPULAR_COINS.map(worthOf)
    const total = worths.reduce((sum, worth) => sum + worth, 0)

    worths.forEach((worth) => {
      expect(worth).toBeGreaterThanOrEqual(20)
      expect(worth).toBeLessThanOrEqual(2_000)
    })

    expect(total).toBeGreaterThan(2_000)
    expect(total).toBeLessThan(6_000)
  })

  it('give pets of every age but an egg, the same on any day', () => {
    const stagesOn = (now) => popularHoldingsOf(now).map((holding) => stageOf({ holding, now }))
    const later = NOW + 40 * DAY + 5 * 3_600_000

    expect(new Set(stagesOn(NOW))).toEqual(new Set(['baby', 'kid', 'adult', 'elder']))
    expect(stagesOn(later)).toEqual(stagesOn(NOW))
  })

  it('are holdings with no value yet, and their dates in place of the lookups', () => {
    const holdings = popularHoldingsOf(NOW)
    const dates = popularDatesOf(NOW)

    expect(holdings.map((holding) => holding.address)).toEqual(POPULAR_COINS.map((c) => c.mint))
    expect(holdings.every((holding) => holding.valueUsd === null)).toBe(true)
    expect(holdings.every((holding) => dates.get(holding.address) === holding.acquiredAt))
      .toBe(true)

    // The same dates all day, so every load of a day shows the same pets.
    expect(popularHoldingsOf(NOW + 3 * 3_600_000)).toEqual(holdings)
  })

  it('say the bags are pretend and the prices live, never that it is a wallet', () => {
    const words = [POPULAR_TITLE, POPULAR_WORTH_NOTE]

    expect(POPULAR_TITLE.split(' ').length).toBeLessThanOrEqual(8)
    expect(words.every((text) => /pretend/i.test(text))).toBe(true)
    expect(words.every((text) => /live/i.test(text))).toBe(true)
    expect(words.some((text) => /wallet/i.test(text))).toBe(false)
    expect(isPopularWallet(POPULAR_WALLET)).toBe(true)
    expect(isPopularWallet('demo')).toBe(false)
  })
})
