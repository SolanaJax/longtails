import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FrogBadge, WeatherFrog, moodOf } from '@/app/components/mood/WeatherFrog'

// CoinGecko's bands: the lowest and highest value of each mood.
const BANDS = [
  ['extreme_fear', 0, 30],
  ['fear', 31, 45],
  ['neutral', 46, 55],
  ['greed', 56, 70],
  ['extreme_greed', 71, 100]
]

describe('the weather frog mood', () => {
  it('follows the bands at both ends of each', () => {
    BANDS.forEach(([mood, low, high]) => {
      expect(moodOf(low), String(low)).toBe(mood)
      expect(moodOf(high), String(high)).toBe(mood)
    })
  })

  it('rounds a value between two bands to the nearest whole value', () => {
    expect(moodOf(30.4)).toBe('extreme_fear')
    expect(moodOf(30.6)).toBe('fear')
  })

  it('is null for a value that is not known or out of range', () => {
    const unknown = [null, undefined, NaN, -1, 101, '50']

    unknown.forEach((value) => expect(moodOf(value), String(value)).toBeNull())
  })
})

const frogOf = (props) => renderToStaticMarkup(createElement(WeatherFrog, props))

const badgeOf = (props) => renderToStaticMarkup(createElement(FrogBadge, props))

describe('the weather frog drawing', () => {
  it('moves the frog with the value, also inside one band', () => {
    expect(frogOf({ value: 14 })).not.toEqual(frogOf({ value: 28 }))
    expect(frogOf({ value: 0 })).not.toEqual(frogOf({ value: 100 }))
    expect(badgeOf({ value: 0 })).not.toEqual(badgeOf({ value: 100 }))
  })

  it('says the value and the mood, or that it is not known yet', () => {
    expect(frogOf({ value: 14 })).toContain('14: extreme fear')
    expect(frogOf({ value: null })).toContain('not known yet')
  })

  it('draws in whole grid pixels at the sizes asked for', () => {
    const frog = frogOf({ value: 50, size: 160 })
    const badge = badgeOf({ value: 50, size: 40 })

    expect(frog).toContain('height="160"')
    expect(badge).toContain('height="39"')
  })
})
