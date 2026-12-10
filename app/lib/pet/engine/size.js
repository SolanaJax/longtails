import { HEALTH_LIMITS } from '@/app/lib/pet/engine/thresholds'

// One market cap scale for every place that talks about a coin's size: the check-up's market
// cap row and health fact, the mood (a big coin's move counts for more) and the lessons. Each
// band has fixed words, so a coin is never "smaller" in one place and "that big" in another.
//
// Under $1B a coin is judged as it moves (moveFactor 1) and its size costs health. From $1B up
// its size costs nothing, and its moves are divided by moveFactor before they set its mood:
// big coins move less, so a 6% day on a $2B coin counts like 10% on a small one.

const { tinyBelow, badBelow, watchBelow } = HEALTH_LIMITS.marketCap

// `means` says what the size means for its price, as the end of a sentence.
const MOVES_LESS = 'so its price moves less than a small coin\'s'

export const SIZE_BANDS = [
  {
    key: 'huge',
    from: 10e9,
    words: 'one of the biggest coins',
    means: MOVES_LESS,
    moveFactor: 0.4
  },
  {
    key: 'big',
    from: watchBelow,
    words: 'a big coin',
    means: MOVES_LESS,
    moveFactor: 0.6
  },
  {
    key: 'mid',
    from: badBelow,
    words: 'a mid-size coin',
    means: 'so its price can swing harder than a coin worth over $1B',
    moveFactor: 1
  },
  {
    key: 'small',
    from: tinyBelow,
    words: 'a small coin',
    means: 'so a few sellers can move its price a lot',
    moveFactor: 1
  },
  {
    key: 'tiny',
    from: 0,
    words: 'a tiny coin',
    means: 'so a few sellers can crash it',
    moveFactor: 1
  }
]

/**
 * The size band of a coin worth `marketCapUsd` in all: { key, from, words, means, moveFactor },
 * key 'huge' ($10B and up), 'big' ($1B), 'mid' ($10M), 'small' ($1M) or 'tiny'. Null when the
 * market cap is not known.
 * @param {number|null} marketCapUsd
 */
export const sizeOf = (marketCapUsd) => {
  if (!Number.isFinite(marketCapUsd) || marketCapUsd < 0) return null

  return SIZE_BANDS.find((band) => marketCapUsd >= band.from)
}

/**
 * One sentence on a coin's size: "At $910M it is a mid-size coin, so its price can swing harder
 * than a coin worth over $1B." Null when the market cap is not known.
 * @param {number|null} marketCapUsd
 * @param {string} shown The market cap as the screen prints it
 */
export const sizeLineOf = (marketCapUsd, shown) => {
  const band = sizeOf(marketCapUsd)

  return band ? `At ${ shown } it is ${ band.words }, ${ band.means }.` : null
}

// A coin whose moves count for more than they read: $1B and up.
export const isScaledSize = (marketCapUsd) => (sizeOf(marketCapUsd)?.moveFactor ?? 1) < 1
