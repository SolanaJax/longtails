import { LadderLab } from '@/app/lab/ladder/LadderLab'

export const metadata = {
  title: 'Ladder lab · Longtails',
  description: 'The month ladder under Beat the plan, before, during and after.'
}

export default function Page() {
  return (
    <main className='flex min-h-screen flex-col items-center gap-4 p-4'>
      <h1 className='font-display w-full max-w-xl text-3xl font-bold'>Ladder lab</h1>
      <LadderLab />
    </main>
  )
}
