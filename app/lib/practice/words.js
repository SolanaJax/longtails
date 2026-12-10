import { formatPrice, plural } from '@/app/lib/format'
import { formatCoins } from '@/app/lib/school/numbers'

// The practice plan's words. Each line is true whatever the market did: none says the plan is
// winning or what it would have made.

const coinsText = (coins) => `${ formatCoins(coins) } ${ coins === 1 ? 'coin' : 'coins' }`

// "6 pretend dollars bought 41.2 coins. Average price: $0.146."
export const spentLine = ({ spent, coins, average }) => {
  const bought = `${ plural(spent, 'pretend dollar') } bought ${ coinsText(coins) }.`

  return `${ bought } Average price: ${ formatPrice(average) }.`
}

// "Plain average of the 6 prices: $0.149. Cheap days bought more coins."
export const plainLine = ({ prices, plainAverage }) => {
  const plain = `Plain average of the ${ prices } prices: ${ formatPrice(plainAverage) }.`

  return `${ plain } Cheap days bought more coins.`
}

export const UNDER_AVERAGE = [
  'The price is under your average.',
  'A plan gives a fair average.',
  'It does not stop a fall.'
].join(' ')

// "No price for 2 days, so those days were skipped."
export const skippedLine = (count) => {
  const which = count === 1 ? 'that day was' : 'those days were'

  return `No price for ${ plural(count, 'day') }, so ${ which } skipped.`
}

const MILESTONE_OPENERS = { 7: 'A week in', 30: 'A month in' }

const rangeOf = (low, high) => {
  const [lowText, highText] = [formatPrice(low), formatPrice(high)]

  return lowText === highText
    ? `Every price was ${ lowText }.`
    : `Prices ran from ${ lowText } to ${ highText }.`
}

// "A week in: 7 pretend dollars bought 48.1 coins. Prices ran from $0.12 to $0.17."
export const milestoneLine = ({ days, spent, coins, low, high }) => {
  const bought = `${ plural(spent, 'pretend dollar') } bought ${ coinsText(coins) }.`

  return `${ MILESTONE_OPENERS[days] }: ${ bought } ${ rangeOf(low, high) }`
}
