import { describe, expect, it } from 'vitest'
import { LIMITS, createLimiter, visitorOf } from '@/app/lib/api/limit'

describe('createLimiter', () => {
  it('gives each visitor their own budget per window', () => {
    const allow = createLimiter({ max: 2, maxTotal: 100, windowMs: 60_000 })

    expect(allow('a', 0)).toBe(true)
    expect(allow('a', 1)).toBe(true)
    expect(allow('a', 2)).toBe(false)
    expect(allow('b', 3)).toBe(true)
    expect(allow('a', 60_001)).toBe(true)
  })

  it('does not count refused calls against the visitor', () => {
    const allow = createLimiter({ max: 1, maxTotal: 100, windowMs: 1_000 })

    expect(allow('a', 0)).toBe(true)
    expect(allow('a', 500)).toBe(false)
    expect(allow('a', 1_000)).toBe(true)
  })

  it('holds a shared budget that made-up visitors cannot get past', () => {
    const allow = createLimiter({ max: 2, maxTotal: 5, windowMs: 60_000 })
    const madeUp = Array.from({ length: 20 }, (_, index) => `fake-${ index }`)
    const answers = madeUp.map((key, index) => allow(key, index))

    expect(answers.filter(Boolean)).toHaveLength(5)
    expect(allow('real', 30)).toBe(false)
    expect(allow('real', 60_005)).toBe(true)
  })

  it('never resets everyone when the visitor table is full', () => {
    const allow = createLimiter({ max: 1, maxTotal: 1_000_000, windowMs: 60_000 })

    for (let index = 0; index < 10_100; index += 1) allow(`fake-${ index }`, 1)

    // The visitors seen most recently keep their counts
    expect(allow('fake-10099', 2)).toBe(false)
    expect(allow('fake-5000', 2)).toBe(false)
  })

  it('drops the visitors not seen for longest first', () => {
    const allow = createLimiter({ max: 1, maxTotal: 1_000_000, windowMs: 60_000 })

    expect(allow('first', 0)).toBe(true)

    for (let index = 0; index < 10_000; index += 1) allow(`fake-${ index }`, 1)

    expect(allow('first', 2)).toBe(true)
  })
})

describe('visitorOf', () => {
  const requestWith = (headers) => new Request('http://localhost/api/sell', { headers })

  it('prefers the headers the host sets over the one a client can fake', () => {
    const faked = { 'x-forwarded-for': '6.6.6.6' }

    expect(visitorOf(requestWith({ ...faked, 'x-vercel-forwarded-for': '1.2.3.4' })))
      .toBe('1.2.3.4')

    expect(visitorOf(requestWith({ ...faked, 'x-real-ip': '5.6.7.8' }))).toBe('5.6.7.8')
  })

  it('falls back to the first forwarded address, then a fixed name', () => {
    expect(visitorOf(requestWith({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4')
    expect(visitorOf(requestWith({ 'x-forwarded-for': ' , ' }))).toBe('local')
    expect(visitorOf(requestWith({}))).toBe('local')
  })
})

describe('LIMITS', () => {
  it('lets several habitat tabs poll and reload without being stopped', () => {
    const allow = createLimiter(LIMITS.habitat)
    const tabs = 5

    // Each tab catching up every 20 seconds for a minute, plus a fresh read after a sale
    const calls = Array.from({ length: tabs * 3 + tabs }, (_, index) => index * 1_000)

    expect(calls.every((time) => allow('visitor', time))).toBe(true)
  })

  it('sets a shared budget for every route', () => {
    Object.values(LIMITS).forEach((limit) => {
      expect(limit.maxTotal).toBeGreaterThan(limit.max)
    })
  })
})
