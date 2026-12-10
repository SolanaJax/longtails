import Link from 'next/link'
import { PetArt } from '@/app/components/pet/PetArt'
import { SLEEPY_EGG } from '@/app/lib/demo'

export const LoadFailed = ({ message, onRetry }) => (
  <div className='mx-auto flex w-full max-w-xl flex-col items-start gap-4 px-4 pt-10'>
    <PetArt state={SLEEPY_EGG} size={128} />
    <h1 className='font-display text-2xl font-bold'>The pets are hiding</h1>
    <p style={{ color: 'var(--ink-soft)' }}>{message}</p>
    <div className='flex flex-wrap gap-3'>
      {onRetry && (
        <button type='button' className='toy-button toy-button-primary' onClick={onRetry}>
          Try again
        </button>
      )}
      <Link href='/' className='toy-button'>Try another wallet</Link>
    </div>
  </div>
)
