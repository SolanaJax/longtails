import { RunLab } from '@/app/lab/run/RunLab'

export const metadata = {
  title: 'Walk lab · Longtails',
  description: 'Take a sample pet for a walk along a sample or real 24 hour chart.'
}

export default function Page() {
  return (
    <main className='flex min-h-screen flex-col items-center gap-4 p-3 sm:p-6'>
      <header className='flex w-full max-w-4xl flex-col gap-1'>
        <h1 className='font-display text-3xl font-bold'>Walk lab</h1>
        <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
          The level is the token&apos;s last 24 hours. Pick a pet and a day, then play it.
        </p>
      </header>
      <RunLab />
    </main>
  )
}
