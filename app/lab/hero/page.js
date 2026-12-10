import { PET_CSS } from '@/app/components/pet/styles'
import {
  HabitatPair,
  PlainSheet,
  RampCheck,
  RecolourSheet,
  StateSheet,
  VarietySheet
} from '@/app/lab/hero/HeroSheet'
import { LAB_THEME } from '@/app/lab/parts'

export const metadata = {
  title: 'Hero lab · Longtails',
  description: 'The hand-drawn dog and plain pet in every state, at several sizes.'
}

export default function Page() {
  return (
    <main
      className='flex min-h-screen flex-col gap-6 p-6'
      style={{ ...LAB_THEME, background: 'var(--lab-bg)', color: 'var(--lab-ink)' }}
    >
      <style>{PET_CSS}</style>
      <header className='flex flex-col gap-1'>
        <h1 className='text-3xl font-black tracking-tight'>Hero lab</h1>
        <p className='text-sm' style={{ color: 'var(--lab-muted)' }}>
          The hand-drawn dog and plain pet on their 32 pixel grid. Every other animal is unchanged.
        </p>
      </header>
      <HabitatPair />
      <RecolourSheet />
      <RampCheck />
      <StateSheet back='green' />
      <VarietySheet />
      <PlainSheet />
      <StateSheet back='cream' />
      <StateSheet back='dark' />
    </main>
  )
}
