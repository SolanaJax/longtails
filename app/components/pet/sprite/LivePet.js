'use client'

import { Suspense } from 'react'
import { speciesOf } from '@/app/components/pet/sprite/compose'
import { LIBRARY } from '@/app/components/pet/sprite/library'

export const LivePet = (props) => {
  const { size = 160, state } = props
  const Loaded = LIBRARY[speciesOf(state)]
  const space = { width: size, height: size, display: 'inline-block' }

  return (
    <Suspense fallback={props.svg ? null : <span style={space} aria-hidden='true' />}>
      <Loaded {...props} />
    </Suspense>
  )
}
