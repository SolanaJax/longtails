import Link from 'next/link'
import { Logo, LogoPet } from '@/app/components/shell/LogoPet'
import { SoundToggle } from '@/app/components/shell/SoundToggle'
import { WalletButton } from '@/app/components/shell/WalletButton'

// Every key in the app makes a sound, so the mute button is on every page.
export const Header = ({ wallet = true }) => (
  <header
    className='masthead sticky top-0 z-30'
    style={{
      paddingTop: 'env(safe-area-inset-top)'
    }}
  >
    <div className='mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4'>
      <Link
        prefetch={false}
        href='/'
        className='brand-lockup'
        aria-label='Longtails home'
      >
        <LogoPet px={2} />
        <Logo letters />
      </Link>
      <div className='flex items-center gap-3'>
        <SoundToggle />
        {wallet && <WalletButton />}
      </div>
    </div>
  </header>
)
