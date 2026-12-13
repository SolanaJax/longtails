import Link from 'next/link'
import { LivePet } from '@/app/components/pet/sprite/LivePet'
import { SLEEPY_EGG } from '@/app/lib/pet/sleepyEgg'

export const LoadFailed = ({ message, onRetry }) => (
  <div className='toy-card mx-auto mt-10 flex w-[calc(100%-2rem)] max-w-xl flex-col gap-4 p-6'>
    <LivePet state={SLEEPY_EGG} size={128} />
    <h1 className='font-display text-2xl font-bold'>The pets are hiding</h1>
    <p style={{ color: 'var(--ink-soft)' }}>{message}</p>
    <div className='flex flex-wrap gap-3'>
      {onRetry && (
        <button type='button' className='toy-button toy-button-primary' onClick={onRetry}>
          Try again
        </button>
      )}
      <Link href='/' className='toy-button'>Try another wallet</Link>
      <Link href='/w/demo' prefetch={false} className='toy-button'>Play with sample pets</Link>
    </div>
  </div>
)
