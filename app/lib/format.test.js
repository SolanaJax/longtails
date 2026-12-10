import { describe, expect, it } from 'vitest'
import {
  DAY,
  HOUR,
  MINUTE,
  formatCents,
  formatChange,
  formatCount,
  formatDuration,
  formatPercent,
  formatPrice,
  formatPriceFull,
  formatUsd,
  formatLocalDay,
  formatWindow,
  maskName,
  plural
} from '@/app/lib/format'

const MISSING = [null, undefined, NaN, Infinity, '12']

describe('formatUsd', () => {
  it.each([
    [0, '$0'],
    [0.004, '<$0.01'],
    [0.42, '$0.42'],
    [5, '$5.00'],
    [9.99, '$9.99'],
    [12.4, '$12'],
    [120, '$120'],
    [999.4, '$999'],
    [999.6, '$1K'],
    [1000, '$1K'],
    [41_000, '$41K'],
    [41_234, '$41.2K'],
    [999_960, '$1M'],
    [1_234_567, '$1.2M'],
    [61_000_000, '$61M'],
    [3_400_000_000, '$3.4B'],
    [2_100_000_000_000, '$2.1T'],
    [-41_234, '-$41.2K']
  ])('%s is %s', (value, expected) => {
    expect(formatUsd(value)).toBe(expected)
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatUsd(value)).toBe('unknown')
  })
})

describe('formatCents', () => {
  it.each([
    [0, '$0.00'],
    [0.4, '$0.40'],
    [10.21, '$10.21'],
    [10.214, '$10.21'],
    [999.99, '$999.99'],
    [999.996, '$1,000'],
    [1_250.4, '$1,250'],
    [-3.5, '-$3.50']
  ])('%s is %s', (value, expected) => {
    expect(formatCents(value)).toBe(expected)
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatCents(value)).toBe('unknown')
  })
})

describe('formatPrice', () => {
  // From 4 zeros after the point the zeros are counted, as many crypto apps print them.
  it.each([
    [0.00001834, '$0.00001834', '$0.0₄1834'],
    [0.00000008, '$0.00000008', '$0.0₇8'],
    [0.000000012345, '$0.000000012', '$0.0₇12'],
    [0.0000000006577, '$0.00000000066', '$0.0₉66'],
    [0.00000099, '$0.00000099', '$0.0₆99'],
    [0.000001234, '$0.000001234', '$0.0₅1234'],
    [0.000010855, '$0.00001086', '$0.0₄1086'],
    [0.000123, '$0.000123', '$0.000123'],
    [-0.000000064, '-$0.000000064', '-$0.0₇64']
  ])('%s is %s in full and %s on screen', (value, full, short) => {
    expect(formatPriceFull(value)).toBe(full)
    expect(formatPrice(value)).toBe(short)
  })

  it.each([
    [0, '$0'],
    [0.035035, '$0.03504'],
    [0.0031, '$0.0031'],
    [0.9998, '$0.9998'],
    [0.962, '$0.962'],
    [0.5, '$0.50'],
    [1, '$1.00'],
    [1.012, '$1.012'],
    [5.4321, '$5.432'],
    [12.345, '$12.35'],
    [123.4, '$123.40'],
    [97_123.4, '$97,123']
  ])('%s is %s', (value, expected) => {
    expect(formatPrice(value)).toBe(expected)
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatPrice(value)).toBe('unknown')
  })
})

describe('formatPercent', () => {
  it.each([
    [34.2, '34%'],
    [34.6, '35%'],
    [9.94, '9.9%'],
    [9.96, '10%'],
    [1.23, '1.2%'],
    [2, '2%'],
    [0, '0%'],
    [0.04, '<0.1%'],
    [-0.04, '0%'],
    [-3.45, '-3.5%'],
    [-58.7, '-59%']
  ])('%s is %s', (value, expected) => {
    expect(formatPercent(value)).toBe(expected)
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatPercent(value)).toBe('unknown')
  })
})

