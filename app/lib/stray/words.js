import { formatChange, formatUsd } from '@/app/lib/format'

// What the day's stray says. It is a coin nobody picked, so no line here may read as a tip.

export const STRAY_TAG = 'Stray'

export const STRAY_WORDS = {
  label: 'Today\'s stray',
  title: (symbol) => `${ symbol } wandered in`,
  about: (name) => {
    return `${ name } is a small coin on Solana that you do not hold. One stray comes by a day.`
  },
  ask: 'Before feeding a coin like this, read its check-up: the numbers that show how safe it ' +
    'looks. Try one.',
  treat: '+1 treat for reading it right.',
  done: 'You checked today\'s stray. A new one comes by tomorrow.',
  health: (health) => `Its health is ${ health } out of 100.`,
  open: 'See its full check-up',
  picked: 'Picked by today\'s date from the 20 small coins on Solana that traded the most in ' +
    '24 hours, found with CoinGecko\'s coin filter. Nobody chose it, and it is not a tip.'
}

/**
 * The three numbers under the stray's name, from the coin filter's answer. A number CoinGecko
 * did not give is left out.
 * @param {{ marketCapUsd: number|null, volume24hUsd: number|null, change24h: number|null }} stray
 */
export const strayFactRowsOf = (stray) => {
  const rows = [
    { key: 'marketCap', label: 'Market cap', value: stray.marketCapUsd, show: formatUsd },
    { key: 'volume', label: 'Traded in 24 hours', value: stray.volume24hUsd, show: formatUsd },
    { key: 'change', label: 'Price in 24 hours', value: stray.change24h, show: formatChange }
  ]

  return rows
    .filter((row) => Number.isFinite(row.value))
    .map(({ key, label, value, show }) => ({ key, label, text: show(value) }))
}
