// Errors meant for people. A route may show `error.message` when `isPlainError(error)` is true.
// Anything else can carry internal details (like the RPC URL) and should become a generic message.
export const plainError = (message, details = {}) => {
  const error = new Error(message)
  error.plain = true
  error.details = details

  return error
}

export const isPlainError = (error) => error?.plain === true

const SIMULATION_ERRORS = [
  {
    match: /AccountNotFound|InsufficientFundsForFee|insufficient lamports/i,
    message: 'This wallet does not have enough SOL to pay the network fee.'
  },
  {
    match: /SlippageToleranceExceeded|0x1771|"Custom":"?6001\b/i,
    message: 'The price moved while preparing the sale. Please try again.'
  },
  {
    match: /Account is frozen|0x11\b|"Custom":"?17\b/i,
    message: 'This token account is frozen, so it cannot move.'
  },
  {
    match: /insufficient funds|0x1\b|"Custom":"?1\b/i,
    message: 'The wallet no longer holds enough of this token.'
  }
]

const bigintSafe = (key, value) => typeof value === 'bigint' ? value.toString() : value

export const simulationMessageOf = ({ error, logs = [] }) => {
  const text = [JSON.stringify(error, bigintSafe), ...(logs || [])].join('\n')
  const known = SIMULATION_ERRORS.find((row) => row.match.test(text))

  return known
    ? known.message
    : 'The network rejected this transaction in a test run, so it was not sent to your wallet.'
}
