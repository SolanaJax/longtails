'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { Popover } from '@/app/components/shell/Popover'
import { WalletPicker } from '@/app/components/shell/WalletPicker'
import { StartForm } from '@/app/components/start/StartForm'
import { useWallet } from '@/app/lib/solana/wallet'

const BUTTON_CLASS = 'toy-button !min-h-[52px] w-full text-lg sm:w-auto sm:px-7'

// "Connect wallet": an already connected wallet goes straight to its pets, else the picker opens.
// It keeps one label, connected or not, so a reload never changes what is on the page.
export const ConnectWallet = ({ className = BUTTON_CLASS }) => {
  const router = useRouter()
  const { account } = useWallet()
  const [picking, setPicking] = useState(false)
  const closePicker = useCallback(() => setPicking(false), [])

  const goTo = (address) => router.push(`/w/${ address }`)

  const connect = () => {
    if (account) return goTo(account.address)

    setPicking(!picking)
  }

  return (
    <div className='relative'>
      <button type='button' className={className} onClick={connect}>
        Connect wallet
      </button>
      <Popover open={picking} onClose={closePicker}>
        <WalletPicker onConnected={goTo} askFirst={false} justLooking />
      </Popover>
    </div>
  )
}

// Two ways in and nothing else: the address field only shows once it is asked for.
export const StartWallet = () => {
  const [typing, setTyping] = useState(false)

  if (typing) return <StartForm onBack={() => setTyping(false)} />

  return (
    <div className='flex flex-col gap-3 sm:flex-row'>
      <button
        type='button'
        className={`${ BUTTON_CLASS } toy-button-primary`}
        onClick={() => setTyping(true)}
      >
        Enter wallet address
      </button>
      <ConnectWallet />
    </div>
  )
}
