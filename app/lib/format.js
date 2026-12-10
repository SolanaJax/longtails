// Numbers for people. Every formatter returns 'unknown' for a missing or broken number.

export const UNKNOWN = 'unknown'

export const MINUTE = 60 * 1000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const USD_UNITS = [
  { suffix: 'T', size: 1e12 },
  { suffix: 'B', size: 1e9 },
  { suffix: 'M', size: 1e6 },
  { suffix: 'K', size: 1e3 }
]

const DURATION_UNITS = [
  { name: 'year', size: 365 * DAY, from: 365 * DAY },
  { name: 'month', size: 30 * DAY, from: 60 * DAY },
  { name: 'day', size: DAY, from: DAY },
  { name: 'hour', size: HOUR, from: HOUR },
  { name: 'minute', size: MINUTE, from: MINUTE }
]

const isKnown = (value) => Number.isFinite(value)

// Half rounds up, as a person would: 57.35 shows as 57.4. The stored number can be 57.3499...,
// so it is read to 12 digits first.
const roundTo = (value, decimals) => {
  const factor = 10 ** decimals

  return Math.round(Number((value * factor).toPrecision(12))) / factor
}

const withCommas = (value) => roundTo(value, 0).toLocaleString('en-US')

/**
 * A number kept to `digits` significant digits, half rounding up: 26.965 to 4 is 26.97.
 * @param {number} value
 * @param {number} digits
 */
export const roundSignificant = (value, digits) => {
  if (value === 0 || !isKnown(value)) return value

  const decimals = digits - 1 - Math.floor(Math.log10(Math.abs(value)))
  if (decimals < 0) return Math.round(value / 10 ** -decimals) * 10 ** -decimals

  return roundTo(value, decimals)
}

const signOf = (value) => (value < 0 ? '-' : '')

export const plural = (count, word, pluralWord = `${ word }s`) => {
  const text = count === 1 ? word : pluralWord

  return `${ withCommas(count) } ${ text }`
}

// Big amounts get a K, M, B or T with one decimal. 999.96K rounds up to 1M, not 1000K.
const compactUsd = (amount) => {
  const found = USD_UNITS.findIndex((unit) => amount >= unit.size)
  const index = found === -1 ? USD_UNITS.length - 1 : found
  const unit = USD_UNITS[index]
  const scaled = roundTo(amount / unit.size, 1)
  const biggerUnit = USD_UNITS[index - 1]

  const next = scaled >= 1000 && biggerUnit
    ? { unit: biggerUnit, scaled: roundTo(amount / biggerUnit.size, 1) }
    : { unit, scaled }

  return `$${ next.scaled }${ next.unit.suffix }`
}

const smallUsd = (amount) => {
  if (amount === 0) return '$0'
  if (amount < 0.01) return '<$0.01'
  if (amount < 10) return `$${ roundTo(amount, 2).toFixed(2) }`

  return `$${ roundTo(amount, 0) }`
}

/**
 * Dollars a player put in or holds, to the cent under $1,000: "$10.21", "$0.40", "$1,250".
 * A small bag that moved 2% has to show it.
 */
// Half a cent rounds up, as a person would: 273 × 0.5% = 1.365 shows as $1.37. toFixed reads the
// stored number, 1.36499..., and would show $1.36.
const centsUp = (amount) => Math.round(Number((amount * 100).toPrecision(12))) / 100

export const formatCents = (value) => {
  if (!isKnown(value)) return UNKNOWN

  const amount = Math.abs(value)
  const text = amount >= 999.995 ? withCommas(amount) : centsUp(amount).toFixed(2)

  return `${ signOf(value) }$${ text }`
}

export const formatUsd = (value) => {
  if (!isKnown(value)) return UNKNOWN

  const amount = Math.abs(value)
  const text = amount >= 999.5 ? compactUsd(amount) : smallUsd(amount)

  return `${ signOf(value) }${ text }`
}

const trimExtraZeros = (text) => text.replace(/(\.\d\d\d*?)0+$/, '$1')

// Under a millionth of a dollar the zeros are what a person reads, so two digits after them
// are enough: $0.00000000066.
const TINY_PRICE_BELOW = 1e-6

