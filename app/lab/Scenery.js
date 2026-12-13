'use client'

import { Ranch } from '@/app/components/habitat/FarmScene'
import { ThingField } from '@/app/components/habitat/HabitatThings'
import { NameTag } from '@/app/components/habitat/PetSpot'
import { PetArt } from '@/app/components/pet/PetArt'
import { PixelFrame } from '@/app/components/world/PixelFrame'
import { DEMO_CARDS } from '@/app/lib/demo'
import { Section } from '@/app/lab/parts'

const PETS = ['happyToken', 'sleepyToken'].map((key) => DEMO_CARDS[key].state)

const Resident = ({ state, size }) => (
  <span className='pet-spot flex flex-col items-center'>
    <span className='pet-art block'>
      <PetArt travel state={state} size={size} withStyles={false} />
    </span>
    <NameTag state={state} />
  </span>
)

export const ScenerySheet = () => (
  <Section id='scenery' title='Habitat scenery' note='The pond appears on wide screens.'>
    <PixelFrame px={3} className='mx-auto w-full max-w-[1266px]'>
      <Ranch sky='sunny'>
        <ThingField owned={[]} px={3}>
          {PETS.map((state) => <Resident key={state.address} state={state} />)}
        </ThingField>
      </Ranch>
    </PixelFrame>
  </Section>
)
