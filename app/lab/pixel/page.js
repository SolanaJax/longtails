import { PET_CSS } from '@/app/components/pet/styles'
import { LAB_THEME } from '@/app/lab/parts'
import {
  CompareSheet,
  ConditionSheet,
  EatingSheet,
  FoodSheet,
  SizeSheet,
  StateSheet
} from '@/app/lab/pixel/Sheet'

export const metadata = {
  title: 'Pixel pet lab · Longtails',
  description: 'Every state of the pixel pet, light and dark, at every size.'
}

export default function Page() {
  return (
    <main
      className='flex min-h-screen flex-col gap-6 p-6'
      style={{ ...LAB_THEME, background: 'var(--lab-bg)', color: 'var(--lab-ink)' }}
    >
      <style>{PET_CSS}</style>
      <header className='flex flex-col gap-1'>
        <h1 className='text-3xl font-black tracking-tight'>Pixel pet lab</h1>
        <p className='text-sm' style={{ color: 'var(--lab-muted)' }}>
          The pixel pet in every state. One grid pixel is always a whole number of screen pixels.
        </p>
      </header>
      <StateSheet />
      <StateSheet night />
      <ConditionSheet />
      <ConditionSheet night />
      <SizeSheet />
      <FoodSheet />
      <EatingSheet />
      <CompareSheet />
    </main>
  )
}
