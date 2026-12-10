import { describe, expect, it } from 'vitest'
import { walletOutcomeOf } from '@/app/components/flows/post'

const errorOf = (message, code, cause) => Object.assign(new Error(message), { code, cause })

describe('walletOutcomeOf', () => {
  it('is sure nothing was sent when the person or wallet said no', () => {
    const cases = [
      [errorOf('User rejected the request.', 4001), 'said no'],
      [errorOf('x', undefined, { code: -3, message: 'declined' }), 'said no'],
      [errorOf('No wallet', undefined, { code: 'ERROR_WALLET_NOT_FOUND' }), 'No wallet'],
      [errorOf('not submitted', undefined, { code: -4 }), 'did not send it'],
      [errorOf('Wallet not connected'), 'no longer connected'],
      [errorOf('Blockhash not found'), 'took too long'],
      [errorOf('Transaction simulation failed: insufficient lamports'), 'SOL']
    ]

    cases.forEach(([error, words]) => {
      const outcome = walletOutcomeOf(error, 'sell')

      expect(outcome.sent).toBe(false)
      expect(outcome.message).toContain(words)
    })
  })

  it('is sure nothing was sent when a popup was closed or the wallet never got the request', () => {
    // Wallet Standard mobile wraps the adapter error as `cause`, keeping its message
    const mobile = (code, message) => errorOf(message, undefined, { code, message })

    const cases = [
      [errorOf('User rejected the request.', 4001), 'closed your wallet or said no'],
      [errorOf('Popup closed'), 'closed your wallet or said no'],
      [errorOf('The user closed the window'), 'closed your wallet or said no'],
      [errorOf('Plugin Closed'), 'closed your wallet or said no'],
      [mobile('ERROR_ASSOCIATION_CANCELLED', 'Wallet connection cancelled by user'), 'said no'],
      [mobile('ERROR_SESSION_CLOSED', 'The wallet session was closed before connection.'),
        'never connected'],
      [mobile('ERROR_SESSION_TIMEOUT', 'Timed out waiting for the wallet to connect'),
        'never connected'],
      [mobile('ERROR_BROWSER_NOT_SUPPORTED', 'x'), 'never connected'],
      [mobile(-1, 'x'), 'could not take'],
      [mobile(-2, 'x'), 'could not take'],
      [mobile(-5, 'x'), 'could not take'],
      [errorOf('Transaction simulation failed: custom program error'), 'test-ran it first'],
      [errorOf('This was made for a different wallet, so nothing was sent.', 'WALLET_NOT_ASKED'),
        'different wallet'],
      [errorOf('Connect a wallet first, so nothing was sent.', 'WALLET_NOT_ASKED'),
        'Connect a wallet first']
    ]

    cases.forEach(([error, words]) => {
      const outcome = walletOutcomeOf(error, 'burn')

      expect(outcome.sent).toBe(false)
      expect(outcome.message).toContain(words)
    })
  })

  it('only says not sure when the request reached the wallet and the session broke', () => {
    const cause = (message) => ({ code: 'ERROR_SESSION_CLOSED', message })
    const mobile = (message) => errorOf(message, undefined, cause(message))
    const broken = [
      mobile('The wallet session closed before a response was received (1006: ).'),
      mobile('The wallet session encountered a transport error before a response was received.'),
      mobile('The wallet session dropped unexpectedly (1006: ).')
    ]

    broken.forEach((error) => expect(walletOutcomeOf(error, 'sell').sent).toBe('unknown'))
  })

  it('says it cannot tell when the wallet dropped out mid way', () => {
    const closed = errorOf('The wallet session closed before a response was received.')

    expect(walletOutcomeOf(closed, 'sell')).toEqual({
      sent: 'unknown',
      message: expect.stringContaining('If your tokens are still there')
    })

    expect(walletOutcomeOf(undefined, 'burn').message).toContain('Ghosts that are still there')
    expect(walletOutcomeOf(undefined, 'feed').message).toContain('If your USDC is still there')
  })
})
