'use client'

import { useState, useSyncExternalStore } from 'react'
import { play } from '@/app/lib/sound'
import { useWallet } from '@/app/lib/solana/wallet'

const NO_WALLET = {
  computer: 'No Solana wallet found in this browser. Add Phantom, Solflare or Backpack to it, ' +
    'then reload this page.',
  phone: 'No wallet app found here. Open this page in the browser inside your wallet app, ' +
    'like Phantom, Solflare or Backpack.'
}

const JUST_LOOKING = 'To just look, paste any wallet address instead. No wallet needed.'

const deviceOf = () => (window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer')
const computerOnServer = () => 'computer'
const neverChanges = () => () => {}

const NoWallet = ({ justLooking }) => {
  const device = useSyncExternalStore(neverChanges, deviceOf, computerOnServer)

  return (
    <div className='flex flex-col gap-2 text-sm'>
      <p className='font-bold'>{NO_WALLET[device]}</p>
      {justLooking && <p style={{ color: 'var(--ink-soft)' }}>{JUST_LOOKING}</p>}
    </div>
  )
}

// Inside a screen the user did not open to connect, "no wallet found" only shows once they try.
const AskFirst = ({ justLooking }) => {
  const [tried, setTried] = useState(false)
  if (tried) return <NoWallet justLooking={justLooking} />

  return (
    <button type='button' className='toy-button' onClick={() => setTried(true)}>
      Connect a wallet
    </button>
  )
}

const CANCELLED = 'The wallet did not connect. Please try again.'

/**
 * The list of wallets this browser has. Calls `onConnected(address)` after a connect.
 * `askFirst` waits for a click before saying no wallet was found; leave it off where the user
 * already clicked a connect button. `justLooking` adds the hint to paste an address instead.
 */
export const WalletPicker = ({ onConnected, askFirst = true, justLooking = false }) => {
  const { wallets, connect, connecting } = useWallet()
  const [problem, setProblem] = useState(null)

  const pick = async (name) => {
    setProblem(null)

    try {
      const address = await connect(name)
      if (address) play('hello')
      if (address) onConnected?.(address)
    } catch {
      play('nope')
      setProblem(CANCELLED)
    }
  }

  if (wallets.length === 0) {
    return askFirst
      ? <AskFirst justLooking={justLooking} />
      : <NoWallet justLooking={justLooking} />
  }

  return (
    <div className='flex flex-col gap-2'>
      {wallets.map((wallet) => (
        <button
          key={wallet.name}
          type='button'
          className='toy-button justify-start'
          disabled={connecting}
          onClick={() => pick(wallet.name)}
        >
          {wallet.icon?.startsWith('data:image/') && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wallet.icon} alt='' width={24} height={24} className='rounded-md' />
          )}
          {wallet.name}
        </button>
      ))}
      {problem && <p className='text-sm font-bold' style={{ color: 'var(--bad)' }}>{problem}</p>}
    </div>
  )
}