// Prices under $10 keep four significant digits, so memecoin prices stay readable, and tiny
// ones two.
const smallPrice = (price) => {
  const digits = price < TINY_PRICE_BELOW ? 2 : 4
  const magnitude = Math.floor(Math.log10(price))
  const decimals = Math.max(2, digits - 1 - magnitude)

  return trimExtraZeros(roundTo(price, decimals).toFixed(decimals))
}

const priceDigits = (price) => {
  if (price === 0) return '0'
  if (price >= 999.995) return withCommas(price)
  if (price >= 10) return roundTo(price, 2).toFixed(2)

  return smallPrice(price)
}

// From this many zeros after the point the zeros are counted, not printed: $0.00000000064 is
// $0.0₉64, the short form many crypto apps use. Nine zeros after the point, then 64.
export const COUNTED_ZEROS_FROM = 4

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'

const subscriptOf = (count) => [...String(count)].map((digit) => SUBSCRIPTS[digit]).join('')

/**
 * A printed price with its zeros after the point counted when there are 4 or more:
 * "$0.00000000064" is "$0.0₉64". Other prices are left as they are.
 * @param {string} printed From formatPriceFull
 */
export const shortZerosOf = (printed) => {
  const match = printed.match(/^(-?\$)0\.(0+)(\d+)$/)
  if (!match || match[2].length < COUNTED_ZEROS_FROM) return printed

  const [, sign, zeros, digits] = match

  return `${ sign }0.0${ subscriptOf(zeros.length) }${ digits }`
}

const COUNTED_ZEROS = /0\.0([₀-₉]+)/g

const countOf = (subscript) => {
  return Number([...subscript].map((digit) => SUBSCRIPTS.indexOf(digit)).join(''))
}

/**
 * Text with every counted-zeros price written out again: "$0.0₉64" is "$0.00000000064". For
 * reading printed prices back, as the tests do.
 * @param {string} text
 */
export const longZerosOf = (text) => text.replace(COUNTED_ZEROS, (_, subscript) => {
  return `0.${ '0'.repeat(countOf(subscript)) }`
})

/**
 * A price with every digit written out, "$0.00000000064": for a sum the player redoes by hand.
 * @param {number} value
 */
export const formatPriceFull = (value) => {
  if (!isKnown(value)) return UNKNOWN

  return `${ signOf(value) }$${ priceDigits(Math.abs(value)) }`
}

/**
 * A price for people, the same on every screen: "$0.01716", and a tiny one with its zeros
 * counted, "$0.0₉64" (shortZerosOf).
 * @param {number} value
 */
export const formatPrice = (value) => shortZerosOf(formatPriceFull(value))

// Under 10 keeps one decimal (1.2%), from 10 up it is a whole number (34%).
const roundPercent = (magnitude) => {
  const oneDecimal = roundTo(magnitude, 1)

  return oneDecimal >= 10
    ? Math.round(magnitude)
    : oneDecimal
}

export const formatPercent = (value) => {
  if (!isKnown(value)) return UNKNOWN

  const rounded = roundPercent(Math.abs(value))
  const tinyShare = rounded === 0 && value > 0

  if (tinyShare) return '<0.1%'
  if (rounded === 0) return '0%'

  return `${ signOf(value) }${ rounded }%`
}

export const formatChange = (value) => {
  if (!isKnown(value)) return UNKNOWN

  const rounded = roundPercent(Math.abs(value))

  if (rounded === 0) return '0%'

  const sign = value > 0 ? '+' : '-'

  return `${ sign }${ rounded }%`
}

export const formatCount = (value) => {
  if (!isKnown(value)) return UNKNOWN

  return withCommas(value)
}

export const formatDuration = (ms) => {
  if (!isKnown(ms)) return UNKNOWN

  const unit = DURATION_UNITS.find((row) => ms >= row.from)

  if (!unit) return 'less than a minute'

  return plural(Math.floor(ms / unit.size), unit.name)
}

const DAY_FORMATS = new Map()

const dayFormatOf = (timeZone) => {
  if (!DAY_FORMATS.has(timeZone)) {
    DAY_FORMATS.set(timeZone, new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone
    }))
  }

  return DAY_FORMATS.get(timeZone)
}

