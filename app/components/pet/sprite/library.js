import dynamic from 'next/dynamic'
import { Performer } from '@/app/components/pet/sprite/Performer'

const sheet = ({ default: art }) => {
  const Loaded = (props) => props.preload ? null : <Performer {...props} art={art} />

  return Loaded
}

// Keep the imports literal so Next can emit a preload for each visible species during SSR.
export const LIBRARY = {
  dog: dynamic(() => import('@/app/components/pet/sprite/art/dog.json').then(sheet)),
  cat: dynamic(() => import('@/app/components/pet/sprite/art/cat.json').then(sheet)),
  bunny: dynamic(() => import('@/app/components/pet/sprite/art/bunny.json').then(sheet)),
  frog: dynamic(() => import('@/app/components/pet/sprite/art/frog.json').then(sheet)),
  penguin: dynamic(() => import('@/app/components/pet/sprite/art/penguin.json').then(sheet)),
  robot: dynamic(() => import('@/app/components/pet/sprite/art/robot.json').then(sheet)),
  plain: dynamic(() => import('@/app/components/pet/sprite/art/plain.json').then(sheet)),
  bear: dynamic(() => import('@/app/components/pet/sprite/art/bear.json').then(sheet)),
  panda: dynamic(() => import('@/app/components/pet/sprite/art/panda.json').then(sheet)),
  monkey: dynamic(() => import('@/app/components/pet/sprite/art/monkey.json').then(sheet)),
  bird: dynamic(() => import('@/app/components/pet/sprite/art/bird.json').then(sheet)),
  fish: dynamic(() => import('@/app/components/pet/sprite/art/fish.json').then(sheet)),
  pig: dynamic(() => import('@/app/components/pet/sprite/art/pig.json').then(sheet)),
  fox: dynamic(() => import('@/app/components/pet/sprite/art/fox.json').then(sheet)),
  dragon: dynamic(() => import('@/app/components/pet/sprite/art/dragon.json').then(sheet)),
  bull: dynamic(() => import('@/app/components/pet/sprite/art/bull.json').then(sheet)),
  alien: dynamic(() => import('@/app/components/pet/sprite/art/alien.json').then(sheet)),
  egg: dynamic(() => import('@/app/components/pet/sprite/art/egg.json').then(sheet)),
  ghost: dynamic(() => import('@/app/components/pet/sprite/art/ghost.json').then(sheet))
}