describe('formatChange', () => {
  it.each([
    [18, '+18%'],
    [1.23, '+1.2%'],
    [-3.4, '-3.4%'],
    [-55, '-55%'],
    [0, '0%'],
    [0.01, '0%'],
    [-0.04, '0%']
  ])('%s is %s', (value, expected) => {
    expect(formatChange(value)).toBe(expected)
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatChange(value)).toBe('unknown')
  })
})

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [6, '6'],
    [4650, '4,650'],
    [4_000_000, '4,000,000'],
    [72.6, '73']
  ])('%s is %s', (value, expected) => {
    expect(formatCount(value)).toBe(expected)
  })

  it('is unknown without a number', () => {
    expect(formatCount(null)).toBe('unknown')
  })
})

describe('formatDuration', () => {
  it.each([
    [30 * 1000, 'less than a minute'],
    [MINUTE, '1 minute'],
    [30 * MINUTE, '30 minutes'],
    [HOUR, '1 hour'],
    [5 * HOUR, '5 hours'],
    [DAY - 1, '23 hours'],
    [DAY, '1 day'],
    [3 * DAY, '3 days'],
    [59 * DAY, '59 days'],
    [60 * DAY, '2 months'],
    [364 * DAY, '12 months'],
    [365 * DAY, '1 year'],
    [800 * DAY, '2 years']
  ])('%s ms is %s', (value, expected) => {
    expect(formatDuration(value)).toBe(expected)
  })

  it('is unknown without a number', () => {
    expect(formatDuration(null)).toBe('unknown')
  })
})

describe('formatWindow', () => {
  it.each([
    [HOUR, 'the last hour'],
    [DAY, 'the last day'],
    [30 * MINUTE, 'the last 30 minutes'],
    [5 * HOUR, 'the last 5 hours']
  ])('%s ms is %s', (value, expected) => {
    expect(formatWindow(value)).toBe(expected)
  })

  it('is unknown without a number', () => {
    expect(formatWindow(null)).toBe('unknown')
  })
})

describe('plural', () => {
  it('uses the single word for one', () => {
    expect(plural(1, 'trade')).toBe('1 trade')
    expect(plural(0, 'trade')).toBe('0 trades')
    expect(plural(2, 'story', 'stories')).toBe('2 stories')
    expect(plural(1200, 'wallet')).toBe('1,200 wallets')
  })
})

describe('maskName', () => {
  it.each([
    ['FUCKCOIN', 'F***COIN'],
    ['Sh1t Token', 'S*** Token'],
    ['$HIT', '$***'],
    ['big ass coin', 'big a** coin'],
    ['N1GGA', 'N****'],
    ['retarded dog', 'r*****ed dog'],
    ['🐸 fuck', '🐸 f***'],
    ['GoFuckYourSelfGayAss', 'GoF***YourSelfGayA**'],
    ['BigAss Inu', 'BigA** Inu']
  ])('masks %s as %s', (name, masked) => {
    expect(maskName(name)).toBe(masked)
  })

  it.each([
    'Bonk',
    'class',
    'Hitchcock',
    'assassin',
    'Raccoon',
    'Pakistan',
    'Shiba',
    'MyClass',
    'Grape',
    'Gaya',
    '$GAY',
    'TitanCoin'
  ])(
    'leaves %s as it is',
    (name) => {
      expect(maskName(name)).toBe(name)
    }
  )

  it('keeps the length and passes a missing name through', () => {
    expect(maskName('shitshit').length).toBe(8)
    expect(maskName(null)).toBeNull()
    expect(maskName('')).toBe('')
  })
})

describe('formatLocalDay', () => {
  it('shows the day in the person\'s own time zone', () => {
    const lateInBerlin = Date.UTC(2026, 11, 7, 23, 30)

    expect(formatLocalDay(lateInBerlin, 'UTC')).toBe('Dec 7')
    expect(formatLocalDay(lateInBerlin, 'Europe/Berlin')).toBe('Dec 8')
    expect(formatLocalDay(lateInBerlin, 'America/New_York')).toBe('Dec 7')
  })

  it.each(MISSING)('%s is unknown', (value) => {
    expect(formatLocalDay(value)).toBe('unknown')
  })
})