/**
 * A date a person reads, "Dec 8", in their own time zone (the browser's, or `timeZone` when
 * given). The rules keep counting UTC days (utcDayOf); this is only for showing a date.
 * @param {number} ms Unix ms
 * @param {string} [timeZone] An IANA zone such as 'Europe/Berlin'
 */
export const formatLocalDay = (ms, timeZone = undefined) => {
  if (!isKnown(ms)) return UNKNOWN

  return dayFormatOf(timeZone).format(new Date(ms))
}

// 'the last hour' reads better than 'the last 1 hour'.
export const formatWindow = (ms) => {
  if (!isKnown(ms)) return UNKNOWN

  const duration = formatDuration(ms)
  const single = duration.startsWith('1 ')

  return single
    ? `the last ${ duration.slice(2) }`
    : `the last ${ duration }`
}

// Words a token name must not show. Token names are picked by anyone, so a slur or a swear
// can arrive as a pet's name. ANYWHERE roots are masked inside longer words too ("FUCKCOIN");
// WHOLE words only on their own, since they hide inside harmless ones ("class", "Hitchcock").
const ANYWHERE = [
  'fuck',
  'shit',
  'cunt',
  'nigger',
  'nigga',
  'nigg',
  'faggot',
  'retard',
  'bitch',
  'whore',
  'tranny',
  'wetback',
  'beaner',
  'asshole',
  'bastard',
  'pussy',
  'twat',
  'wank',
  'bollock'
]

const WHOLE = [
  'ass',
  'fag',
  'fags',
  'dick',
  'dicks',
  'cock',
  'cocks',
  'piss',
  'prick',
  'slut',
  'sluts',
  'tit',
  'tits',
  'kike',
  'spic',
  'chink',
  'dyke',
  'coon',
  'gook',
  'paki',
  'nazi',
  'rape'
]

// Look-alike characters read as the letter they stand for, one for one, so the places stay.
const LOOK_ALIKES = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', $: 's', '@': 'a', '!': 'i' }

// One character in, one out: an emoji or a letter that lowers into two reads as a space.
const readCharAs = (char) => {
  const read = LOOK_ALIKES[char] ?? char.toLowerCase()

  return read.length === 1 ? read : ' '
}

const readAs = (chars) => chars.map(readCharAs).join('')

const ANYWHERE_PATTERN = new RegExp(ANYWHERE.join('|'), 'g')

const spansOf = (pattern, text) => {
  return [...text.matchAll(pattern)].map((match) => [match.index, match.index + match[0].length])
}

const isLetter = (char) => /\p{L}/u.test(char ?? '')

const isUpper = (char) => isLetter(char) && char !== char.toLowerCase()

const isLower = (char) => isLetter(char) && char !== char.toUpperCase()

// A capital after a small letter starts a new word too, so a joined name ("GoFuckYourSelf")
// reads as its words.
const isCaseStep = (chars, index) => isUpper(chars[index]) && isLower(chars[index - 1])

const startsWord = (chars, index) => !isLetter(chars[index - 1]) || isCaseStep(chars, index)

const endsWord = (chars, index) => !isLetter(chars[index]) || isCaseStep(chars, index)

const LONGEST_FIRST = [...WHOLE].sort((a, b) => b.length - a.length)

// WHOLE words standing on their own: between non-letters, or between the words of a joined name.
const wholeSpansOf = (chars, read) => chars.flatMap((_, index) => {
  if (!startsWord(chars, index)) return []

  const isWordHere = (word) => {
    return read.startsWith(word, index) && endsWord(chars, index + word.length)
  }

  const word = LONGEST_FIRST.find(isWordHere)

  return word ? [[index, index + word.length]] : []
})

/**
 * A token name or symbol with slurs and swear words masked: each matched word keeps its first
 * letter and the rest turns into asterisks, one per letter, so it stays the same length
 * ("F***COIN"). Anything else comes back as it was.
 * @param {string} text
 */
export const maskName = (text) => {
  if (typeof text !== 'string' || text === '') return text

  const chars = [...text]
  const read = readAs(chars)
  const spans = [...spansOf(ANYWHERE_PATTERN, read), ...wholeSpansOf(chars, read)]
  const isInside = (index) => ([from, to]) => index > from && index < to
  const isMasked = (index) => spans.some(isInside(index))

  return chars.map((char, index) => (isMasked(index) ? '*' : char)).join('')
}
