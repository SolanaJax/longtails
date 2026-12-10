import Link from 'next/link'
import { Pet } from '@/app/components/pet/Pet'
import { SLEEPY_EGG } from '@/app/lib/demo'

// A token Coingecko does not list has no numbers to judge, so it is neither a pet nor a ghost.
export const UnknownToken = ({ address }) => (
  <div className='mx-auto flex w-full max-w-xl flex-col items-center gap-3 px-4 pt-10 text-center'>
    <Pet state={SLEEPY_EGG} size={160} withStyles={false} />
    <h1 className='font-display text-3xl font-bold leading-tight'>
      CoinGecko does not know this token
    </h1>
    <p className='max-w-md font-bold' style={{ color: 'var(--ink-soft)' }}>
      It has no listing on CoinGecko, so there is no price or safety data to turn into a pet.
      This happens with pool shares, lending receipts and brand-new tokens.
    </p>
    <p
      className='max-w-full break-all rounded-xl border-2 px-3 py-2 font-mono text-xs'
      style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
    >
      {address}
    </p>
    <p className='text-sm font-bold'>
      Is this a wallet?
      {' '}
      <Link href={`/w/${ address }`} className='toy-link'>See its pets</Link>
    </p>
    <Link href='/' className='toy-button'>Back to the start</Link>
  </div>
)
