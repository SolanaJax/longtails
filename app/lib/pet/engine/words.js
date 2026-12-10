import {
  HOUR,
  MINUTE,
  formatDuration,
  formatPercent,
  formatUsd,
  formatWindow,
  plural
} from '@/app/lib/format'

// Small phrases the headline and the vitals share.

const YESTERDAY_FROM_HOURS = 20
const YESTERDAY_TO_HOURS = 30

// 'up 18%', 'down 3.4%', or null when the move rounds to nothing.
export const moveWords = (change) => {
  const amount = formatPercent(Math.abs(change))

  if (amount === '0%' || amount === '<0.1%') return null

  return change > 0
    ? `up ${ amount }`
    : `down ${ amount }`
}

// For sentences: '<0.1%' reads badly in the middle of one.
export const percentWords = (value) => {
  const text = formatPercent(value)

  return text === '<0.1%' ? 'less than 0.1%' : text
}

// What a few wallets sold against the money in its pools. Sellers can take more in an hour than
// its pools hold at the end of it, when buyers fill the pools back up in between: "169% of the
// money in its pools" reads as a mistake, so past all of it the pools' dollars are named.
export const soldShareWords = (share, liquidity) => {
  return share > 1
    ? `more than the ${ formatUsd(liquidity) } in its pools now`
    : `${ percentWords(share * 100) } of the money in its pools`
}

// A bag against all the money in its pools, as a share or, past 100%, as a number of times.
export const bagShareWords = (share) => {
  if (share <= 100) return `${ percentWords(share) } of the money in its pools`

  const times = share / 100
  const shown = times < 10 ? times.toFixed(1).replace(/\.0$/, '') : String(Math.round(times))

  return `about ${ shown } times all the money in its pools`
}

export const sinceWords = (sinceMs) => {
  const hours = sinceMs / HOUR
  const aboutADay = hours >= YESTERDAY_FROM_HOURS && hours <= YESTERDAY_TO_HOURS

  return aboutADay
    ? 'since yesterday'
    : `in ${ formatWindow(sinceMs) }`
}

export const windowWords = (windowMinutes) => {
  if (windowMinutes === null) return 'recent trades'

  return formatWindow(windowMinutes * MINUTE)
}

// '2 seconds', '4 minutes': how long a short list of trades covers.
export const coveredWords = (windowMinutes) => {
  const seconds = Math.max(1, Math.round(windowMinutes * 60))

  return seconds < 60
    ? plural(seconds, 'second')
    : formatDuration(windowMinutes * MINUTE)
}

// '2.4 times', or null when there is nothing to compare against.
export const timesWords = (amount, base) => {
  if (!(base > 0)) return null

  const ratio = Math.round(amount / base * 10) / 10

  return `${ ratio } times`
}

export const shortAddress = (address) => {
  const text = String(address ?? '')

  if (text.length <= 10) return text || 'Unknown token'

  return `${ text.slice(0, 4) }…${ text.slice(-4) }`
}

// 'Launched 40 minutes ago, and the price is down 2.2% since then.'
export const sinceLaunchWords = (launchedMsAgo, change) => {
  const launched = `Launched ${ formatDuration(launchedMsAgo) } ago`
  const move = change === null ? null : moveWords(change)

  return move
    ? `${ launched }, and the price is ${ move } since then.`
    : `${ launched }, and the price has barely moved since then.`
}

// 'A', 'A and B', 'A, B and C'.
export const andWords = (items) => {
  if (items.length <= 1) return items.join('')

  return `${ items.slice(0, -1).join(', ') } and ${ items.at(-1) }`
}
