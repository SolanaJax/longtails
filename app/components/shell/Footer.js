import Link from 'next/link'
import { Attribution } from '@/app/components/shell/Attribution'

// Pages that show data put the Coingecko credit right next to it and pass `credit={ false }`,
// so each screen shows it once.
export const Footer = ({ credit = true }) => (
  <footer
    className='mt-10 border-t-2 px-5 pb-10 pt-6'
    style={{ borderColor: 'var(--line)', background: 'var(--paper-2)' }}
  >
    <div className='mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-start'>
      <div className='flex flex-1 flex-col gap-2'>
        {credit && <Attribution />}
        <p className='text-xs' style={{ color: 'var(--muted)' }}>
          Not financial advice. Longtails only reads public data. It never moves your tokens
          unless you sign in your own wallet.
        </p>
      </div>
      <nav className='flex gap-4 text-xs font-bold' style={{ color: 'var(--muted)' }}>
        <Link prefetch={false} href='/' className='hover:underline'>Home</Link>
        <Link prefetch={false} href='/lab' className='hover:underline'>Pet lab</Link>
      </nav>
    </div>
  </footer>
)
