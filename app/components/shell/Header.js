import Link from 'next/link'
import { LogoPet } from '@/app/components/shell/LogoPet'
import { SoundToggle } from '@/app/components/shell/SoundToggle'
import { WalletButton } from '@/app/components/shell/WalletButton'

// On the narrowest phones the name makes room for the mute and connect buttons.
const NAME_CLASS = 'font-display text-2xl font-bold tracking-tight max-[359px]:hidden'

export const Header = ({ wallet = true, sound = false }) => (
  <header
    className='sticky top-0 z-30 border-b-2 backdrop-blur'
    style={{
      borderColor: 'var(--line)',
      background: 'color-mix(in srgb, var(--bg) 88%, transparent)',
      paddingTop: 'env(safe-area-inset-top)'
    }}
  >
    <div className='mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4'>
      <Link href='/' className='flex items-center gap-1.5' aria-label='Longtails home'>
        <LogoPet size={44} />
        <span className={NAME_CLASS}>Longtails</span>
      </Link>
      <div className='flex items-center gap-3'>
        {sound && <SoundToggle />}
        {wallet && <WalletButton />}
      </div>
    </div>
  </header>
)
