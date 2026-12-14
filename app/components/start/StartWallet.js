'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { AddressIcon, WalletIcon } from '@/app/components/sheet/DockIcons'
import { Popover } from '@/app/components/shell/Popover'
import { WalletPicker } from '@/app/components/shell/WalletPicker'
import { StartForm } from '@/app/components/start/StartForm'
import { EXAMPLE_WALLET } from '@/app/lib/site'
import { useWallet } from '@/app/lib/solana/wallet'

const BUTTON_CLASS = 'toy-button !min-h-[52px] w-full text-lg'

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
        <WalletIcon />
        Connect wallet
      </button>
      <Popover open={picking} onClose={closePicker}>
        <WalletPicker onConnected={goTo} askFirst={false} justLooking />
      </Popover>
    </div>
  )
}

export const StartWallet = () => {
  const [typing, setTyping] = useState(false)

  if (typing) return <StartForm example onBack={() => setTyping(false)} />

  return (
    <div className='grid gap-3 sm:grid-cols-2'>
      <button
        type='button'
        className={`${ BUTTON_CLASS } start-address`}
        onClick={() => setTyping(true)}
      >
        <AddressIcon />
        Enter wallet address
      </button>
      <ConnectWallet />
      <Link
        href={`/w/${ EXAMPLE_WALLET }`}
        prefetch={false}
        className='toy-link flex min-h-11 items-center justify-center font-bold sm:col-span-2'
      >
        See a live example wallet
      </Link>
    </div>
  )
}
