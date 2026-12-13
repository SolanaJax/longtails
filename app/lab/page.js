import {
  AppetiteBusy,
  AppetiteNight,
  AppetiteSheet,
  FoodSheet,
  MealSheet
} from '@/app/lab/Feeding'
import { BrandRow, ItemsRow, SpeciesNight, SpeciesSheet } from '@/app/lab/Kinds'
import { LAB_THEME } from '@/app/lab/parts'
import { Playground } from '@/app/lab/Playground'
import {
  BackdropRow,
  BusyRow,
  ConditionRow,
  SeedRow,
  SizeRow,
  StageRow,
  StageMoodMatrix
} from '@/app/lab/Showcase'
import { ScenerySheet } from '@/app/lab/Scenery'
import { WeatherFrogSheet } from '@/app/lab/WeatherFrogs'

export const metadata = {
  title: 'Pet lab · Longtails',
  description: 'Every stage, mood and condition of a longtail, side by side.'
}

export default function Page() {
  return (
    <main
      className='pet-lab flex min-h-screen flex-col gap-6 p-3 sm:p-6'
      style={{ ...LAB_THEME, background: 'var(--lab-bg)', color: 'var(--lab-ink)' }}
    >
      <header className='flex flex-col gap-1'>
        <h1 className='text-3xl font-black tracking-tight'>Pet lab</h1>
        <p className='text-sm' style={{ color: 'var(--lab-muted)' }}>
          Every longtail look side by side. Moods, health and conditions are computed by this app.
        </p>
      </header>
      <Playground />
      <WeatherFrogSheet />
      <ScenerySheet />
      <BrandRow />
      <SpeciesSheet />
      <SpeciesNight />
      <ItemsRow />
      <AppetiteSheet />
      <AppetiteNight />
      <AppetiteBusy />
      <MealSheet />
      <FoodSheet />
      <StageMoodMatrix />
      <StageRow />
      <ConditionRow />
      <BusyRow />
      <SeedRow />
      <SizeRow />
      <BackdropRow />
    </main>
  )
}
