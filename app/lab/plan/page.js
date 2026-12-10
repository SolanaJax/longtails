import { PlanLab } from '@/app/lab/plan/PlanLab'

export const metadata = {
  title: 'Plan lab · Longtails',
  description: 'Try to pay less than a steady plan on a sample or real 30 day chart.'
}

export default function Page() {
  return (
    <main className='flex min-h-screen flex-col items-center gap-4 p-3 sm:p-6'>
      <header className='flex w-full max-w-4xl flex-col gap-1'>
        <h1 className='font-display text-3xl font-bold'>Plan lab</h1>
        <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
          Feed on the days you pick. The plan feeds every third day. Pick a pet and a month.
        </p>
      </header>
      <PlanLab />
    </main>
  )
}
