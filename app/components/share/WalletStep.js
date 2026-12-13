'use client'

import { StartForm } from '@/app/components/start/StartForm'
import { ConnectWallet } from '@/app/components/start/StartWallet'

// The share page's way in to the visitor's own pets: the start page's address field, shown from
// the start, and "Connect wallet". Both only look: nothing to sign. The field does not take the
// cursor, so a phone does not jump past the card or open its keyboard.

const CONNECT_CLASS = 'toy-button !min-h-[52px] w-full'

// `quiet` when the page has another main button, so each page has one purple button.
export const WalletStep = ({ quiet = false }) => (
  <div className='flex flex-col gap-3'>
    <StartForm focus={false} quiet={quiet} example />
    <ConnectWallet className={CONNECT_CLASS} />
  </div>
)
