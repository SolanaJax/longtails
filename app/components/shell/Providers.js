'use client'

import { TapSounds } from '@/app/components/shell/TapSounds'
import { WalletProvider } from '@/app/lib/solana/wallet'

export const APP_NAME = 'Longtails'

// Mobile wallets show this icon when they ask the person to connect.
const APP_ICON = 'icons/icon-192.png'

export const Providers = ({ children }) => (
  <WalletProvider appName={APP_NAME} appIcon={APP_ICON}>
    <TapSounds />
    {children}
  </WalletProvider>
)
