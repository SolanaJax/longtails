import { describe, expect, it } from 'vitest'
import {
  BURN_RULE,
  FEED_AMOUNT_RULE,
  FEED_OUTCOME_WORDS,
  feedWarningsOf,
  PRICE_FLOOR_NOTE,
  newAccountsText,
  otherSolText,
  shareWordsOf,
  tokenAmountText
} from '@/app/components/flows/words'

describe('tokenAmountText', () => {
  it('never shows a small amount as 0', () => {
    expect(tokenAmountText('0.0001')).toBe('0.0001')
    expect(tokenAmountText('0.000000123456')).toBe('0.0000001235')
    expect(tokenAmountText('0.5')).toBe('0.5')
  })

  it('rounds big amounts to 3 decimals with separators', () => {
    expect(tokenAmountText('50000000')).toBe('50,000,000')
    expect(tokenAmountText('1234.56789')).toBe('1,234.568')
    expect(tokenAmountText('0')).toBe('0')
  })
})

describe('BURN_RULE', () => {
  it('names every part of the rule with the numbers the code uses', () => {
    const parts = ['CoinGecko knows', '$500', '$1 or less', 'Jupiter', 'pool share', '10%']

    parts.forEach((part) => expect(BURN_RULE).toContain(part))
  })

  it('says what the code checks, not more', () => {
    expect(BURN_RULE).toContain('its data shows no pool')
    expect(BURN_RULE).toContain('mint is not controlled by a program')
    expect(BURN_RULE).not.toContain('says it is dead')
    expect(BURN_RULE).not.toContain('made by a program')
  })
})

describe('PRICE_FLOOR_NOTE', () => {
  it('says the network fee can still be paid when the sale stops', () => {
    expect(PRICE_FLOOR_NOTE).toContain('the sale stops')
    expect(PRICE_FLOOR_NOTE).toContain('network fee')
    expect(PRICE_FLOOR_NOTE).not.toContain('nothing changes')
  })
})

describe('shareWordsOf', () => {
  it('says "your bag" only when nothing of the token sits in another account', () => {
    expect(shareWordsOf({ fraction: 1, elsewhereAmount: '0' })).toBe('all of it')
    expect(shareWordsOf({ fraction: 0.25, elsewhereAmount: '0' })).toBe('a quarter of your bag')
  })

  it('names the main account and what is left in another one', () => {
    const quote = { fraction: 1, elsewhereAmount: '25000000000', elsewhereUiAmount: '250000' }

    expect(shareWordsOf(quote)).toBe(
      'all in your main account. 250,000 more sits in another account and is not sold'
    )
  })

  it('never says "all of it" when the other accounts are unknown', () => {
    expect(shareWordsOf({ fraction: 1, elsewhereAmount: null })).toBe('all in your main account')
    expect(shareWordsOf({ fraction: 0.5 })).toBe('half of your main account')
  })
})

describe('newAccountsText', () => {
  it('says nothing when the sale opens no account', () => {
    expect(newAccountsText({ newAccounts: 0, newAccountsRentSol: '0' })).toBe(null)
    expect(newAccountsText({})).toBe(null)
  })

  it('names one account and the SOL it holds', () => {
    expect(newAccountsText({ newAccounts: 1, newAccountsRentSol: '0.00203928' })).toBe(
      'This sale opens 1 new token account in your wallet. It holds about 0.002039 SOL, ' +
        'which you get back if you ever close it.'
    )
  })

  it('names several accounts and the SOL they hold together', () => {
    expect(newAccountsText({ newAccounts: 3, newAccountsRentSol: '0.00611784' })).toBe(
      'This sale opens 3 new token accounts in your wallet. Together they hold about ' +
        '0.006118 SOL, which you get back if you ever close them.'
    )
  })
})

describe('otherSolText', () => {
  const textFor = (lamports, sol) => otherSolText({
    otherSolCostLamports: lamports,
    otherSolCostSol: sol
  })

  it('says nothing for no other cost, or one of 100,000 lamports or less', () => {
    expect(textFor('0', '0')).toBe(null)
    expect(textFor('100000', '0.0001')).toBe(null)
    expect(otherSolText({})).toBe(null)
  })

  it('names the real amount when it is above 100,000 lamports', () => {
    expect(textFor('1346200', '0.0013462')).toBe(
      'This sale also costs about 0.001346 SOL on top of the network fee. Most likely the ' +
        'exchange opens an account for your wallet the first time you sell there.'
    )

    expect(textFor('2000000', '0.002')).toContain('about 0.002 SOL')
  })
})

describe('feedWarningsOf', () => {
  it('says nothing for a plain feed', () => {
    expect(feedWarningsOf({ priceImpactWarning: false, transferFeeBps: 0, newAccounts: 0 }))
      .toEqual([])
  })

  it('speaks about buying, the token\'s own fee and the new account', () => {
    const quote = {
      priceImpactWarning: true,
      priceImpactPct: 6.2,
      transferFeeBps: 420,
      newAccounts: 1,
      newAccountsRentSol: '0.00203928'
    }

    expect(feedWarningsOf(quote)).toEqual([
      'This buy pushes the price up by about 6.2%. A smaller feed would most likely get a ' +
        'better price per token.',
      'This token keeps 4.2% of every transfer. The amounts above already take that off.',
      'This feed opens 1 new token account in your wallet. It holds about 0.002039 SOL, ' +
        'which you get back if you ever close it.'
    ])
  })
})

describe('feed words', () => {
  it('names the feed and buying in the shared cost lines', () => {
    const cost = { otherSolCostLamports: '1346200', otherSolCostSol: '0.0013462' }

    expect(otherSolText(cost, 'feed')).toBe(
      'This feed also costs about 0.001346 SOL on top of the network fee. Most likely the ' +
        'exchange opens an account for your wallet the first time you buy there.'
    )

    expect(newAccountsText({ newAccounts: 2, newAccountsRentSol: '0.004' }, 'feed'))
      .toContain('This feed opens 2 new token accounts')
  })

  it('names the limits and each outcome', () => {
    const quote = { usd: '5.00', minimumReceivedUi: '2838740.8901' }

    expect(FEED_AMOUNT_RULE).toBe('A feed is $0.50 to $500.00.')
    expect(FEED_OUTCOME_WORDS.confirmed(quote))
      .toBe('Fed. You got at least 2,838,740.89 for $5.00.')

    expect(FEED_OUTCOME_WORDS.failed()).toContain('your USDC did not move')
  })
})
