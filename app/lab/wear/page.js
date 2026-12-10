import { PET_CSS } from '@/app/components/pet/styles'
import { LAB_THEME } from '@/app/lab/parts'
import {
  IconSheet,
  LessonSheet,
  PoseSheet,
  SittingSheet,
  StampSheet,
  ThingSheet,
  TreatSheet
} from '@/app/lab/wear/WearSheet'

export const metadata = {
  title: 'Looks lab · Longtails',
  description: 'Every look a pet can wear, the treat, the icons and the habitat things.'
}

export default function Page() {
  return (
    <main
      className='flex min-h-screen flex-col gap-6 p-6'
      style={{ ...LAB_THEME, background: 'var(--lab-bg)', color: 'var(--lab-ink)' }}
    >
      <style>{PET_CSS}</style>
      <header className='flex flex-col gap-1'>
        <h1 className='text-3xl font-black tracking-tight'>Looks lab</h1>
        <p className='text-sm' style={{ color: 'var(--lab-muted)' }}>
          The looks a pet unlocks with its bond level, in unlock order, then the seven school looks
          for finishing a unit of lessons and the calendar hat for clearing the month ladder.
          &quot;none&quot; is bare.
        </p>
      </header>
      <SittingSheet />
      <PoseSheet />
      <TreatSheet />
      <IconSheet />
      <LessonSheet />
      <StampSheet />
      <ThingSheet />
    </main>
  )
}
