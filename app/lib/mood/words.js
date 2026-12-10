// What the market mood sheet says. Plain and short: it shows how the whole market feels and what
// happened this year, never which days to buy on or what to buy or sell.

export const MOOD_WORDS = {
  extreme_fear: { label: 'Extreme fear', line: 'The whole market is very scared today.' },
  fear: { label: 'Fear', line: 'The whole market is a bit scared today.' },
  neutral: { label: 'Neutral', line: 'The whole market is calm today.' },
  greed: { label: 'Greed', line: 'The whole market is feeling brave today.' },
  extreme_greed: { label: 'Extreme greed', line: 'The whole market is very excited today.' }
}

/**
 * "Extreme fear · 14 of 100", or null for a mood that is not known.
 * @param {string|null} mood
 * @param {number} value
 */
export const moodHeadOf = (mood, value) => {
  const words = MOOD_WORDS[mood]

  return words ? `${ words.label } · ${ Math.round(value) } of 100` : null
}

export const QUIZ_WORDS = {
  title: 'Today\'s question',
  ask: (symbol) => `Over the last year, when was ${ symbol } cheaper to feed?`,
  low: 'The frog\'s 30 lowest days',
  high: 'Its 30 highest days',
  paidHead: (symbol) => `Average ${ symbol } price on those days`,
  every: 'Every day',
  cheapest: 'Cheapest',
  close: 'The plan never checks the frog.',
  source: 'Past daily prices and the Fear and Greed index, from the CoinGecko API. They say ' +
    'nothing about next year.',
  tomorrow: 'A new question tomorrow.'
}

const RESULT_ROWS = [
  { isMatch: ({ answer }) => answer === 'tie', line: () => 'About the same, so both count.' },
  { isMatch: ({ right, treats }) => right && treats > 0, line: () => 'Right! +1 treat.' },
  { isMatch: ({ right }) => right, line: () => 'Right!' },
  { isMatch: () => true, line: () => 'Not this time.' }
]

/**
 * The line after a tap: "Right! +1 treat.", "Not this time.", or the tie's line.
 * @param {{ answer: string, right: boolean, treats: number }} result
 */
export const resultLineOf = (result) => RESULT_ROWS.find((row) => row.isMatch(result)).line()

export const CREDIT_LINE = 'CoinGecko Fear and Greed index.'
