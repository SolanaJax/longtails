'use client'

import Link from 'next/link'
import { useCallback, useState } from 'react'
import { Popover } from '@/app/components/shell/Popover'
import { WalletPicker } from '@/app/components/shell/WalletPicker'
import { shortAddress } from '@/app/lib/solana/address'
import { useWallet } from '@/app/lib/solana/wallet'

const ConnectedMenu = ({ account, onDone, disconnect }) => {
  const leave = async () => {
    onDone()
    await disconnect()
  }

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
        Connected with {account.walletName}
      </p>
      <Link href={`/w/${ account.address }`} className='toy-button' onClick={onDone}>
        See my pets
      </Link>
      <button type='button' className='toy-button' onClick={leave}>Disconnect</button>
    </div>
  )
}

export const WalletButton = () => {
  const { account, disconnect } = useWallet()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const label = account ? shortAddress(account.address) : 'Connect'

  return (
    <div className='relative'>
      <button
        type='button'
        className={account ? 'toy-button' : 'toy-button toy-button-primary'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {account && (
          <span
            aria-hidden='true'
            className='inline-block h-2.5 w-2.5 rounded-full'
            style={{ background: 'var(--good)' }}
          />
        )}
        {label}
      </button>
      <Popover open={open} onClose={close}>
        {account
          ? <ConnectedMenu account={account} onDone={close} disconnect={disconnect} />
          : <WalletPicker onConnected={close} askFirst={false} justLooking />}
      </Popover>
    </div>
  )
}
